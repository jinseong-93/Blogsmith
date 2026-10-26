// seeds.ts self-check (순수 함수 parseSeeds). 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { parseSeeds } from "./seeds.ts";

test("parseSeeds — 앞뒤 말이 붙어도 배열만 읽는다", () => {
  assert.deepEqual(parseSeeds('추천입니다\n["김장","가습기"]\n끝'), ["김장", "가습기"]);
});

test("parseSeeds — 공백 제거·길이 2~6글자·중복 제거", () => {
  assert.deepEqual(parseSeeds('["전기 장판","귤","전기장판","연말정산 환급금 조회",1,"패딩"]'), ["전기장판", "패딩"]);
});

test("parseSeeds — 배열이 없거나 깨지면 빈 배열", () => {
  assert.deepEqual(parseSeeds("없음"), []);
  assert.deepEqual(parseSeeds('["김장",'), []);
});

test("parseSeeds — 최대 8개", () => {
  assert.equal(parseSeeds(JSON.stringify(["가가", "나나", "다다", "라라", "마마", "바바", "사사", "아아", "자자"])).length, 8);
});
