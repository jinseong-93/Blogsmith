// naver.ts self-check (순수 함수 classifyTrend만 — 나머지는 실제 fetch라 여기선 안 다룸).
// 실행: npm test (node --test)
import test from "node:test";
import assert from "node:assert/strict";
import { classifyTrend } from "./naver.ts";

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
