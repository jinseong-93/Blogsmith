// seeds.ts self-check (순수 함수 parseSeeds·rankSeeds). 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { finalSeeds, parseSeeds, pickWritableSeeds, rankSeeds, seedSystem, toSeedAxis } from "./seeds.ts";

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

test("parseSeeds — 최대 12개", () => {
  const many = ["가가", "나나", "다다", "라라", "마마", "바바", "사사", "아아", "자자", "차차", "카카", "타타", "파파"];
  assert.equal(parseSeeds(JSON.stringify(many)).length, 12);
});

test("rankSeeds — 구간 내 후보 5개 미만 시드는 빼고 많은 순", () => {
  const kws = (seed: string, n: number) => Array.from({ length: n }, (_, i) => ({ keyword: `${seed}방법${i}`, volume: 1000 }));
  const related = [...kws("보일러", 5), ...kws("가습기", 7), ...kws("난방비", 1), { keyword: "난방비절약", volume: 90000 }];
  assert.deepEqual(rankSeeds(["난방비", "보일러", "가습기"], related, []), ["가습기", "보일러"]);
  // 이미 쓴 키워드로 후보가 줄면 탈락
  assert.deepEqual(rankSeeds(["보일러"], related, ["보일러방법0"]), []);
});

test("seedSystem — 일상 축만 제도·금융 시드를 막고, 실험 축은 자기 분야 규칙을 쓴다", () => {
  assert.match(seedSystem("daily"), /제도·세금·부동산·금융 시드는 내지 않는다/);
  assert.doesNotMatch(seedSystem("money"), /제도·세금·부동산·금융 시드는/);
  assert.match(seedSystem("money"), /연말정산/);
  for (const axis of ["daily", "money"] as const) assert.match(seedSystem(axis), /JSON 문자열 배열만/);
});

test("toSeedAxis — 모르는 값은 일상", () => {
  assert.equal(toSeedAxis("money"), "money");
  assert.equal(toSeedAxis("car"), "daily"); // 자동차 축은 보류로 삭제(v0.13.3)
  assert.equal(toSeedAxis("부동산"), "daily");
  assert.equal(toSeedAxis(undefined), "daily");
});

test("pickWritableSeeds — A·B 후보가 없는 시드는 빼고 A 많은 순, 같으면 B 많은 순", () => {
  const stats = [
    { seed: "비타민D", a: 0, b: 1, sampled: 6, measured: 6 },
    { seed: "기침가래", a: 0, b: 0, sampled: 6, measured: 6 },
    { seed: "동파", a: 2, b: 1, sampled: 6, measured: 6 },
    { seed: "결로", a: 2, b: 3, sampled: 6, measured: 6 },
  ];
  assert.deepEqual(pickWritableSeeds(stats), ["결로", "동파", "비타민D"]);
});

test("pickWritableSeeds — 측정 실패 시드는 A·B 시드 뒤에 붙이고, 심사에서 후보가 다 빠진 시드는 뺀다", () => {
  const stats = [
    { seed: "치약", a: 0, b: 0, sampled: 6, measured: 0 },
    { seed: "기침가래", a: 0, b: 0, sampled: 6, measured: 6 },
    { seed: "구내염", a: 1, b: 0, sampled: 6, measured: 4 },
    { seed: "치즈", a: 0, b: 0, sampled: 0, measured: 0 }, // 심사에서 다 빠짐 — 칩으로 내지 않는다
  ];
  assert.deepEqual(pickWritableSeeds(stats), ["구내염", "치약"]);
  assert.deepEqual(pickWritableSeeds([{ seed: "떡국", a: 0, b: 0, sampled: 3, measured: 0 }]), ["떡국"]);
});

test("seedSystem — 일상 축은 큰 건강 주제를 피하라고 지시한다", () => {
  assert.match(seedSystem("daily"), /큰 건강 주제는 피한다/);
});

test("finalSeeds — 경쟁도 통과 시드가 0개면 1차 통과 시드를 미확인으로 대신 낸다", () => {
  assert.deepEqual(finalSeeds(["보온재"], ["보온재", "온풍기"]), { seeds: ["보온재"], unverified: false });
  assert.deepEqual(finalSeeds([], ["입욕제", "치즈"]), { seeds: ["입욕제", "치즈"], unverified: true });
  assert.deepEqual(finalSeeds([], []), { seeds: [], unverified: false });
});
