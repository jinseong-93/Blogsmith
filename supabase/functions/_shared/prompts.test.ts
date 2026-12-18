// prompts.ts self-check. 실행: npm test (node --test, 타입은 Node가 스트립)
import test from "node:test";
import assert from "node:assert/strict";
import {
  BLOG_CATEGORIES,
  buildSystemPrompt,
  buildUserPrompt,
  CARD_CATEGORY,
  DEFAULT_INTENT,
  INTENT_BLOCKS,
  isEvergreenKeyword,
  isIntentType,
} from "./prompts.ts";

test("의도 유형 6종이 모두 정의돼 있다", () => {
  assert.equal(Object.keys(INTENT_BLOCKS).length, 6);
});

test("isIntentType: 유효 슬러그만 통과", () => {
  assert.ok(isIntentType("cause"));
  assert.ok(!isIntentType("bogus"));
  assert.ok(!isIntentType(42));
});

test("시스템 프롬프트 = 공통부 + 해당 유형 블록", () => {
  const sys = buildSystemPrompt("compare");
  assert.ok(sys.includes("정보형 블로그 전문 작가"));
  assert.ok(sys.includes(INTENT_BLOCKS.compare.block));
  assert.ok(!sys.includes(INTENT_BLOCKS.explain.block));
});

test("유저 프롬프트에 입력 4종이 들어간다", () => {
  const u = buildUserPrompt({
    keyword: "기준금리",
    title: "기준금리 왜 내렸나",
    intent: "cause",
    sourceText: "한국은행은 2026년 9월 기준금리를 2.5%로 인하했다.",
  });
  assert.ok(u.includes("키워드: 기준금리"));
  assert.ok(u.includes("제목: 기준금리 왜 내렸나"));
  assert.ok(u.includes(`의도 유형: ${INTENT_BLOCKS.cause.label}`));
  assert.ok(u.includes("2.5%"));
});

test("기본 의도 유형은 설명형", () => {
  assert.equal(DEFAULT_INTENT, "explain");
  assert.equal(INTENT_BLOCKS[DEFAULT_INTENT].label, "설명형");
});

test("출처 표기 v0.6 — 입력 태그는 [출처n], 본문 언론사명·메모 금지가 공통부에 있다", () => {
  const sys = buildSystemPrompt("cause");
  assert.ok(sys.includes("언론사명은 본문에 절대 쓰지 않는다"));
  assert.ok(sys.includes("원고 밖 메모·주석 금지"));
  assert.ok(sys.includes("[사실·정직성]보다 우선한다"));
  assert.ok(!sys.includes("○○ 기준 A, △△ 기준 B"));
  const u = buildUserPrompt({ keyword: "k", title: "t", intent: "cause", sourceText: "s" });
  assert.ok(u.includes("[출처n: 매체명 날짜]"));
  assert.ok(!u.includes("[주 출처]"));
});

test("카드 이미지 v0.7 — 자리표시자 규칙 + 의도별 category가 프롬프트에 박힌다", () => {
  assert.equal(Object.keys(CARD_CATEGORY).length, 6);
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("[이미지 자리표시자]"));
  assert.ok(sys.includes("[이미지: 썸네일]"));
  assert.ok(sys.includes("[이미지: 데이터카드]"));
  for (const t of ['"type":"ranking"', '"type":"bignumber"', '"type":"change"']) assert.ok(sys.includes(t), t);
  assert.ok(sys.includes(`"category":"${CARD_CATEGORY.howto}"`));
  assert.ok(sys.includes(`thumb.category는 "${CARD_CATEGORY.howto}"를 그대로 쓴다`));
  // 다른 유형을 넣으면 그 유형의 category로 바뀐다 — 하드코딩 아님.
  const sysCompare = buildSystemPrompt("compare");
  assert.ok(sysCompare.includes(`"category":"${CARD_CATEGORY.compare}"`));
  assert.ok(!sysCompare.includes(`"category":"${CARD_CATEGORY.howto}"`));
});

test("가독성 강화 v0.8 — 한 문단 한 문장·섹션당 볼드 최소 1개·소제목 상한이 공통부에 있다", () => {
  const sys = buildSystemPrompt("explain");
  assert.ok(sys.includes("한 문단에 문장을 두 개 붙이지 않는다"));
  assert.ok(sys.includes("섹션당 최소 1개, 최대 3개"));
  assert.ok(sys.includes("본문 소제목은 3개 이하(🔍 결론부터·FAQ·요약은 세지 않는다)"));
});

test("v0.21 — 설명형 골격은 정의+배경 한 섹션, 본문 소제목 self-check 짝", () => {
  const sys = buildSystemPrompt("explain");
  assert.ok(sys.includes("정의와 배경은 한 섹션으로 묶는다"));
  assert.ok(!sys.includes("각 소제목은 이 4단계에 대응"));
  assert.ok(sys.includes("본문 소제목(결론부터·FAQ·요약 제외)이 4개 이상인가?"));
});

test("태그 출력 v0.8 — 개수·구성·금지 규칙이 공통부에 있고 카드 자리표시자를 밀어내지 않는다", () => {
  const sys = buildSystemPrompt("news");
  assert.ok(sys.includes("[태그 출력]"));
  assert.ok(sys.includes("10개 안팎(최대 12개)"));
  assert.ok(sys.includes("같은 말의 변형을 여러 개 나열하지 않는다"));
  // 태그 줄은 카드 JSON보다 앞이라는 순서 지시가 카드 가이드 쪽에도 반영됐다.
  assert.ok(sys.includes("태그 줄까지가 원고다"));
  assert.ok(sys.includes("[이미지: 썸네일]"));
});

test("카테고리 추천 v0.9 — 실제 블로그 카테고리 목록 + 새 카테고리 제안 형식이 공통부에 있다", () => {
  assert.equal(BLOG_CATEGORIES.length, 4);
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("[카테고리 추천]"));
  for (const c of BLOG_CATEGORIES) assert.ok(sys.includes(c), c);
  assert.ok(sys.includes("새로 추천:"));
  assert.ok(sys.includes('"[카테고리] '));
});

test("수치 나열 예시 v0.10 — 실제 위반 사례를 예시로 든 규칙 + self-check 짝이 공통부에 있다", () => {
  const sys = buildSystemPrompt("cause");
  assert.ok(sys.includes("수치를 3개 이상 나열할 땐 산문으로 늘어놓지 않는다"));
  assert.ok(sys.includes("휘발유는 122원, 경유는 145원, 부탄은 51원 내렸다"));
  assert.ok(sys.includes("한 문장에 수치를 3개 이상 늘어놓지 않았나?"));
});

test("가독성 v0.12 — 행동 목록은 번호 목록, 결론부터는 한 문장에 사실 하나 + self-check 짝", () => {
  const sys = buildSystemPrompt("news");
  assert.ok(sys.includes("번호 목록(1. 2. 3.)으로"));
  assert.ok(sys.includes("한 문장에 사실 하나만"));
  assert.ok(sys.includes("번호 목록으로 뺐나?"));
  assert.ok(sys.includes("결론부터가 3줄을 넘나?"));
});

test("v0.13 — 요약·번호 목록 섹션도 볼드 + 카드 type별 스키마에 title 명시", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("요약·번호 목록 섹션도 예외가 아니다"));
  assert.equal(sys.match(/"title":"카드 제목"/g)?.length, 4); // ranking·bignumber·change·compare(v0.22)
});

test("v0.18 — 데이터 카드는 썸네일 보완: bignumber hero로 thumb.amount 반복 금지", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("데이터 카드는 썸네일을 보완한다"));
  assert.ok(sys.includes("bignumber의 hero로 thumb.amount와 같은 숫자를"));
});

test("v0.19 — 본문 섹션 문장 상한 + 행정 내부 수치 제한 + self-check 짝", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("섹션당 문장 5개 이내"));
  assert.ok(sys.includes("본문 섹션에 문장이 6개 이상인가?"));
});

test("v0.20(v0.24 45자) — 문장 길이·숫자 2개, 섹션 숫자 3개, FAQ 기본 생략 + self-check 짝", () => {
  const sys = buildSystemPrompt("news");
  assert.ok(sys.includes("45자를 넘기지 않는다(모바일에서 2줄이 안 되게). 숫자는 한 문장에 2개까지"));
  assert.ok(sys.includes("섹션당 핵심 숫자 3개까지"));
  assert.ok(sys.includes("FAQ와 \"함께 발표된 내용\"은 기본적으로 넣지 않는다"));
  assert.ok(sys.includes("45자 넘는 문장이나 숫자 3개 이상 든 문장이 있나?"));
});

test("v0.17 — 한 글 한 주제(종합 기사 대응) + FAQ로 다른 주제 털어넣기 금지 + self-check 짝", () => {
  const sys = buildSystemPrompt("news");
  assert.ok(sys.includes("한 글 한 주제."));
  assert.ok(sys.includes("FAQ를 본문에서 뺀 주제를 다시 꺼내는 자리로 쓰지 않는다"));
  assert.ok(sys.includes("한 주제로 좁혔나?"));
});

test("v0.16 — 카테고리는 독자 기준 판정, 형식 예시가 특정 카테고리를 암시하지 않는다", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes('"이 글이 왜 여기 있지?"'));
  assert.ok(!sys.includes(`"[카테고리] ${BLOG_CATEGORIES[0]}"`));
});

test("v0.15 — 카드 숫자 두 층: 핵심 수치는 본문, 보조 문구는 본문 또는 출처", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("카드 숫자는 두 층으로 지킨다"));
  assert.ok(sys.includes("보조 문구 숫자가 본문이나 출처에 실제로 있는가?"));
  assert.ok(!sys.includes("카드에 쓰는 모든 숫자·문구는 본문에 이미 쓴 값"));
});

test("v0.14 — FAQ 질문 줄은 볼드", () => {
  assert.ok(buildSystemPrompt("explain").includes('질문 줄은 "**Q. 질문**"처럼 통째로 볼드'));
});

test("숫자 표기 통일 v0.11 — 콤마·한글 단위 혼용 금지 규칙 + self-check 짝이 공통부에 있다", () => {
  const sys = buildSystemPrompt("howto");
  assert.ok(sys.includes("1,000 이상인 숫자는 항상 천 단위 콤마를 넣는다"));
  assert.ok(sys.includes("1만380원"));
  assert.ok(sys.includes("숫자 표기가 통일됐나?"));
});

test("isEvergreenKeyword: 구별·증상·보관류만 상시 검색형, 기한 있는 신청방법·뉴스는 아님", () => {
  for (const k of ["독감 증상 vs 감기 구별법", "케첩 유통기한", "게실염 증상 장염 차이", "개봉 통조림 냉장보관", "마황 복용 주의사항", "검정콩 황색콩 영양 차이"]) {
    assert.ok(isEvergreenKeyword(k), k);
  }
  for (const k of ["근로장려금 신청방법", "서울지하철 파업 일정", "수소차 보조금 2027", "아동수당 통장 금리"]) {
    assert.ok(!isEvergreenKeyword(k), k);
  }
});

test("상시 검색형 키워드면 상시 검색형 규칙 블록이 유형 블록 뒤·카드 안내 앞에 붙는다", () => {
  const on = buildSystemPrompt("compare", "독감 증상 vs 감기 구별법");
  const off = buildSystemPrompt("compare", "근로장려금 신청방법");
  assert.ok(on.includes("[상시 검색형 키워드 — 이 원고에 적용]"));
  assert.ok(!off.includes("[상시 검색형 키워드"));
  assert.ok(on.indexOf("[상시 검색형") > on.indexOf(INTENT_BLOCKS.compare.block));
  assert.ok(on.indexOf("[상시 검색형") < on.indexOf("[카드 데이터"));
  assert.ok(!buildSystemPrompt("explain").includes("[상시 검색형")); // 키워드 없이 부르면 예전과 같다
});

test("v0.23 — 전문 용어 풀어 쓰기 + self-check 짝", () => {
  const sys = buildSystemPrompt("compare");
  assert.ok(sys.includes("전문 용어는 풀어 쓴다."));
  assert.ok(sys.includes("설명 없는 영문 약어·측정 단위"));
});

test("evergreen 플래그 — 정규식에 안 걸리는 키워드도 상시 검색형 규칙 블록이 붙는다", () => {
  assert.ok(!isEvergreenKeyword("윈터타이어교체시기"));
  assert.ok(!buildSystemPrompt("explain", "윈터타이어교체시기").includes("[상시 검색형"));
  const on = buildSystemPrompt("explain", "윈터타이어교체시기", true);
  assert.ok(on.includes("[상시 검색형 키워드 — 이 원고에 적용]"));
  assert.ok(on.includes("홍보 내용은 쓰지 않는다")); // 업체 보도자료가 출처일 때(타이어뱅크 547개 매장)
});

test("v0.24 — 상대 날짜 금지·문장 45자·요약에 결론 숫자 반복 금지·howto 배지", () => {
  const sys = buildSystemPrompt("howto", "저체온증 대처법");
  assert.ok(sys.includes("읽는 날에 따라 뜻이 바뀌는 말은 쓰지 않는다"));
  assert.ok(sys.includes("45자를 넘기지 않는다"));
  assert.ok(sys.includes("썸네일 카드 핵심 수치와 🔍 결론부터의 숫자는 요약에 다시 쓰지 않는다"));
  assert.equal(CARD_CATEGORY.howto, "방법 정리");
  assert.ok(!sys.includes("오늘 이슈"));
});

test("v0.26 — 건강·안전 기준은 기관 것만 일반 기준, 제품 기준은 한정 + self-check 짝", () => {
  const sys = buildSystemPrompt("explain", "어린이고불소치약", true);
  assert.ok(sys.includes("공공기관·학회·전문가가 밝힌 것만 일반 기준으로 쓴다"));
  assert.ok(sys.includes("제품·업체 자료의 기준(권장 연령·함량)을 기관 기준이나 일반 규칙처럼 쓰지 않았나?"));
});
