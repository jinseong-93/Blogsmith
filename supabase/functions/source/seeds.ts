// 시드 추천 — 오늘 날짜(제철)와 최근 발행 키워드(형제 주제)로 Haiku 1회에 시드 후보 12개를 받고(축별 프롬프트),
// 검색광고 실측으로 에버그린 후보가 충분하고, 후보 몇 개의 블로그 경쟁도를 재서 A·B 카드가 나올 시드만 최대 8개 남긴다.
// context-notes.md 2026-10-27·2026-12-16.
import type Anthropic from "@anthropic-ai/sdk"; // 타입만 — node --test에서 SDK 없이 parseSeeds를 테스트하려고
import { logUsage } from "../_shared/usage.ts";
import { kstDateString } from "../_shared/access.ts";
import { fetchRelatedKeywords, type RelatedKeyword, searchBlogTotal } from "../_shared/naver.ts";
import { FILTER_COUNT, filterCandidates, gradeOf, infoFirst, pickCandidates } from "./evergreen.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 400;
const ASK_COUNT = 12; // LLM 후보 — 실측에서 떨어지는 만큼 넉넉하게
const SEED_COUNT = 8;
const MIN_CANDIDATES = 5; // 에버그린 카드 5장을 채울 만한 구간 내 후보 수
const HINT_BATCH = 5; // 키워드도구 hintKeywords 최대 개수
const RECENT_COUNT = 30; // 형제 주제 참고용 최근 발행 키워드 수
const SCREEN_PER_SEED = 10; // 시드마다 AI 심사에 보낼 후보 수 — 심사가 브랜드·제품을 빼고 나서 GRADE_SAMPLE개가 남게 넉넉히
const GRADE_SAMPLE = 6; // 시드마다 경쟁도를 재 볼 후보 수(정보형 먼저) — 칩을 눌렀을 때 A·B 카드가 나올지 미리 본다

// 축 — 일상(기본, v0.12 실측으로 검증된 분야) + 돈·제도 실험 축(docs/growth-strategy.md §4).
// 실험 축은 사용자가 골랐을 때만 쓴다. 기본 동작은 그대로. 자동차 축은 2026-12-16 보류로 삭제(소싱 스펙 v0.13.3).
export type SeedAxis = "daily" | "money";
export const toSeedAxis = (x: unknown): SeedAxis => (x === "money" ? x : "daily");

const AXIS_RULES: Record<SeedAxis, string> = {
  daily: `[좋은 시드]
- 생활 주제 명사 하나. 2~5글자, 띄어쓰기 없음. 예: 김장, 가습기, 귤, 동파, 결로, 전기장판
- 비타민·감기·기침·다이어트·혈압처럼 누구나 쓰는 큰 건강 주제는 피한다(블로그 글이 수십만 건이라 새 글이 노출되지 않는다).
  같은 건강이라도 덜 흔한 증상·성분·상황이 낫다. 예: 변실금, 마황, 저체온증
- 그 단어 뒤에 "보관법·청소·세척·만드는법·종류·효능·고르는법" 같은 정보형 연관어가 많이 붙는 것
- 나쁜 예: 케첩·우편물처럼 너무 좁아 연관어가 거의 없는 단어, 브랜드·상품명, 뉴스 사건, 두 단어 이상 조합

[구성]
- 절반은 제철: 오늘 날짜 기준 앞으로 2~6주 안에 사람들이 찾기 시작할 생활 주제(계절·명절·날씨 등)
- 절반은 형제 주제: 아래 최근 발행 키워드와 같은 분야의 옆 주제. 이미 쓴 주제 자체는 다시 내지 않는다
- 서로 다른 주제로
- 식품·건강·생활용품 분야 위주로(발행 실측상 이쪽이 꾸준히 검색된다). 제도·세금·부동산·금융 시드는 내지 않는다`,
  money: `[분야] 직장인·가계가 직접 처리하는 돈과 행정 절차(세금 정산·급여·수당·사회보험·민원 서류).

[좋은 시드]
- 제도·절차 이름 명사 하나. 2~6글자, 띄어쓰기 없음. 예: 연말정산, 실업급여, 퇴직금, 주휴수당, 전입신고
- 그 단어 뒤에 "신청·조회·계산·기간·조건·서류·환급" 같은 정보형 연관어가 많이 붙는 것
- 나쁜 예: 세금·복지처럼 너무 넓은 말, 대출·보험 상품·카드·주식·코인 같은 금융 상품, 정책 발표·뉴스 사건,
  특정 연도 한 번뿐인 지원금, 두 단어 이상 조합

[구성]
- 절반은 제철: 오늘 날짜 기준 앞으로 2~6주 안에 신청·정산·납부 시기가 오는 제도
- 절반은 상시: 퇴사·이직·이사·출산·육아처럼 누구나 겪는 일에 붙는 절차
- 서로 다른 주제로. 아래 최근 발행 키워드에 이미 있는 주제는 다시 내지 않는다`,
};

export const seedSystem = (axis: SeedAxis) => `너는 한국어 생활 정보 블로그의 기획자다. 에버그린 글감을 넓혀 나갈 "시드 단어" ${ASK_COUNT}개를 고른다.
시드는 네이버 검색광고 키워드도구에 넣어 연관 키워드를 넓히는 출발점이다.

${AXIS_RULES[axis]}

[출력] 다른 말 없이 JSON 문자열 배열만. 예: ["김장","가습기"]`;

// LLM 출력 → 시드 배열. 공백 제거, 2~6글자만, 중복 제거, 최대 ASK_COUNT개.
export function parseSeeds(text: string): string[] {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const seeds = raw
    .filter((x): x is string => typeof x === "string")
    .map((s) => s.replace(/\s+/g, ""))
    .filter((s) => s.length >= 2 && s.length <= 6);
  return [...new Set(seeds)].slice(0, ASK_COUNT);
}

// 시드별로 evergreen과 같은 필터(pickCandidates)를 통과하는 후보 수를 세서, 충분한 시드만 많은 순으로(경쟁도 검사 전 1차).
// 난방비처럼 LLM이 넓다고 본 시드도 실측 구간 후보가 1개뿐일 수 있다(2026-10-27 실화면).
export function rankSeeds(seeds: string[], related: RelatedKeyword[], published: string[]): string[] {
  return seeds
    .map((s) => ({ s, n: pickCandidates(related, published, [s]).length }))
    .filter((x) => x.n >= MIN_CANDIDATES)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.s);
}

// sampled = 경쟁도를 재려던 후보 수(AI 심사 통과분), measured = 실제로 잰 수.
// sampled > 0인데 measured 0이면 측정 실패(NAVER가 거절 등)라 "전부 C"와 구별한다. sampled 0은 심사에서 다 빠진 것 — 쓸 게 없다.
export type SeedGrades = { seed: string; a: number; b: number; sampled: number; measured: number };

// 경쟁도 검사(2차) — A·B 후보가 하나도 없는 시드는 칩으로 내지 않는다(비타민D·기침가래 → 카드 9장 중 B 1장, 2026-12-16 실화면).
// A 많은 순, 같으면 B 많은 순. 순서가 같으면 1차 순서(후보 많은 순)를 지킨다.
// 측정 실패한 시드는 버리지 않고 뒤에 붙인다 — 측정 실패로 칩이 0개가 된 일이 있었다(2026-12-16).
export function pickWritableSeeds(stats: SeedGrades[]): string[] {
  const writable = stats.filter((x) => x.a + x.b > 0).sort((x, y) => y.a - x.a || y.b - x.b);
  const unmeasured = stats.filter((x) => x.sampled > 0 && x.measured === 0);
  return [...writable, ...unmeasured].map((x) => x.seed).slice(0, SEED_COUNT);
}

// 시드 후보를 AI 심사(에버그린 카드와 같은 FILTER_SYSTEM)에 먼저 통과시킨다 — 심사 전 후보로 재면 브랜드·제품 키워드의 A·B로
// 칩이 통과하고, 눌러 보면 심사가 그걸 빼서 카드 1장(C)만 남았다(입욕제·치즈, 2026-12-17). 40개씩 동시에, 실패한 묶음은 통과시킨다.
async function screenCandidates(client: Anthropic, pools: RelatedKeyword[][], seeds: string[]) {
  const unique = [...new Map(pools.flat().map((c) => [c.keyword, c])).values()];
  const chunks: RelatedKeyword[][] = [];
  for (let i = 0; i < unique.length; i += FILTER_COUNT) chunks.push(unique.slice(i, i + FILTER_COUNT));
  const results = await Promise.all(
    chunks.map((chunk) =>
      filterCandidates(client, chunk, seeds).catch((e) => {
        console.log(JSON.stringify({ event: "seeds_screen_failed", error: String(e) }));
        return { kept: chunk, usage: { input_tokens: 0, output_tokens: 0 } };
      }),
    ),
  );
  return {
    kept: new Set(results.flatMap((r) => r.kept.map((c) => c.keyword))),
    input_tokens: results.reduce((n, r) => n + r.usage.input_tokens, 0),
    output_tokens: results.reduce((n, r) => n + r.usage.output_tokens, 0),
  };
}

// 경쟁도까지 통과한 시드가 0개면 1차(구간 후보 5개 이상)를 통과한 시드를 대신 낸다 — 빈 화면보다 누를 칩이 있는 게 낫다
// (2026-12-21, 0개가 잦아짐). unverified면 화면이 "경쟁도 미확인"이라고 알린다.
export function finalSeeds(writable: string[], enough: string[]): { seeds: string[]; unverified: boolean } {
  if (writable.length > 0 || enough.length === 0) return { seeds: writable, unverified: false };
  return { seeds: enough.slice(0, SEED_COUNT), unverified: true };
}

const GRADE_PARALLEL = 3; // 한 번에 보내는 블로그 검색 수 — 6개를 한꺼번에 보내면 NAVER가 일부를 거절하는 것으로 보였다
const RETRY_DELAY_MS = 1000;

async function measureTotals(keywords: string[]): Promise<(number | undefined)[]> {
  const out: (number | undefined)[] = [];
  for (let i = 0; i < keywords.length; i += GRADE_PARALLEL) {
    out.push(...(await Promise.all(keywords.slice(i, i + GRADE_PARALLEL).map((k) => searchBlogTotal(k).catch(() => undefined)))));
  }
  const failed = out.flatMap((t, i) => (t == null ? [i] : []));
  if (failed.length) {
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    for (const i of failed) out[i] = await searchBlogTotal(keywords[i]).catch(() => undefined);
  }
  return out;
}

// 시드마다 심사를 통과한 후보 GRADE_SAMPLE개(정보형 먼저, 검색수 큰 순)의 블로그 total을 재서 A·B 수를 센다.
// 시드는 차례로, 시드 안은 GRADE_PARALLEL개씩. 실패한 후보는 1초 뒤 한 번 더 재고, 그래도 실패하면 세지 않는다.
async function gradeSeeds(samples: { seed: string; sample: RelatedKeyword[] }[]): Promise<SeedGrades[]> {
  const out: SeedGrades[] = [];
  for (const { seed, sample } of samples) {
    const totals = await measureTotals(sample.map((c) => c.keyword));
    const grades = totals.filter((t): t is number => t != null).map(gradeOf);
    out.push({
      seed,
      a: grades.filter((g) => g === "A").length,
      b: grades.filter((g) => g === "B").length,
      sampled: sample.length,
      measured: grades.length,
    });
  }
  return out;
}

export async function suggestSeeds(client: Anthropic, published: string[], axis: SeedAxis = "daily") {
  const recent = published.slice(0, RECENT_COUNT);
  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: seedSystem(axis),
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
    const batch = asked.slice(i, i + HINT_BATCH);
    // 연관어 조회가 거절되면(429 등) 1초 뒤 한 번 더 — 실패한 묶음의 시드는 1차에서 전부 떨어진다.
    const list = await fetchRelatedKeywords(batch).catch(async () => {
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      return fetchRelatedKeywords(batch).catch(() => []);
    });
    related.push(...list);
  }
  const enough = rankSeeds(asked, related, published);
  const pools = enough.map((seed) => infoFirst(pickCandidates(related, published, [seed]), [seed]).slice(0, SCREEN_PER_SEED));
  const screen = await screenCandidates(client, pools, enough);
  const graded = await gradeSeeds(
    enough.map((seed, i) => ({ seed, sample: pools[i].filter((c) => screen.kept.has(c.keyword)).slice(0, GRADE_SAMPLE) })),
  );
  const { seeds, unverified } = finalSeeds(pickWritableSeeds(graded), enough);
  console.log(JSON.stringify({ event: "seeds_ranked", axis, asked, enough, graded, kept: seeds, unverified, related: related.length }));
  // 시드 제안 + 후보 심사 모두 Haiku 4.5 — 토큰을 합쳐 화면 비용에 반영한다.
  const usage = {
    input_tokens: msg.usage.input_tokens + screen.input_tokens,
    output_tokens: msg.usage.output_tokens + screen.output_tokens,
  };
  return { seeds, unverified, model: msg.model, usage };
}
