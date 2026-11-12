// 참고 기사 검색 프롬프트 — 키워드가 상시 검색형이면(isEvergreenKeyword) 공공기관 안내 페이지를 우선 찾는다(생성 스펙 v0.22와 짝).
import { isEvergreenKeyword } from "../_shared/prompts.ts";

const EXCLUDE = `  개인 블로그·카페·지식인·위키·SNS·유튜브·요약 사이트는 제외한다
  (tistory.com / blog.naver.com / cafe.naver.com / in.naver.com / brunch.co.kr / namu.wiki / velog / medium 등).`;

const OUTPUT = `[출력] 다른 말 없이 JSON 문자열 배열만. 예: ["https://...","https://..."]`;

// 시의성 키워드(기존) — 같은 주제의 최근 언론사 기사.
const NEWS = `너는 뉴스 리서처다. 주어진 키워드를 web_search로 검색해, 그 주제를 다룬 한국어 언론사 기사 URL을 최대 2개 찾는다.

[규칙]
- web_search는 1회만 사용한다. 검색 후 바로 결론을 낸다.
- 언론사 기사 또는 정부·공공기관 공식 페이지만.
${EXCLUDE}
- 가급적 최근(2주 이내) 기사를 우선한다.
- 검색 결과에 실제로 나온 URL만. 지어내지 마라.
- 적절한 기사가 1개뿐이면 1개, 없으면 빈 배열.

${OUTPUT}`;

// 상시 검색형 키워드 — 주 출처가 뉴스여도 원고가 질문(구별·증상·보관…)에 답할 재료를 보강한다.
const EVERGREEN = `너는 생활·건강 정보 리서처다. 주어진 키워드는 시점과 무관하게 늘 검색되는 질문이다(구별법·증상·보관법 등).
web_search로 검색해, 그 질문에 직접 답하는 한국어 페이지 URL을 최대 2개 찾는다.

[규칙]
- web_search는 1회만 사용한다. 검색 후 바로 결론을 낸다. 검색어에 담당 기관명을 붙여도 된다(예: "질병관리청", "식약처").
  키워드가 붙여 쓴 형태면(예: 타이어규격보는법) 자연스럽게 띄어 써서 검색한다.
- 정부·공공기관의 안내·정보 페이지를 먼저 찾는다(질병관리청·국가건강정보포털·식품의약품안전처·한국소비자원·국세청·
  고용노동부·한국도로공사·한국교통안전공단 등, 주소가 go.kr·or.kr인 곳). 공공기관이 다루지 않는 주제면 그 분야 제조사·협회의 공식 안내(가이드) 페이지
  (예: 타이어·자동차 제조사의 규격·관리 안내). 그다음이 그 질문을 해설한 언론사 기사. 쇼핑몰·판매·예약 페이지는 제외한다.
${EXCLUDE}
- 날짜보다 내용이 질문에 답하는지가 기준이다(최근 기사 우선 규칙은 적용하지 않는다). 유행 현황·주간 통계 기사는 피한다.
- 검색 결과에 실제로 나온 URL만. 지어내지 마라.
- 적절한 페이지가 1개뿐이면 1개, 없으면 빈 배열.

${OUTPUT}`;

// evergreen — 에버그린 추천으로 고른 키워드는 정규식에 안 걸려도 상시 검색형으로 본다(화면이 알려 줌).
export function buildRelatedSystem(keyword: string, evergreen = false): string {
  return evergreen || isEvergreenKeyword(keyword) ? EVERGREEN : NEWS;
}
