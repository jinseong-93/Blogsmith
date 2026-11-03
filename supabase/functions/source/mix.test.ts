// mixByCategory self-check — 한 카테고리 상한·순서 유지·부족분 채우기.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mixByCategory } from "./mix.ts";

const H = "건강·생활정보";
const M = "물가·경제";
const item = (k: string, category?: string, category_fallback?: string) => ({ k, category, category_fallback });
const keys = (xs: { k: string }[]) => xs.map((x) => x.k);

test("한 카테고리는 상한까지만, 다음 카테고리 후보가 올라온다", () => {
  const xs = [item("a", H), item("b", H), item("c", H), item("d", H), item("e", M), item("f", M), item("g", M)];
  assert.deepEqual(keys(mixByCategory(xs, 5, 2)), ["a", "b", "e", "f", "c"]);
});

test("후보가 한 분야뿐이면 순서대로 채운다", () => {
  const xs = [item("a", H), item("b", H), item("c", H)];
  assert.deepEqual(keys(mixByCategory(xs, 5, 2)), ["a", "b", "c"]);
});

test("새로 추천은 대안 카테고리로 센다, 카테고리 없으면 제한 없음", () => {
  const xs = [item("a", H), item("b", "새로 추천: 식품", H), item("c", "새로 추천: 식품", H), item("d"), item("e")];
  assert.deepEqual(keys(mixByCategory(xs, 4, 2)), ["a", "b", "d", "e"]);
});
