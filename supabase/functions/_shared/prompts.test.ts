// prompts.ts self-check. 실행: npm test (node --test, 타입은 Node가 스트립)
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSystemPrompt,
  buildUserPrompt,
  CARD_CATEGORY,
  DEFAULT_INTENT,
  INTENT_BLOCKS,
  isIntentType,
} from "./prompts.ts";

test("의도 유형 6종이 모두 정의돼 있다", () => {
  assert.equal(Object.keys(INTENT_BLOCKS).length, 6);
});

test("isIntentType: 유효 슬러그만 통과", () => {
  assert.ok(isIntentType("cause"));
  assert.ok(!isIntentType("bogus"));
  assert.ok(!isIntentType(42));
});

test("시스템 프롬프트 = 공통부 + 해당 유형 블록", () => {
  const sys = buildSystemPrompt("compare");
  assert.ok(sys.includes("정보형 블로그 전문 작가"));
  assert.ok(sys.includes(INTENT_BLOCKS.compare.block));
  assert.ok(!sys.includes(INTENT_BLOCKS.explain.block));
});

test("유저 프롬프트에 입력 4종이 들어간다", () => {
  const u = buildUserPrompt({
    keyword: "기준금리",
    title: "기준금리 왜 내렸나",
    intent: "cause",
    sourceText: "한국은행은 2026년 9월 기준금리를 2.5%로 인하했다.",
  });
  assert.ok(u.includes("키워드: 기준금리"));
  assert.ok(u.includes("제목: 기준금리 왜 내렸나"));
  assert.ok(u.includes(`의도 유형: ${INTENT_BLOCKS.cause.label}`));
  assert.ok(u.includes("2.5%"));
});

test("기본 의도 유형은 설명형", () => {
  assert.equal(DEFAULT_INTENT, "explain");
  assert.equal(INTENT_BLOCKS[DEFAULT_INTENT].label, "설명형");
});

test("출처 표기 v0.6 — 입력 태그는 [출처n], 본문 언론사명·메모 금지가 공통부에 있다", () => {
  const sys = buildSystemPrompt("cause");
  assert.ok(sys.includes("언론사명은 본문에 절대 쓰지 않는다"));
  assert.ok(sys.includes("원고 밖 메모·주석 금지"));
  assert.ok(sys.includes("[사실·정직성]보다 우선한다"));
  assert.ok(!sys.includes("○○ 기준 A, △△ 기준 B"));
  const u = buildUserPrompt({ keyword: "k", title: "t", intent: "cause", sourceText: "s" });
  assert.ok(u.includes("[출처n: 매체명 날짜]"));
  assert.ok(!u.includes("[주 출처]"));
});

test("카드 이미지 v0.7 — 자리표시자 규칙 + 의도별 category가 프롬프트에 박힌다", () => {
  assert.equal(Object.keys(CARD_CATEGORY).length, 6);
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("[이미지 자리표시자]"));
  assert.ok(sys.includes("[이미지: 썸네일]"));
  assert.ok(sys.includes("[이미지: 데이터카드]"));
  assert.ok(sys.includes(`"category":"${CARD_CATEGORY.howto}"`));
  assert.ok(sys.includes(`thumb.category는 "${CARD_CATEGORY.howto}"를 그대로 쓴다`));
  // 다른 유형을 넣으면 그 유형의 category로 바뀐다 — 하드코딩 아님.
  const sysCompare = buildSystemPrompt("compare");
  assert.ok(sysCompare.includes(`"category":"${CARD_CATEGORY.compare}"`));
  assert.ok(!sysCompare.includes(`"category":"${CARD_CATEGORY.howto}"`));
});
