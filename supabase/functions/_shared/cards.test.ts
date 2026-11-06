// cards.ts self-check. 실행: npm test (node --test)
import test from "node:test";
import assert from "node:assert/strict";
import { splitCards } from "./cards.ts";

const ARTICLE_ONLY = `## 제목

본문입니다.

출처: 동아일보 외`;

const WITH_DATA = `${ARTICLE_ONLY}

\`\`\`json
{"thumb":{"category":"이슈 분석","title":"제목입니다","amount":"64% 상승","sub":"부제","caption":"오늘 이슈, 쉽게 정리"},
 "data":{"title":"품목별 가격","subtitle":"9월 기준","rows":[{"name":"애호박","amount":"2380","unit":"원","value":2380},{"name":"사과","amount":"29800","unit":"원","value":29800}],"note":"평년 대비","source":"출처: 동아일보 외"}}
\`\`\``;

const WITHOUT_DATA = `[이미지: 썸네일]
## 제목

[이미지: 데이터카드]
본문입니다.

출처: 동아일보 외

\`\`\`json
{"thumb":{"category":"이슈 분석","title":"제목입니다"},"data":null}
\`\`\``;

test("카드 JSON 없음 — cards:null, 원고는 그대로", () => {
  const { article, cards } = splitCards(ARTICLE_ONLY);
  assert.equal(article, ARTICLE_ONLY.trim());
  assert.equal(cards, null);
});

test("data 있음 — thumb·data 둘 다 파싱, [이미지: 데이터카드] 줄 유지", () => {
  const withPlaceholder = `[이미지: 데이터카드]\n${WITH_DATA}`;
  const { article, cards } = splitCards(withPlaceholder);
  assert.ok(cards);
  assert.equal(cards.thumb.title, "제목입니다");
  assert.equal(cards.thumb.amount, "64% 상승");
  assert.ok(cards.data);
  assert.equal(cards.data.rows.length, 2);
  assert.equal(cards.data.rows[0].value, 2380);
  assert.ok(article.includes("[이미지: 데이터카드]"));
  assert.ok(!article.includes("```json"));
});

test("data:null — 데이터카드 자리표시자 줄 제거, 썸네일 줄은 유지", () => {
  const { article, cards } = splitCards(WITHOUT_DATA);
  assert.ok(cards);
  assert.equal(cards.data, null);
  assert.ok(article.includes("[이미지: 썸네일]"));
  assert.ok(!article.includes("[이미지: 데이터카드]"));
});

test("깨진 JSON — cards:null, 원고 텍스트는 최대한 살린다", () => {
  const broken = `${ARTICLE_ONLY}\n\n\`\`\`json\n{ 이건 json이 아님\n\`\`\``;
  const { article, cards } = splitCards(broken);
  assert.equal(cards, null);
  assert.ok(article.startsWith("## 제목"));
});

test("thumb.title 없으면 무효 처리(최소 검증)", () => {
  const invalid = `${ARTICLE_ONLY}\n\n\`\`\`json\n{"thumb":{"category":"x"}}\n\`\`\``;
  const { cards } = splitCards(invalid);
  assert.equal(cards, null);
});

test("rows 5개 초과면 5개로 자른다", () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ name: `항목${i}`, value: i }));
  const raw = `${ARTICLE_ONLY}\n\n\`\`\`json\n${JSON.stringify({
    thumb: { category: "x", title: "t" },
    data: { title: "d", rows },
  })}\n\`\`\``;
  const { cards } = splitCards(raw);
  assert.equal(cards?.data?.rows.length, 5);
});

test("JSON 블록이 아예 없으면 cards null + 데이터카드 자리표시자 제거, 썸네일 자리는 유지", () => {
  const raw = "[이미지: 썸네일]\n도입이에요.\n\n[이미지: 데이터카드]\n\n출처: 동아일보 외";
  const { article, cards } = splitCards(raw);
  assert.equal(cards, null);
  assert.ok(!article.includes("[이미지: 데이터카드]"), article);
  assert.ok(article.startsWith("[이미지: 썸네일]"));
  assert.ok(article.endsWith("출처: 동아일보 외"));
});

// data 하나만 바꿔 끼운 원고+카드 원문
const withData = (data: unknown) =>
  `${ARTICLE_ONLY}\n\n\`\`\`json\n${JSON.stringify({ thumb: { category: "x", title: "t" }, data })}\n\`\`\``;

test("type 없음 + rows → ranking(예전 계약 호환)", () => {
  const { cards } = splitCards(WITH_DATA);
  assert.equal(cards?.data?.type, "ranking");
});

test("bignumber — hero·subs 파싱, subs는 3개까지", () => {
  const { cards } = splitCards(
    withData({ type: "bignumber", title: "인상", hero: "7.8", unit: "%", heroLabel: "평균", subs: ["a", "b", "c", "d"] }),
  );
  assert.equal(cards?.data?.type, "bignumber");
  if (cards?.data?.type !== "bignumber") return;
  assert.equal(cards.data.hero, "7.8");
  assert.deepEqual(cards.data.subs, ["a", "b", "c"]);
});

test("change — before·after·diff 파싱", () => {
  const { cards } = splitCards(
    withData({
      type: "change",
      title: "은행 개점",
      before: { label: "지금", amount: "9:00" },
      after: { label: "2027년 4월부터", amount: "9:30" },
      diff: "30분 늦게",
    }),
  );
  if (cards?.data?.type !== "change") return assert.fail("change 아님");
  assert.equal(cards.data.after.amount, "9:30");
  assert.equal(cards.data.diff, "30분 늦게");
});

test("필수 필드 누락·모르는 type → data null", () => {
  assert.equal(splitCards(withData({ type: "bignumber", title: "x" })).cards?.data, null);
  assert.equal(splitCards(withData({ type: "change", title: "x", before: { amount: "1" } })).cards?.data, null);
  assert.equal(splitCards(withData({ type: "timeline", title: "x", steps: [{ label: "a" }] })).cards?.data, null);
  // compare는 left·right와 완전한 행 2개 이상이 있어야 한다
  assert.equal(splitCards(withData({ type: "compare", title: "x", left: "A", rows: [{ item: "a", left: "1", right: "2" }, { item: "b", left: "1", right: "2" }] })).cards?.data, null);
  assert.equal(splitCards(withData({ type: "compare", title: "x", left: "A", right: "B", rows: [{ item: "a", left: "1", right: "2" }, { item: "b", left: "1" }] })).cards?.data, null);
});

test("data.title이 비면 썸네일 제목(줄바꿈은 공백)으로 채운다", () => {
  const raw = `${ARTICLE_ONLY}\n\n\`\`\`json\n${JSON.stringify({
    thumb: { category: "x", title: "농업경영주 고용보험\n가입 대상은?" },
    data: { type: "bignumber", title: "", hero: "0.007", unit: "%" },
  })}\n\`\`\``;
  assert.equal(splitCards(raw).cards?.data?.title, "농업경영주 고용보험 가입 대상은?");
});

test("compare — left·right·rows 파싱, 빈 칸 있는 행은 버리고 5행까지", () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ item: `항목${i}`, left: `독감${i}`, right: `감기${i}` }));
  rows.splice(1, 0, { item: "빈칸", left: "", right: "x" });
  const cards = splitCards(withData({ type: "compare", title: "독감 vs 감기", left: "독감", right: "감기", rows })).cards;
  assert.ok(cards?.data?.type === "compare");
  assert.equal(cards.data.left, "독감");
  assert.equal(cards.data.rows.length, 5);
  assert.ok(cards.data.rows.every((r) => r.item !== "빈칸"));
});
