// category.ts self-check. 실행: npm test (node --test)
import test from "node:test";
import assert from "node:assert/strict";
import { extractCategory } from "./category.ts";

test("카테고리 줄 추출 — 기존 카테고리", () => {
  const raw = "본문이에요.\n\n출처: 동아일보 외\n#태그1 #태그2\n[카테고리] 지원금·혜택";
  const { article, category } = extractCategory(raw);
  assert.equal(category, "지원금·혜택");
  assert.ok(!article.includes("[카테고리]"), article);
  assert.ok(article.endsWith("#태그1 #태그2"), article);
});

test("카테고리 줄 추출 — 새 카테고리 제안", () => {
  const raw = "본문.\n\n출처: 동아일보 외\n[카테고리] 새로 추천: 반려동물";
  const { category } = extractCategory(raw);
  assert.equal(category, "새로 추천: 반려동물");
});

test("카테고리 줄이 없으면 category:null, 원고는 그대로", () => {
  const raw = "본문.\n\n출처: 동아일보 외";
  const { article, category } = extractCategory(raw);
  assert.equal(category, null);
  assert.equal(article, raw);
});
