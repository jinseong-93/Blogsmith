// 시드 추천 — 오늘 날짜(제철)와 최근 발행 키워드(형제 주제)로 Haiku 1회에 시드 후보 12개를 받고,
// 검색광고 실측으로 에버그린 후보가 충분한 시드만 최대 8개 남긴다. context-notes.md 2026-10-27.
import type Anthropic from "@anthropic-ai/sdk"; // 타입만 — node --test에서 SDK 없이 parseSeeds를 테스트하려고
import { logUsage } from "../_shared/usage.ts";
import { kstDateString } from "../_shared/access.ts";
import { BLOG_CATEGORIES } from "../_shared/prompts.ts";
import { fetchRelatedKeywords, type RelatedKeyword } from "../_shared/naver.ts";
import { pickCandidates } from "./evergreen.ts";
import { mixByCategory } from "./mix.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 400;
const ASK_COUNT = 12; // LLM 후보 — 실측에서 떨어지는 만큼 넉넉하게
const SEED_COUNT = 8;
const MIN_CANDIDATES = 5; // 에버그린 카드 5장을 채울 만한 구간 내 후보 수
const HINT_BATCH = 5; // 키워드도구 hintKeywords 최대 개수
const RECENT_COUNT = 30; // 형제 주제 참고용 최근 발행 키워드 수
const PER_CATEGORY = 3; // 최종 시드 중 한 카테고리 상한 — 프롬프트만으론 건강 4/7이 나왔다(2026-11-04, 소싱 스펙 v0.11.1)

type Seed = { seed: string; category?: string };

const SYSTEM = `너는 한국어 생활·경제 정보 블로그의 기획자다. 에버그린 글감을 넓혀 나갈 "시드 단어" ${ASK_COUNT}개를 고른다.
시드는 네이버 검색광고 키워드도구에 넣어 연관 키워드를 넓히는 출발점이다.

[좋은 시드]
- 넓은 주제 명사 하나. 2~5글자, 띄어쓰기 없음. 예: 김장, 가습기, 패딩, 연말정산, 자동차세, 청약, 실손보험
- 그 단어 뒤에 "보관법·세척·고르는법·종류" 또는 "신청·조회·계산·환급·기간" 같은 정보형 연관어가 많이 붙는 것
- 나쁜 예: 케첩·우편물처럼 너무 좁아 연관어가 거의 없는 단어, 브랜드·상품명, 뉴스 사건, 두 단어 이상 조합

[구성]
- 절반은 제철: 오늘 날짜 기준 앞으로 2~6주 안에 사람들이 찾기 시작할 생활 주제(계절·명절·날씨·연말정산 등)
- 절반은 형제 주제: 아래 최근 발행 키워드와 같은 분야의 옆 주제. 이미 쓴 주제 자체는 다시 내지 않는다
- 서로 다른 주제로. 블로그 카테고리(${BLOG_CATEGORIES.join(" / ")})에 고르게 — 한 카테고리는 최대 4개.
  최근 발행 키워드가 한 분야에 몰려 있어도 형제 주제를 그 분야로만 내지 않는다

[출력] 다른 말 없이 JSON 배열만. 각 항목에 위 카테고리 중 하나를 붙인다.
예: [{"seed":"김장","category":"건강·생활정보"},{"seed":"연말정산","category":"지원금·혜택"}]`;

// LLM 출력 → 시드 배열. 공백 제거, 2~6글자만, 중복 제거, 최대 ASK_COUNT개.
// 카테고리는 기존 4개 중 하나일 때만 남긴다(없으면 섞기 상한을 받지 않는다). 문자열만 와도 시드로 읽는다.
export function parseSeeds(text: string): Seed[] {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const seeds: Seed[] = [];
  for (const x of raw) {
    const o = (typeof x === "object" && x !== null ? x : {}) as { seed?: unknown; category?: unknown };
    const name = typeof x === "string" ? x : typeof o.seed === "string" ? o.seed : "";
    const seed = name.replace(/\s+/g, "");
    if (seed.length < 2 || seed.length > 6 || seen.has(seed)) continue;
    seen.add(seed);
    const category = typeof o.category === "string" && BLOG_CATEGORIES.includes(o.category) ? o.category : undefined;
    seeds.push(category ? { seed, category } : { seed });
  }
  return seeds.slice(0, ASK_COUNT);
}

// 시드별로 evergreen과 같은 필터(pickCandidates)를 통과하는 후보 수를 세서, 충분한 시드만 많은 순으로.
// 난방비처럼 LLM이 넓다고 본 시드도 실측 구간 후보가 1개뿐일 수 있다(2026-10-27 실화면).
// 많은 순으로만 자르면 연관어가 많이 붙는 건강·생활용품 시드가 자리를 차지해서, 한 카테고리는 PER_CATEGORY개까지(mixByCategory).
export function rankSeeds(seeds: Seed[], related: RelatedKeyword[], published: string[]): string[] {
  const ranked = seeds
    .map((s) => ({ ...s, n: pickCandidates(related, published, [s.seed]).length }))
    .filter((x) => x.n >= MIN_CANDIDATES)
    .sort((a, b) => b.n - a.n);
  return mixByCategory(ranked, SEED_COUNT, PER_CATEGORY).map((x) => x.seed);
}

export async function suggestSeeds(client: Anthropic, published: string[]) {
  const recent = published.slice(0, RECENT_COUNT);
  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `오늘 날짜: ${kstDateString()}\n\n최근 발행 키워드:\n${recent.length ? recent.map((k) => `- ${k}`).join("\n") : "(없음)"}`,
      },
    ],
  });
  logUsage("source.seeds", msg);
  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const asked = parseSeeds(text);

  // ponytail: 힌트 5개 묶음 호출이라 시드 하나만 넣었을 때(evergreen)와 연관어 목록이 조금 다를 수 있다. 어긋나면 시드별 호출로.
  const related: RelatedKeyword[] = [];
  for (let i = 0; i < asked.length; i += HINT_BATCH) {
    related.push(...(await fetchRelatedKeywords(asked.slice(i, i + HINT_BATCH).map((s) => s.seed)).catch(() => [])));
  }
  const seeds = rankSeeds(asked, related, published);
  console.log(JSON.stringify({ event: "seeds_ranked", asked, kept: seeds, related: related.length }));
  return { seeds, model: msg.model, usage: msg.usage };
}
