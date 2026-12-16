// related/prompt.ts self-check — 상시 검색형이면 공공기관 우선 프롬프트, 아니면 기존 뉴스 프롬프트.
import test from "node:test";
import assert from "node:assert/strict";
import { buildRelatedSystem } from "./prompt.ts";

test("상시 검색형 키워드 → 공공기관 안내 우선, 최근 2주 규칙 없음", () => {
  const sys = buildRelatedSystem("독감 증상 vs 감기 구별법");
  assert.ok(sys.includes("정부·공공기관의 안내·정보 페이지를 먼저"));
  assert.ok(!sys.includes("최근(2주 이내)"));
  assert.ok(sys.includes("blog.naver.com")); // 블로그 제외 규칙은 공통
});

test("시의성 키워드 → 기존 뉴스 프롬프트 그대로", () => {
  const sys = buildRelatedSystem("근로장려금 신청 기한");
  assert.ok(sys.startsWith("너는 뉴스 리서처다."));
  assert.ok(sys.includes("가급적 최근(2주 이내) 기사를 우선한다."));
});

test("evergreen 플래그 — 정규식에 안 걸리는 키워드도 공공기관 우선 프롬프트", () => {
  assert.ok(buildRelatedSystem("하이패스카드발급").startsWith("너는 뉴스 리서처다."));
  const sys = buildRelatedSystem("하이패스카드발급", true);
  assert.ok(sys.includes("정부·공공기관의 안내·정보 페이지를 먼저"));
  assert.ok(sys.includes("제조사·협회의 공식 안내")); // 공공기관이 안 다루는 주제(타이어 규격 등)
  assert.ok(sys.includes("띄어 써서 검색")); // 에버그린 키워드는 붙여 쓴 형태로 온다
});

test("제품 추천·비교·리뷰 사이트와 홍보성 기사 제외 — 상시 검색형·뉴스 프롬프트 둘 다", () => {
  for (const sys of [buildRelatedSystem("USB손난로", true), buildRelatedSystem("근로장려금 신청 기한")]) {
    assert.ok(sys.includes("제품 추천·비교·리뷰·순위 사이트"));
    assert.ok(sys.includes("홍보성 기사도 제외"));
  }
});
