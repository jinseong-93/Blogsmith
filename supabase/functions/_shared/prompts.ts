// 생성 레이어 프롬프트 조립 — 공통 시스템 프롬프트 + 의도 유형 6종 블록.
// 스펙: 정보형-글-뼈대-프롬프트-정의.md §4(공통) · §5(유형 블록) · §6(조립).
// 유형 추가 시 INTENT_BLOCKS에 항목 하나만 추가하면 된다(설계·코드 무변경 지향).

// §4 공통 시스템 프롬프트에서 [입력] 블록만 뺀 고정부. [입력]은 요청마다 바뀌므로 user 메시지로 보낸다.
export const COMMON_SYSTEM = `[역할] 너는 정보형 블로그 전문 작가다. 다정한 '~해요'체, 입문자 눈높이로 쉽게 쓴다.

[반드시 지킬 것]
- 출처 본문에 있는 숫자·날짜·고유명사만 사용. 없는 사실·인용 지어내기 금지.
- 헤지 표현 남발 금지: "~일 수 있습니다 / 다양하다 / 중요하다 / 주목된다".
- 모든 핵심 문장에 앵커(숫자·날짜·고유명사·출처) 하나 이상.
- 한 문단 최대 2줄. 문장 사이 줄바꿈으로 모바일 가독성 확보.
- 정치·투자·의료 등 민감 주제는 단정하지 말고 중립·정보 제공에 그친다.

[공통 뼈대 — 순서 고정]
1) 공감 질문 도입 (1~2줄)
2) 🔍 결론부터 (핵심 답 3줄)
3) [본문 — 아래 유형 블록의 골격을 따른다]
4) FAQ 2~3문항 (독자가 실제로 검색할 질문 형태로)
5) 요약 + 마무리 한 줄

[출력 형식] 스타일 없는 구조화 텍스트. 소제목은 ##, 강조는 **만. 색·형광펜 넣지 말 것(서식은 규칙 엔진 담당).

[마지막에 스스로 점검 후 최종본만 출력]
- 헤지 표현이 남았나?  - 각 섹션에 출처 앵커가 있나?
- 문단이 2줄을 넘나?    - FAQ가 검색형 질문인가?
- 걸리는 게 있으면 고쳐서 최종본만 출력한다.`;

// §5 유형별 프롬프트 블록. key = API 슬러그, label = 스펙 한국어 이름.
export const INTENT_BLOCKS = {
  explain: {
    label: "설명형",
    block: `[본문 골격] 정의 → 배경(왜 생겼나) → 구체 예시 → 전망/의미
각 소제목은 이 4단계에 대응. 정의는 한 문장으로 먼저 못 박는다.`,
  },
  news: {
    label: "사건·속보형",
    block: `[본문 골격] 한 줄 요약 → 경위(시간순) → 각 측 반응 → 향후
경위는 날짜·시간 순서로. 반응은 출처에 있는 발언만 인용.`,
  },
  cause: {
    label: "원인·전망형",
    block: `[본문 골격] 현상(수치 제시) → 원인 3가지 → 영향(대상별) → 전망
전망은 단정 금지. "○○에 따르면" 형태로 중립 서술.`,
  },
  howto: {
    label: "방법·정보형",
    block: `[본문 골격] 대상(누가) → 조건 → 방법(번호 단계) → 주의점·마감
방법은 실제로 따라 할 수 있게 단계별로. 마감·예외를 반드시 명시.`,
  },
  person: {
    label: "인물·화제형",
    block: `[본문 골격] 프로필 요약 → 화제가 된 이유 → 반응/여파
공개된 사실만. 미확인·사생활 정보 금지.`,
  },
  compare: {
    label: "비교·논쟁형",
    block: `[본문 골격] 쟁점 요약 → A/B 입장 대칭 → 한눈 비교표(4행) → 중립 정리
어느 쪽도 편들지 않는다. 표는 항목명 한 단어로.`,
  },
} as const;

export type IntentType = keyof typeof INTENT_BLOCKS;

// §6: 유형이 애매하면 기본값은 설명형.
export const DEFAULT_INTENT: IntentType = "explain";

// 의도 분류용 요약 가이드(스펙 §3). source·classify가 공유한다.
export const INTENT_GUIDE = `- explain(설명형): "○○ 뜻/이란", 신조어·개념·제도 설명
- news(사건·속보형): "○○ 무슨 일/논란", 사고·발표·논란
- cause(원인·전망형): "○○ 왜 오르나/전망", 환율·주가·물가·금리 등 수치 변동
- howto(방법·정보형): "○○ 신청방법/자격/마감", 지원금·정책 혜택·절차
- person(인물·화제형): "○○ 누구/프로필", 갑자기 뜬 인물·밈
- compare(비교·논쟁형): "A vs B/차이", 제도·제품·후보 비교`;

export function isIntentType(v: unknown): v is IntentType {
  return typeof v === "string" && v in INTENT_BLOCKS;
}

export function buildSystemPrompt(intent: IntentType): string {
  return `${COMMON_SYSTEM}\n\n[본문 유형 블록]\n${INTENT_BLOCKS[intent].block}`;
}

export function buildUserPrompt(input: {
  keyword: string;
  title: string;
  intent: IntentType;
  sourceText: string;
}): string {
  return `[입력]
- 키워드: ${input.keyword}
- 제목: ${input.title}
- 의도 유형: ${INTENT_BLOCKS[input.intent].label}
- 출처 본문:
${input.sourceText}`;
}
