// 시드 추천 — 오늘 날짜(제철)와 최근 발행 키워드(형제 주제)로 에버그린 시드 단어 8개를 Haiku 1회로 뽑는다.
// 시드는 출발 단어일 뿐이라 빗나가도 evergreen.ts가 실측 검색수·경쟁도로 다시 거른다. context-notes.md 2026-10-27.
import type Anthropic from "@anthropic-ai/sdk"; // 타입만 — node --test에서 SDK 없이 parseSeeds를 테스트하려고
import { logUsage } from "../_shared/usage.ts";
import { kstDateString } from "../_shared/access.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 400;
const SEED_COUNT = 8;
const RECENT_COUNT = 30; // 형제 주제 참고용 최근 발행 키워드 수

const SYSTEM = `너는 한국어 생활 정보 블로그의 기획자다. 에버그린 글감을 넓혀 나갈 "시드 단어" ${SEED_COUNT}개를 고른다.
시드는 네이버 검색광고 키워드도구에 넣어 연관 키워드를 넓히는 출발점이다.

[좋은 시드]
- 넓은 생활 주제 명사 하나. 2~5글자, 띄어쓰기 없음. 예: 김장, 가습기, 난방비, 패딩, 전기장판
- 그 단어 뒤에 "보관법·청소·세척·만드는법·종류·효능·고르는법" 같은 정보형 연관어가 많이 붙는 것
- 나쁜 예: 케첩·우편물처럼 너무 좁아 연관어가 거의 없는 단어, 브랜드·상품명, 뉴스 사건, 두 단어 이상 조합

[구성]
- 절반은 제철: 오늘 날짜 기준 앞으로 2~6주 안에 사람들이 찾기 시작할 생활 주제(계절·명절·날씨·연말정산 등)
- 절반은 형제 주제: 아래 최근 발행 키워드와 같은 분야의 옆 주제. 이미 쓴 주제 자체는 다시 내지 않는다
- 서로 다른 주제로

[출력] 다른 말 없이 JSON 문자열 배열만. 예: ["김장","가습기"]`;

// LLM 출력 → 시드 배열. 공백 제거, 2~6글자만, 중복 제거, 최대 SEED_COUNT개.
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
  return [...new Set(seeds)].slice(0, SEED_COUNT);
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
  return { seeds: parseSeeds(text), model: msg.model, usage: msg.usage };
}
