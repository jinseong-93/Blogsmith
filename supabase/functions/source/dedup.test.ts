// dedup.ts self-check — 핵심 단어 겹침·7일 기준 제외/표시.
import test from "node:test";
import assert from "node:assert/strict";
import { coreWords, dedupByRecency, findOverlap, recentKeywords } from "./dedup.ts";

const NOW = new Date("2026-11-06T12:00:00Z");
const published = [
  { keyword: "토핑 요거트 당류 함량", created_at: "2026-11-04T01:00:00Z" },
  { keyword: "독감 증상 vs 감기 구별법", created_at: "2026-11-06T03:00:00Z" },
  { keyword: "케첩 핫소스 유통기한", created_at: "2026-10-04T01:00:00Z" },
];

test("coreWords — 흔한 단어·조사 빼고 두 글자 이상", () => {
  assert.deepEqual(coreWords("게실염 증상 복통 장염과 차이"), ["게실염", "복통", "장염"]);
});

test("findOverlap — 핵심 단어 2개 이상 겹칠 때만", () => {
  assert.equal(findOverlap("토핑 요거트 당류 함량 일반 요거트 비교", published)?.keyword, "토핑 요거트 당류 함량");
  assert.equal(findOverlap("독감 입원환자 늘었을 때 증상 구별법", published), undefined); // 독감 하나만 겹침
  assert.equal(findOverlap("게실염 증상 복통 장염과 차이", published), undefined);
});

test("dedupByRecency — 7일 안 겹침은 빼고, 오래된 겹침은 남기고 표시", () => {
  const out = dedupByRecency(
    [{ keyword: "토핑 요거트 당류 함량 일반 요거트 비교" }, { keyword: "케첩 유통기한 핫소스 보관" }, { keyword: "게실염 증상" }],
    published,
    NOW,
  );
  assert.deepEqual(out, [
    { keyword: "케첩 유통기한 핫소스 보관", seen_before: { keyword: "케첩 핫소스 유통기한", date: "2026-10-04" } },
    { keyword: "게실염 증상" },
  ]);
});

test("recentKeywords — 7일 안 것만", () => {
  assert.deepEqual(recentKeywords(published, NOW), ["토핑 요거트 당류 함량", "독감 증상 vs 감기 구별법"]);
});
