// seeds.ts self-check (순수 함수 parseSeeds·rankSeeds). 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { parseSeeds, rankSeeds } from "./seeds.ts";

test("parseSeeds — 앞뒤 말이 붙어도 배열만 읽는다", () => {
  assert.deepEqual(parseSeeds('추천입니다\n["김장","가습기"]\n끝'), [{ seed: "김장" }, { seed: "가습기" }]);
});

test("parseSeeds — 공백 제거·길이 2~6글자·중복 제거", () => {
  assert.deepEqual(parseSeeds('["전기 장판","귤","전기장판","연말정산 환급금 조회",1,"패딩"]'), [{ seed: "전기장판" }, { seed: "패딩" }]);
});

test("parseSeeds — 객체 형식은 카테고리를 읽고, 목록 밖 카테고리는 버린다", () => {
  const text = '[{"seed":"연말정산","category":"지원금·혜택"},{"seed":"혈압계","category":"의료기기"},{"category":"물가·경제"}]';
  assert.deepEqual(parseSeeds(text), [{ seed: "연말정산", category: "지원금·혜택" }, { seed: "혈압계" }]);
});

test("parseSeeds — 배열이 없거나 깨지면 빈 배열", () => {
  assert.deepEqual(parseSeeds("없음"), []);
  assert.deepEqual(parseSeeds('["김장",'), []);
});

test("parseSeeds — 최대 12개", () => {
  const many = ["가가", "나나", "다다", "라라", "마마", "바바", "사사", "아아", "자자", "차차", "카카", "타타", "파파"];
  assert.equal(parseSeeds(JSON.stringify(many)).length, 12);
});

test("rankSeeds — 구간 내 후보 5개 미만 시드는 빼고 많은 순", () => {
  const kws = (seed: string, n: number) => Array.from({ length: n }, (_, i) => ({ keyword: `${seed}방법${i}`, volume: 1000 }));
  const related = [...kws("보일러", 5), ...kws("가습기", 7), ...kws("난방비", 1), { keyword: "난방비절약", volume: 90000 }];
  const seeds = (...xs: string[]) => xs.map((seed) => ({ seed }));
  assert.deepEqual(rankSeeds(seeds("난방비", "보일러", "가습기"), related, []), ["가습기", "보일러"]);
  // 이미 쓴 키워드로 후보가 줄면 탈락
  assert.deepEqual(rankSeeds(seeds("보일러"), related, ["보일러방법0"]), []);
});

test("rankSeeds — 한 카테고리는 3개까지, 다른 카테고리 시드가 올라온다", () => {
  const H = "건강·생활정보";
  const kws = (seed: string, n: number) => Array.from({ length: n }, (_, i) => ({ keyword: `${seed}방법${i}`, volume: 1000 }));
  const related = [...kws("비타민", 9), ...kws("혈압계", 8), ...kws("우울증", 7), ...kws("알레르기", 6), ...kws("연말정산", 5)];
  const seeds = [
    { seed: "비타민", category: H },
    { seed: "혈압계", category: H },
    { seed: "우울증", category: H },
    { seed: "알레르기", category: H },
    { seed: "연말정산", category: "지원금·혜택" },
  ];
  assert.deepEqual(rankSeeds(seeds, related, []).slice(0, 4), ["비타민", "혈압계", "우울증", "연말정산"]);
});
