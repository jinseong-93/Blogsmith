// prompts.ts self-check. 실행: deno test supabase/functions/_shared/prompts.test.ts
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  buildSystemPrompt,
  buildUserPrompt,
  DEFAULT_INTENT,
  INTENT_BLOCKS,
  isIntentType,
} from "./prompts.ts";

Deno.test("의도 유형 6종이 모두 정의돼 있다", () => {
  assertEquals(Object.keys(INTENT_BLOCKS).length, 6);
});

Deno.test("isIntentType: 유효 슬러그만 통과", () => {
  assert(isIntentType("cause"));
  assert(!isIntentType("bogus"));
  assert(!isIntentType(42));
});

Deno.test("시스템 프롬프트 = 공통부 + 해당 유형 블록", () => {
  const sys = buildSystemPrompt("compare");
  assertStringIncludes(sys, "정보형 블로그 전문 작가");
  assertStringIncludes(sys, INTENT_BLOCKS.compare.block);
  assert(!sys.includes(INTENT_BLOCKS.explain.block));
});

Deno.test("유저 프롬프트에 입력 4종이 들어간다", () => {
  const u = buildUserPrompt({
    keyword: "기준금리",
    title: "기준금리 왜 내렸나",
    intent: "cause",
    sourceText: "한국은행은 2026년 9월 기준금리를 2.5%로 인하했다.",
  });
  assertStringIncludes(u, "키워드: 기준금리");
  assertStringIncludes(u, "제목: 기준금리 왜 내렸나");
  assertStringIncludes(u, `의도 유형: ${INTENT_BLOCKS.cause.label}`);
  assertStringIncludes(u, "2.5%");
});

Deno.test("기본 의도 유형은 설명형", () => {
  assertEquals(DEFAULT_INTENT, "explain");
  assertEquals(INTENT_BLOCKS[DEFAULT_INTENT].label, "설명형");
});

Deno.test("출처 표기 v0.6 — 입력 태그는 [출처n], 본문 언론사명·메모 금지가 공통부에 있다", () => {
  const sys = buildSystemPrompt("cause");
  assertStringIncludes(sys, "언론사명은 본문에 절대 쓰지 않는다");
  assertStringIncludes(sys, "원고 밖 메모·주석 금지");
  assertStringIncludes(sys, "[사실·정직성]보다 우선한다");
  assert(!sys.includes("○○ 기준 A, △△ 기준 B"));
  const u = buildUserPrompt({ keyword: "k", title: "t", intent: "cause", sourceText: "s" });
  assertStringIncludes(u, "[출처n: 매체명 날짜]");
  assert(!u.includes("[주 출처]"));
});
