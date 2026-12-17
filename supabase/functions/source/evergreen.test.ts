// evergreen.ts self-check (순수 함수 pickCandidates·gradeOf + 검색수·도메인 파싱). 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { FILTER_SYSTEM, gradeOf, infoFirst, isInfoKeyword, parseKept, pickCandidates, VOLUME_MAX, VOLUME_MIN } from "./evergreen.ts";
import { adVolume } from "../_shared/naver.ts";
import { AI_BANNED_HOSTS, BLOCKED_HOSTS, hostMatches } from "../_shared/hosts.ts";

const kw = (keyword: string, volume: number) => ({ keyword, volume });

test("pickCandidates — 검색수 구간 밖은 빼고 큰 순으로", () => {
  const out = pickCandidates(
    [kw("김장무", 10870), kw("김장재료", 870), kw("김장양념", 0), kw("김장김치양념", 4100), kw("김장끝값", VOLUME_MIN)],
    [],
    ["김장"],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["김장김치양념", "김장재료", "김장끝값"]);
  assert.ok(VOLUME_MAX < 10870);
});

test("pickCandidates — 시드 미포함(주제 이탈)과 쇼핑형은 제외", () => {
  const out = pickCandidates(
    [kw("먹태깡", 1930), kw("가습기청소", 2440), kw("가정용가습기추천", 900), kw("귤5KG", 4540), kw("김장세트", 380), kw("경동보일러가격", 2980), kw("김장 재료", 2170)],
    [],
    ["가습기", "귤", " 김장 ", "보일러"],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["가습기청소", "김장 재료"]);
});

test("pickCandidates — 이미 쓴 키워드는 공백 무시하고 서로 포함이면 제외", () => {
  const out = pickCandidates(
    [kw("그릭요거트", 3000), kw("무가당그릭요거트", 3000), kw("그릭요거트먹는법", 2000)],
    ["그릭 요거트 vs 일반 요거트", "무가당 그릭요거트"],
    ["그릭요거트"],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["그릭요거트먹는법"]);
});

test("pickCandidates — 빈 발행 키워드·빈 시드가 결과를 망치지 않는다", () => {
  assert.equal(pickCandidates([kw("가습기청소", 2000)], ["", " "], ["가습기", ""]).length, 1);
  assert.equal(pickCandidates([kw("가습기청소", 2000)], [], [""]).length, 0);
});

test("pickCandidates — 업체·상품을 찾는 검색(출장·렌탈·중고)은 제외", () => {
  const out = pickCandidates(
    [kw("대전출장배터리교체", 1430), kw("한국타이어렌탈", 3570), kw("중고타이어", 2000), kw("타이어규격보는법", 2370)],
    [],
    ["배터리교체", "타이어"],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["타이어규격보는법"]);
});

test("isInfoKeyword — 시드를 뺀 나머지에 질문형 단어가 있을 때만", () => {
  for (const [k, seed] of [["윈터타이어교체시기", "타이어"], ["타이어규격보는법", "타이어"], ["자동차냉각수보충", "냉각수"], ["하이패스카드발급", "하이패스"], ["가습기청소", "가습기"]]) {
    assert.ok(isInfoKeyword(k, [seed]), k);
  }
  for (const [k, seed] of [["한국타이어등급", "타이어"], ["킥스엔진오일", "엔진오일"], ["K5브레이크패드", "브레이크패드"], ["김장재료", "김장"]]) {
    assert.ok(!isInfoKeyword(k, [seed]), k);
  }
  // 시드 자체에 든 단어는 세지 않는다(시드 "배터리교체주기"의 "주기")
  assert.ok(!isInfoKeyword("레이배터리교체주기", ["배터리교체주기"]));
});

test("infoFirst — 정보형을 앞으로, 무리 안 순서는 그대로", () => {
  const list = ["타이어ABC", "윈터타이어교체시기", "한국타이어등급", "타이어규격보는법"].map((keyword) => ({ keyword }));
  assert.deepEqual(infoFirst(list, ["타이어"]).map((c) => c.keyword), ["윈터타이어교체시기", "타이어규격보는법", "타이어ABC", "한국타이어등급"]);
});

test("parseKept — 번호 배열을 0부터 세는 위치로, 범위 밖·중복·숫자 아님은 버림", () => {
  assert.deepEqual(parseKept("남길 번호\n[1, 4, 4, 9, 0, \"2\", 3.5]", 5), [0, 3]);
  assert.deepEqual(parseKept("[]", 5), []); // 남길 게 없다는 답은 그대로 존중
  assert.equal(parseKept("없음", 5), null); // 배열을 못 읽으면 심사 실패
  assert.equal(parseKept("[1,", 5), null);
});

test("parseKept — 설명 속 괄호는 건너뛰고 마지막 배열을 읽는다(온풍기 실사례)", () => {
  assert.deepEqual(parseKept("1. 온풍기전기세 [남긴다]\n2. 신일온풍기 [뺀다]\n\n[1, 3]", 5), [0, 2]);
  assert.deepEqual(parseKept("[1, 2]\n수정: [2]", 5), [1]); // 고친 답이 뒤에 오면 그걸 쓴다
  assert.equal(parseKept("1. 온풍기전기세 [남긴다]\n2. 신일온풍기 [뺀", 5), null); // 잘린 응답
});

test("gradeOf — 에버그린 전용 구간: 3만 이하 A, 7만 이하 B, 초과 C", () => {
  assert.equal(gradeOf(20017), "A"); // 윈터타이어교체시기
  assert.equal(gradeOf(30000), "A");
  assert.equal(gradeOf(39574), "B"); // 타이어규격보는법
  assert.equal(gradeOf(70000), "B");
  assert.equal(gradeOf(74604), "C"); // 비타민D3효능 — 10만 기준에선 B였다
  assert.equal(gradeOf(172358), "C"); // 자동차배터리교체시기
});

test("adVolume — '< 10'은 0, 숫자는 그대로", () => {
  assert.equal(adVolume("< 10"), 0);
  assert.equal(adVolume(1370), 1370);
});

test("hostMatches — 하위 도메인 포함, 잘못된 URL은 차단", () => {
  assert.equal(hostMatches("https://m.blog.naver.com/x", BLOCKED_HOSTS), true);
  assert.equal(hostMatches("https://www.hani.co.kr/arti/1", AI_BANNED_HOSTS), true);
  assert.equal(hostMatches("https://www.donga.com/news/1", [...AI_BANNED_HOSTS, ...BLOCKED_HOSTS]), false);
  assert.equal(hostMatches("not a url", BLOCKED_HOSTS), true);
});

test("FILTER_SYSTEM — 제품 이름만 있는 키워드는 빼고, 제품 + 질문은 남기라고 지시한다", () => {
  assert.ok(FILTER_SYSTEM.includes("제품 이름만 있고 무엇을 묻는지가 없는 것"));
  assert.ok(FILTER_SYSTEM.includes("USB손난로충전방법")); // 남기는 예
});
