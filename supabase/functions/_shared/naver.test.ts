// naver.ts self-check (순수 함수 classifyTrend·applyFloor·competitionLevel만 — 나머지는 실제 fetch라 여기선 안 다룸).
// 실행: npm test (node --test)
import test from "node:test";
import assert from "node:assert/strict";
import { applyFloor, classifyTrend, competitionLevel } from "./naver.ts";

const pt = (ratio: number) => ({ period: "2026-01-01", ratio });

test("classifyTrend — 데이터 5개 미만이면 flat(노이즈 방지)", () => {
  assert.equal(classifyTrend([pt(10), pt(20), pt(30)]), "flat");
});

test("classifyTrend — 후반 평균이 15% 넘게 높으면 up", () => {
  assert.equal(classifyTrend([pt(10), pt(10), pt(10), pt(50), pt(50), pt(50)]), "up");
});

test("classifyTrend — 후반 평균이 15% 넘게 낮으면 down", () => {
  assert.equal(classifyTrend([pt(50), pt(50), pt(50), pt(10), pt(10), pt(10)]), "down");
});

test("classifyTrend — 차이가 15% 이내면 flat", () => {
  assert.equal(classifyTrend([pt(50), pt(50), pt(50), pt(52), pt(52), pt(52)]), "flat");
});

test("classifyTrend — 초반 평균이 0이어도 나눗셈 에러 없이 판단", () => {
  assert.equal(classifyTrend([pt(0), pt(0), pt(0), pt(10), pt(10), pt(10)]), "up");
  assert.equal(classifyTrend([pt(0), pt(0), pt(0), pt(0), pt(0), pt(0)]), "flat");
});

test("applyFloor — 평이·하락 + 글 수 극소면 floor", () => {
  assert.equal(applyFloor("flat", 12), "floor");
  assert.equal(applyFloor("down", 0), "floor");
});

test("applyFloor — 상승이면 글 수가 적어도 살린다(신규 이슈)", () => {
  assert.equal(applyFloor("up", 3), "up");
});

test("applyFloor — 글 수가 임계값 이상이면 원래 추세 유지", () => {
  assert.equal(applyFloor("flat", 100), "flat");
  assert.equal(applyFloor("down", 5000), "down");
});

test("applyFloor — 추세나 글 수가 조회 실패면 판정 안 함", () => {
  assert.equal(applyFloor(undefined, 3), undefined);
  assert.equal(applyFloor("flat", undefined), "flat");
});

test("competitionLevel — 500 미만 낮음, 500~5000 보통, 5000 초과 높음", () => {
  assert.equal(competitionLevel(0), "낮음");
  assert.equal(competitionLevel(499), "낮음");
  assert.equal(competitionLevel(500), "보통");
  assert.equal(competitionLevel(5000), "보통");
  assert.equal(competitionLevel(5001), "높음");
});
