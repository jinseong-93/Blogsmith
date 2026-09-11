# 개발 일지

> 커밋마다 최상단에 항목을 추가한다. 형식: `## YYYY-MM-DD — <커밋 요약>` 아래 `무엇을` / `왜` / `트레이드오프`.

## 2026-09-11 — 색 앵커 과다 굵기 수정

무엇을: `renderer/index.ts` — 색 강조 앵커에 무조건 붙던 `font-weight:700`을 **형광펜(배경색)이
붙은 앵커에만** 남기고, 색만 입히는 나머지는 굵기를 뺌. `renderer.test.ts`에 회귀 방지 테스트 추가
(형광펜 없는 색 span엔 font-weight 없어야 함, 굵은 건 전부 형광펜 동반해야 함) — 9케이스.

검증: 실제 원고("아이폰 듀오", 숫자·날짜·가격 밀도 높은 스펙 기사)로 확인 — 앵커 문단 6개 중
`font-weight:700`은 형광펜 붙은 2개(+헤딩 4개)뿐, 나머지 2개는 색만. `npm test` 9/9, 빌드·린트 통과.

왜: 사용자가 "글자가 전부 굵게 나온다" 제보. 마크다운 `**`는 원고에 하나도 없었고, 원인은
숫자·날짜가 문단마다 있는 원고(스펙·가격 기사)에서 렌더러가 "문단당 앵커 1개"를 지키면서도
그 1개마다 굵기까지 강제해, 문단 수가 많으면 굵은 단어가 전체에 흩뿌려져 "다 굵다"로 보인 것.
색상 자체는 문단당 1개 규칙(§9.6) 그대로 유지 — 굵기만 형광펜(진짜 강조 3개 이내)에 한정.

## 2026-09-11 — 생성 프롬프트 v0.5 반영 (시간차 사건 순서 보존)

무엇을: `COMMON_SYSTEM`[사실·정직성]에 "사건이 시간차로 일어났으면 순서를 뭉개지 않는다.
결론·요약에서 압축할 때도 'A에 이어 B' 식으로 선후를 살린다. 서로 다른 시점의 일을 한 시점에
동시에 일어난 것처럼 서술하지 않는다" 추가. self-check에 짝 항목 추가. `INTENT_BLOCKS.cause`
블록에 "전망은 단정 금지. 엇갈리면 양측 대칭." 한 줄 추가(§5.3 신규 ⚠️ 반영).

검증: generate 재배포 후 curl — WTI(9월 8일)·브렌트유(9월 10일, 이틀 차) 두 유종이 다른 날
100달러를 넘은 케이스. "동시에 움직인 게 아니라 시차를 두고 순차적으로"라고 명시적으로 구분,
요약도 "WTI 돌파(9월 8일)에 이어 브렌트유도 이틀 뒤"로 선후 유지. 전문가 전망 두 갈래(장기화 vs
곧 진정)도 한쪽으로 안 몰고 대칭 서술. 23초·$0.022.

왜: 사용자가 스펙 v0.5로 개정 — 실제 유가 원고에서 "두 유종이 나란히 배럴당 100달러를 넘었다"로
동시 돌파처럼 뭉갠 오류를 잡기 위함(3.2 §12 "시간 축 일반화 오류 = 지역 공간 축과 같은 계열").

## 2026-09-11 — 규칙 엔진 간격 조정 (네이버 붙여넣기 결과 피드백)

무엇을: `palette.ts`에 `para` 필드 추가(문단 `<p>` 스타일을 프리셋으로). 문단 간격 12px→26px,
소제목 여백 28/12→44/16, 문단 안 문장 사이 `<br>`→`<br><br>`(한 줄 띄우기), 본문 폰트 16px 명시.
인용·표 여백도 16→26px.

왜: 네이버에 서식째 붙여넣은 결과가 문단·섹션 구분 없이 빽빽하다는 사용자 피드백(스샷).

트레이드오프: `<br><br>`는 스펙 "문장 사이 줄바꿈"보다 한 칸 더 — 모바일에서 숨 쉴 공간 우선.
앵커 정규식이 조사·동사를 애매하게 잡는 건 이번 범위 밖(별도).

## 2026-09-11 — 생성 프롬프트 v0.4 반영

무엇을: `정보형-글-뼈대-프롬프트-정의.md` v0.4를 `_shared/prompts.ts` `COMMON_SYSTEM`에 반영.
§6이 [사실·정직성] / [출처 표기] / [문장·구조] 3섹션으로 재편됨:
- 출처 표기(§3.6 신설): 본문에 `(참고1)`·`[주 출처]` 논문식 태그 금지, "○○에 따르면" 자연어로
  녹이고 매체명은 글 맨 아래 "출처: ○○ 외" 한 줄만.
- 발언·수치 주체 혼동 금지(§3.2, 교수 인용에 질병청 통계 섞인 실측 사고 반영).
- 확정/단정 구분: 출처 뒷받침 사실은 확정적으로, 헤지는 근거 없는 해석·전망에만.
- 보고서 문어체 금지, SEO 키워드 인위 반복 금지(§2.8).
- 요약=구체적 행동(날짜·수치 포함) + 과장·공포 조성 금지(특히 의료·재난).
- self-check 항목 대폭 확장. `buildUserPrompt` 라벨 문구도 "내부 태그 — 원고엔 남기지 마라"로.
§7 유형 블록은 v0.4에서 변경 없음.

검증: generate 재배포 후 curl(어린이 독감 백신, howto, 주+참고 2출처) — 본문에 태그 안 새고
"질병관리청에 따르면"·"엄중식 교수는 …설명했어요"로 자연어 표기, 하단 "출처: 동아일보, 경향신문 외",
질병청 통계와 교수 발언이 분리됨, 마무리가 날짜 포함 행동 제안, 공포 조성 없음. 35초·$0.034.

왜: 사용자가 스펙 v0.4로 개정. .md ↔ prompts.ts 수동 싱크.

## 2026-09-09 — 클립보드 레이어 (1.7) — 서식째 복사

무엇을: `src/clipboard.ts` — `copyFormatted(html, plain)`이 `navigator.clipboard.write`로
`text/html`+`text/plain`을 함께 얹음(네이버가 text/html을 읽어 서식 복원). `attachCopyHandler`는
미리보기 요소의 `copy` 이벤트를 가로채 드래그+Ctrl+C 도 서식째 복사되게. App.tsx에 "서식째 복사"
버튼(초록) + "복사됨 ✓" 피드백, 미리보기 div에 ref + useEffect로 copy 핸들러 부착.

왜: 사용자가 "원문"(마크다운) 탭을 복사해 네이버에 붙여넣어 `##`·`**`·`|`가 그대로 나온 스샷 제보.
복사 기능 자체가 없어서 브라우저가 평문만 복사하던 문제.

트레이드오프: 네이버 실제 붙여넣기 결과(h3·표·색·형광펜이 살아 붙는지)는 원고 생성 비용($0.09)
+ 사용자 네이버라 육안 확인은 사용자 몫. clipboard.ts는 브라우저 API 얇은 래퍼라 단위 테스트
생략(YAGNI) — 서식 HTML을 만드는 renderer는 이미 8케이스 테스트됨.

## 2026-09-09 — 규칙 엔진 (1.6) — 원고 → 네이버용 서식 HTML

무엇을: `src/renderer/` — `renderToHtml(article)`가 구조화 텍스트를 서식 HTML로. 블록 파싱
(##헤딩 / |표| / >인용 / -·1.리스트 / 문단), `**`→`<b>`, 문단마다 첫 앵커(숫자+단위·%·금액·날짜)
1개만 색 강조(단, `**` 이미 있는 문단은 스킵 — 스펙 §9.6 "문단당 1개"), 섹션(헤딩 사이)당
형광펜 배경 최대 3개, 시드 RNG(원고 해시)로 형광펜 색·위치 변주. 전부 인라인 style
(네이버가 class·`<style>` 제거). 장르 프리셋 `palette.ts`(정보형=차분한 파랑). `renderToPlain`도
추가(클립보드 text/plain용). `renderer.test.ts` 8케이스 — 변환 정확성·밀도 상한·결정론.
`package.json`에 `test`(`node --test`, 타입 스트립), `tsconfig.app.json`에서 `*.test.ts` 제외.
App.tsx에 원고 "미리보기 / 원문" 토글 추가.

검증: `npm test` 8/8 통과. 실제 원고(코스피)로 node 직접 렌더 — 헤딩·볼드·표·색앵커·형광펜
모두 정상, `**` 문단엔 색 안 붙음, 밀도 상한 지켜짐. 빌드·린트 통과.

왜: 설계문서 §4.1 — LLM은 글만, 서식은 규칙 엔진(코드)이 결정론적으로. 일관성·디자인 교체
자유·변주 지점 명확화.

트레이드오프: 고유명사(NER) 색 강조는 생략 — 숫자·단위·날짜 정규식만. 네이버 실제 붙여넣기
호환성은 1.7(클립보드)에서 확인. 미리보기 라이브 확인은 원고 생성 비용($0.09)이라 node 직접
렌더로 대체 — 브라우저 토글은 `dangerouslySetInnerHTML` 얇은 래퍼.

## 2026-09-09 — 비용 절감: source·titles·related를 Haiku 4.5로

무엇을: 품질 게이트가 아닌 3개 함수(source·titles·related)의 MODEL을 `claude-sonnet-5` →
`claude-haiku-4-5`로 교체. `related`는 Haiku가 `web_search_20260209`(dynamic filtering)를
미지원해 basic `web_search_20250305` + `max_uses:1`로 변경 — 검색 결과 주입 토큰이 37K→13K로
줄어 비용·속도 동반 개선. 프론트 `usd()`를 모델별 단가로(`PRICE` 맵): sonnet-5 $2/$10,
haiku-4.5 $1/$5 per 1M. (기존 코드가 sonnet을 $3/$15로 잘못 계산하던 것도 $2/$10로 정정.)
`related`/`titles` 응답에 `model` 필드 활용해 세션 비용 누적도 모델별로 정확히.

검증 (실측):
- source: 10초, in 13.9K/out 0.8K → ~$0.018 (was ~$0.05). 키워드 품질 유지 — 오히려 더 검색형
  ("청년 플레이그라운드 신청방법 자격 2026" 등)
- related: 6초, in 12.8K/out 0.1K + 검색 1회 → ~$0.023 (was ~$0.13)
- titles: 3.5초 → ~$0.001 (was ~$0.002). 제목 품질 유지
- generate: Sonnet 5 유지, ~$0.044
- **풀코스 ~$0.086 (was $0.24), 약 64% 절감**

빌드·린트 통과.

왜: 사용자가 원고 1건 $0.24(≈330원)를 비싸다고 판단. related가 54% 차지. source·titles·related는
추출·검색·서식 작업이라 Sonnet 추론 불필요.

## 2026-09-09 — 키워드 선정에 유입 등급(A/B/C) 반영 (스펙 v0.3 §2)

무엇을: `source` 프롬프트를 v0.3 §2 유입 공식으로 재작성 — 돈·자격·일정·화제 걸린 실생활 주제
우선, 광의 단일어("코스피 7000") 피하고 "누가·언제·얼마" 붙인 구체 검색어로 다듬기, 헤드라인
그대로 쓰지 않기. 각 키워드에 A/B/C 등급 + 근거(`grade` 필드), A등급을 배열 앞으로 정렬,
C 원픽 금지·5개 다 C면 A 재선정. `related`엔 개인 블로그·카페·지식인·위키 도메인 코드 차단
(BLOCKED_HOSTS) + 프롬프트에 도메인 예시 추가. UI: 카드에 A/B/C 등급 배지(색상).

검증: source 호출 — 키워드가 "애플 폴더블 아이폰 공개 시간", "피자설기 뜻"처럼 검색형으로
바뀌고 등급 A 3개·B 2개로 정렬됨, why에 등급 근거. 16초·$0.05(변화 없음). related도 정상(16초).
빌드·린트 통과.

왜: v0.3 §2 "주제·키워드 선정 원칙" 신설분 중 프롬프트로 바로 되는 것 반영(사용자 요청).

트레이드오프: §2.5 키워드 3안(메인/롱테일/의문형)은 카드 구조가 1키워드→3후보로 바뀌어 별도
논의. §2.7 발행비율·C연속 추적은 이력 DB(Phase 3) 필요. §2.6.5 네이버 자동완성 확인은 수동.
연예·사건 키워드가 등급 A로 섞일 수 있음(급상승 이슈=A와 자극적 사건 제외가 경계에서 충돌) —
사용자가 안 고르면 됨, 필요시 프롬프트 추가 조정.

## 2026-09-08 — 생성 프롬프트 v0.3 반영

무엇을: `정보형-글-뼈대-프롬프트-정의.md`를 v0.3로 개정(사용자). `_shared/prompts.ts`의
`COMMON_SYSTEM`·`buildUserPrompt`에 §6 변경분 반영 — (1) 정직성 규칙을 "제공된 출처들"로
확장 + 출처별 사실 추적·수치 충돌 시 병기·원문 그대로 옮기기 금지 3항 추가, (2) FAQ를 조건부로
(출처로 답 못 하는 문항 폐기, 답 가능 문항 2개 미만이면 FAQ 블록 생략), (3) self-check에 출처
추적·수치 병기·FAQ 근거 항목 추가. §7 유형 블록은 v0.3에서 변경 없음. `buildUserPrompt`
라벨 `출처 본문:` → `출처들 (각 [주 출처]/[참고 N] 라벨로 구분):`.

검증: generate 재배포 후 curl(경찰 상피제 뜻, explain, 얕은 단일 출처) — FAQ 블록이 통째로
생략됨(억지 "출처에 없어요" 없음), 모든 사실이 "동아일보(9월 8일 보도)"로 출처 추적됨. 23초·$0.03.
lint 통과.

주의: v0.3 §2(주제·키워드 선정 원칙)·§3(소스 allowlist)는 코드 반영 별건 — `source`/`related`가
현재 스펙과 안 맞음. 별도 정리·논의 필요.

## 2026-09-08 — 키워드 카드 버튼 정리 (2개 → 1개)

무엇을: 카드에 잠깐 넣었던 "참고까지 찾아 쓰기" 버튼(pick+related) 제거, `이 키워드 쓰기`만 남김.
`pickAndFind` 삭제, `findRefs`는 인자 없는 원형으로 복원. 참고 기사 검색은 폼 안 "참고 기사 찾기"
버튼 하나로 통일(사용자 피드백 — 아래 폼에 이미 있어 카드에선 불필요).
source+related 함수 병합 불가 판단은 유지(한 Edge 호출 web_search 5회 = 리소스 한도).

빌드·린트 통과.

## 2026-09-08 — related Edge Function — 참고 기사 자동 검색

무엇을: `supabase/functions/related` — POST `{keyword}` → `web_search` 서버 툴 1회로 같은 주제
언론사 기사 URL 최대 2개(`{refs, model, usage}`). `claude-sonnet-5`, max_tokens 800, `verify_jwt=true`.
UI: 참고 URL 칸 옆 "참고 기사 찾기" 버튼 → `related` 호출 → ref1·ref2 자동 채움. 비용도 세션 합계 누적.
`source`는 refs 추가로 부풀렸던 걸 되돌려 동아 단일 피드·키워드+주 출처+의도유형만(~15초·$0.05).

검증: curl로 "엔달러 환율 하락 이유" → 16초·$0.13·한국경제/YTN 실제 기사 URL 2개 반환.

왜: 사용자가 참고 URL도 수동 입력 말고 자동으로 원함(설계문서 3[1] 각 키워드에 근거 URL).
네이버 검색 API는 신규 앱 미개방(401), 구글 뉴스 RSS는 URL 리다이렉트 해석 불가, 여러 언론사
RSS 병합은 겹침이 드물어 refs가 거의 안 나옴 → 좁은 키워드 1개로 web_search 1회가 유일하게 됨.

트레이드오프: 호출당 $0.13(web_search + 입력 토큰 ~39k)로 다른 함수보다 비쌈 → 자동 호출 아니라
버튼(필요할 때만). 반환 기사가 오늘 것이 아닌 며칠~몇 주 전 배경기사일 수 있음(RSS 한계가 아니라
web_search가 관련도 우선) — 참고 출처로는 오히려 유용. web_search를 넓은 discovery(5회 탐색)에
쓰면 Edge 한도 초과라 `source`엔 여전히 못 씀.

## 2026-09-08 — 참고 URL 다중 출처 (주 출처 + 최대 2개)

무엇을: 원고 생성 시 주 출처 URL 1개 외에 참고 URL 2개(선택)를 더 받아 3개 기사 본문으로
원고를 쓰게 함(설계문서 3[3] "사용자 추가 URL"). 백엔드 무변경 — 프론트 `run()`이 각 URL을
`ensureExtract`(url별 캐시)로 뽑아 `[주 출처] ...` / `[참고 N] ...` 라벨로 합쳐 `generate`의
`source_text` 하나로 전달. 참고 URL 추출 실패는 건너뛰고 계속(에러 메시지로 몇 개 제외됐는지 표시).
"추출된 본문" 미리보기도 합쳐진 3개를 보여줌. `titles`는 주 출처만 사용(제목엔 충분).

검증: curl로 3개 라벨 합본을 generate에 넣어 확인 — 참고1(기상청 강수일수·농진청 병해)이 원인
섹션에 "기상청에 따르면"으로 출처 명시되어 통합, 참고2(정부 600억 할인)가 전망·FAQ에 반영,
FAQ는 "신청 방법은 이번 자료에 없다"로 정직 처리. 환각 없음. 프롬프트 변경 불필요.
빌드·린트 통과.

왜: 사용자 요청 — 기사 한 편만으로는 원고가 얕을 때 참고 기사를 더 물려 품질을 올림.

트레이드오프: 참고 URL은 고정 2칸(동적 추가 버튼 X) — YAGNI. 주 출처 실패는 중단, 참고 실패는
무시. 다중 출처 안내 문구는 프롬프트에 안 넣음 — `[주 출처]`/`[참고 N]` 라벨만으로 모델이
알아서 처리(테스트로 확인), 필요해지면 그때 추가.

## 2026-09-08 — 생성 프롬프트 v0.2 반영

무엇을: `정보형-글-뼈대-프롬프트-정의.md`를 v0.2로 개정(사용자)하고 `_shared/prompts.ts`에 반영.
§4 공통 프롬프트 [반드시 지킬 것]에 4개 규칙 추가 — 종결어미 단조 반복 금지, 블록 간 수치·사실
반복 금지(결론/본문/FAQ/요약 역할 분리), 수치 3개 이상은 표로, 지역·기관 스냅샷 일반화 금지.
공통 뼈대 2·4·5번 설명 보강(결론=사실·FAQ=새 각도·요약=행동). self-check 4항목 → 10항목.
§5 cause 블록: "원인 3가지"(하드코딩) → "출처가 뒷받침하는 만큼 2~3개" + 다른 층위 사실
원인화 금지. compare: "4행" → "4행 내외".

검증: generate 재배포 후 curl(추석 채소값, cause) — 수치는 표로 묶임, 종결어미 변주됨,
원인 1개만(억지 3개 안 함), FAQ가 출처 범위·한계 각도, 요약이 행동 제안("aT에서 최신가 확인"),
전국 평균 범위 명시. v0.2 규칙이 출력에 실제로 반영됨. lint 통과. deno test는 로컬 미실행.

왜: 사용자가 스펙 문서를 개정. 스펙(.md)과 코드(prompts.ts)는 자동 연결이 없어 수동 싱크.

## 2026-09-08 — 의도 유형 자동 분류 (source에 통합)

무엇을: `source`가 키워드마다 6종 의도 유형(explain/news/cause/howto/person/compare)을 함께
반환하도록 프롬프트·파싱 확장. 분류 가이드(스펙 §3 요약)는 `_shared/prompts.ts` `INTENT_GUIDE`로
빼서 source·향후 classify가 공유. 유효하지 않은 값은 `DEFAULT_INTENT`(explain)로. `MAX_TOKENS`
1500→2200(분류 추가로 출력이 캡에 닿아서). UI: "이 키워드 쓰기" 시 `setIntent(item.intent_type)`로
드롭다운 자동 선택, 카드에 유형 배지 표시. 사용자가 드롭다운으로 언제든 수정 가능.

검증: curl — topic 없이 호출 시 5개 키워드가 cause/news/howto/explain/howto로 분류됨(육안 타당).
18초·$0.06. 빌드·타입체크·린트 통과. 브라우저 클릭 자동화는 이 세션 계속 불가 → UI 동작은 사용자 확인.

왜: 사용자가 유형도 수동 선택 없이 자동으로 잡히길 원함. 설계문서 §6 "분류 단계는 별도 가벼운
호출 또는 생성 프롬프트 상단에서". 체크리스트 1.4.

트레이드오프: 별도 `_shared/classify.ts` 안 만듦 — source가 이미 키워드+본문요약을 다루므로
거기 얹는 게 추가 왕복·비용 0. 독립 classify가 필요해지면(수동 키워드 입력 등) INTENT_GUIDE 재사용.

## 2026-09-08 — titles Edge Function — 제목 추천 (3개 택1)

무엇을: `supabase/functions/titles` — POST `{keyword, source_text, intent_type?}` →
네이버 검색 노출에 유리한 정보형 제목 3개(`{titles:[3], model, usage}`). 프롬프트 규칙:
키워드 앞배치·32자 내외·낚시 금지·숫자/연도/"총정리" 같은 정보형 신호·서로 다른 각도 3개·
출처 사실 범위 내. `claude-sonnet-5`, max_tokens 500, source_text는 앞 2000자만. `verify_jwt=true`.
UI: 제목 칸 옆 "제목 추천" 버튼 → 라디오 3개 → 선택 시 제목 칸 채움(그대로 수정 가능).
extract 결과를 `useRef`로 url별 캐시(`ensureExtract`) — 제목 추천·원고 생성이 본문을 한 번만 추출.
titles 호출 비용도 세션 합계에 누적.

검증: curl 테스트 — 코스피 예시로 4.6초·$0.002·제목 3개(개념/이유/방법 각도 분리) 정상.
빌드·타입체크·린트 통과. 브라우저 자동화(클릭 이벤트)가 이 세션 내내 불안정(form_input은 되고
left_click이 React onClick을 못 깨움, 새 탭에서도 동일) → 라이브 클릭 관통은 사용자 육안 확인으로 이관.
새 "제목 추천" 버튼이 배포 UI에 렌더되는 것은 스크린샷으로 확인.

왜: 사용자가 기사 원제목 대신 노출 지향 제목을 원함. 설계문서 파이프라인 [2] — "1개가 아니라
3~5개 후보 → 선택". 제목 생성은 짧고 싸서 3개나 1개나 비용 차이 무의미 → 3개 택1로 결정.

트레이드오프: extract 캐시는 세션 메모리(useRef)라 새로고침 시 사라짐(재추출) — MVP엔 충분.
제목 A/B·성과 추적은 Phase 3+.

## 2026-09-08 — UI에 토큰·비용 표시

무엇을: `source`(키워드 추천) 결과에도 토큰·비용 메타 표시(`UsageMeta` 컴포넌트로 model /
in·out 토큰 / ≈$ 통일). generate 메타는 숫자 `toLocaleString()`만 정리. 상단 제목 옆에
"이번 세션 ≈ $누적" — source·generate 호출마다 `usd(usage)`를 `spent`에 누적.
비용식은 claude-sonnet-5 기준($3/$15 per 1M) 그대로.

왜: 사용자가 키워드/원고 생성에 드는 토큰을 화면에서 보고 싶어함.

트레이드오프: 비용은 추정치(모델 단가 하드코딩). 캐시 토큰·web 검색요금은 계산에 미포함
(source는 현재 툴 미사용이라 무관). 빌드·타입체크 통과. 브라우저 자동화(스크린샷·클릭)가
이 세션 후반부에 불안정해져 라이브 육안 확인은 다음 차례로 미룸 — 코드 검증은 tsc+build로.

## 2026-09-08 — source Edge Function — 이슈 소싱 (키워드 추천) + UI 연결

무엇을: `supabase/functions/source` — POST `{topic?}` → 정보형 블로그 키워드 5개 + 근거 기사 URL.
동아일보 `total.xml` RSS(최신 50건)를 정규식 파싱해 제목·요약·링크 목록을 만들고,
툴 없는 `claude-sonnet-5` 단일 호출로 키워드 5개를 뽑는다. LLM이 낸 url은 피드에 실제로 있던
주소만 통과(환각 차단). 반환 `{items:[{keyword,url,why}], source_feed, considered, model, usage}`.
UI(`App.tsx`)에 "키워드 추천" 섹션 추가 — 분야(선택) 입력 + 버튼 → 5개 카드(키워드·이유·URL) →
[이 키워드 쓰기]가 키워드·URL 자동 입력. 이후 extract→generate 흐름 그대로.

검증: 브라우저 관통 — source(topic="경제", 14초, $0.05) → 카드 5개 → "코스피 7000 돌파 의미" 선택 →
extract(동아 기사 1,319자) → generate(원인·전망형, $0.027) → 원고 출력. 원고의 모든 수치에 앵커
(7045.79·15거래일·1745억 등), 환각 없음, FAQ Q3은 "매도 배경은 나와 있지 않아요"로 정직 처리.

왜: 사용자가 원한 건 "쓸 주제까지 추천" — 파이프라인 맨 앞(설계문서 3[1]). URL 직접 입력 대신
최신 뉴스에서 키워드+근거 URL을 뽑아준다.

트레이드오프: 처음엔 web_search 서버 툴로 만들었으나 Edge Function에서 60~152초 걸려
`WORKER_RESOURCE_LIMIT`로 실패 + 호출당 ~$0.26 → RSS 방식으로 전면 교체(14초·$0.05).
네이버는 뉴스 RSS·실검 폐지, 검색 API는 쿼리가 필수라 "뭐가 화제인지" discovery 불가 → 제외.
소스는 동아일보 단일 피드(개별 기사 URL 깔끔, 피드에 AI 사용제한 문구 없음). 연합뉴스 RSS는
"AI 학습 및 활용 금지" 문구가 있어 미채택. RSS 파싱은 정규식(파서 무의존) — `ponytail:` 주석.
의도 분류(1.4)는 여전히 수동 드롭다운.

## 2026-09-08 — 관통 테스트 화면 (extract → generate)

무엇을: 브라우저에서 함수 2개를 관통 확인하는 최소 UI. `_shared/cors.ts`(오리진 `*`, OPTIONS
프리플라이트 헬퍼)를 `extract`·`generate`에 적용 후 재배포. 프론트는 `src/App.tsx`/`App.css`
전면 교체(vite 데모 제거), `src/index.css`는 데모 레이아웃(1126px 보더 컬럼 등) 걷어내고 최소 리셋만.
입력 URL·키워드·제목·의도유형(6종 드롭다운) → `fetch`로 extract → 그 text로 generate →
추출 본문(접이식) + 원고 + 토큰·비용($) 표시. `.env`(gitignore) + `.env.example` 커밋.
`@supabase/supabase-js` 미도입 — 함수 2개 raw fetch면 충분.

검증: `npm run dev` + Chrome 자동화로 `ko.wikipedia.org/wiki/기준금리` 관통 — extract 1,851자,
generate 설명형 원고(in 2605 / out 2227 토큰, ≈ $0.041). 공통 뼈대 순서·설명형 골격·FAQ·출처 앵커
모두 충족, 헤지 표현·환각 없음. 관찰: 원고 최상단에 `# 제목` H1이 붙음(스펙은 `##`만) —
프롬프트에 "제목 줄 출력 금지" 한 줄 추가 또는 규칙 엔진(1.6)에서 첫 줄 H1 스킵으로 처리 예정.

왜: 결제 붙인 김에 CLI curl 대신 화면에서 반복 테스트하려고. 소싱(1.5)·규칙 엔진 서식(1.6)·
클립보드(1.7) 전에 생성 품질을 눈으로 빠르게 돌려보기 위한 얇은 슬라이스.

트레이드오프: 체크리스트 1.8을 앞당겨 일부만 구현(소싱·미리보기 서식·복사 제외). 의도 분류는
자동(1.4) 대신 수동 드롭다운. CORS 오리진은 와일드카드 — 개인용이라 허용, Vercel 도메인 확정 시 제한.
`src/assets/`(hero.png·react.svg·vite.svg)는 이제 미참조 — 스캐폴드 잔재라 언급만, 삭제는 보류.

## 2026-09-07 — generate Edge Function — 원고 생성 (품질 게이트)

무엇을: `supabase/functions/generate` + `_shared/prompts.ts`. POST `{keyword,title,intent_type?,source_text}`.
`prompts.ts`가 정보형-글-뼈대 스펙 §4(공통 시스템 프롬프트)·§5(의도 유형 6종 블록)을 조립 —
공통부는 system, `[입력]`은 user 메시지. 의도 유형 슬러그 6종(explain/news/cause/howto/person/compare),
기본값 explain. `@anthropic-ai/sdk`(Deno npm:)로 `claude-sonnet-5` 호출, max_tokens 8000.
응답 `{article,intent_type,intent_label,model,usage,stop_reason}`. Anthropic APIError는 502로 래핑.
`prompts.test.ts` self-check 5개(유형 수, 슬러그 검증, 조립 결과, 기본값). `config.toml` `verify_jwt=true`.
`ANTHROPIC_API_KEY`는 `supabase secrets set`으로 주입(코드에 미포함).
검증: 필수 필드 누락 → 400(비용 없음), 실호출 → Anthropic 400 "credit balance too low"를 502로 정상 전달
— 배선은 완결, 결제수단 등록 후 생성물 육안 합격만 남음.

왜: 설계문서 3[3]·정보형 스펙 §7 — "골격 강제 > 서식", 껍데기 방지 3종(RAG·헤지 금지·self-check)을
프롬프트에 하드코딩. 원고 품질의 8할이 이 단계에서 결정되므로 Phase 1의 품질 게이트.

트레이드오프: 모델은 사용자 선택으로 `claude-sonnet-5`(개인 프로젝트 비용). Opus 5로 올리려면
`generate/index.ts`의 MODEL 상수 한 줄. 스트리밍 미사용 — 원고 출력이 짧아(~2K토큰) 논스트리밍으로 충분,
필요해지면 그때 전환. 프롬프트 캐싱 미적용(YAGNI, 프리픽스 안정화·1024토큰 조건은 나중에).
로컬 deno 부재로 `prompts.test.ts`는 이번 세션에서 미실행 — `deno test`로 돌리는 체크만 남겨둠.

## 2026-09-07 — extract Edge Function — URL 본문 추출

무엇을: `supabase/functions/extract` — POST `{url}` 받아 서버가 fetch 후 기사 본문만 평문으로 반환.
`npm:@extractus/article-extractor` 하나로 fetch+Readability+sanitize 처리, 추출 HTML은 정규식으로 태그 제거.
브라우저 UA 헤더, fetch 12초 타임아웃(AbortController). 응답 `{url,title,text,length,byline,published}`,
실패 시 400(invalid url)/405(GET)/422(extraction failed)/504(timeout).
`config.toml`에서 `[functions.extract] verify_jwt=true`로 변경(스캐폴드 기본은 false).
배포 후 en/ko 위키백과로 검증 — 한국어 본문 정상 추출, 무인증 401, anon 키 200 확인.

왜: 설계문서 3[3] — "URL은 주소만 넣으면 LLM이 못 읽는다. 본문 텍스트를 서버에서 추출해
프롬프트에 붙여야 한다(RAG)." 브라우저는 CORS로 남의 사이트 fetch 불가 → 서버 필수.

트레이드오프: `@mozilla/readability`+`linkedom`(의존성 2개, fetch 직접 배선) 대신 article-extractor
하나 선택 — 더 짧고 Deno 네이티브. 대신 출력이 HTML이라 정규식으로 평문화(표/코드 구조 손실 감수).
본문 크기 상한 없음, EUC-KR 등 레거시 인코딩 미대응 — 개인용 + 2026년엔 드묾, `ponytail:` 주석으로 표시.
`extract`만 `verify_jwt=true`(임의 URL fetch 릴레이 악용 방지), `health`는 false 유지(순수 liveness).

## 2026-09-07 — health Edge Function 추가 + Supabase 프로젝트 연결

무엇을: `npm i -D supabase`로 CLI 추가, `supabase init`로 `supabase/` 뼈대 생성.
`supabase/functions/health/index.ts` — `Deno.serve`로 `{status:"ok",ts}` 반환하는 최소 함수(import 0개).
Supabase 프로젝트 `Blogsmith`(ref `glrgrifahpayfdpiiemc`, 서울 `ap-northeast-2`)에 link 후
`functions deploy health --no-verify-jwt`. `curl .../functions/v1/health` → `200 OK` + `x-sb-edge-region: ap-northeast-2` 확인.
`docs/architecture.md` 4번 표 갱신(health "배포됨"), `checklist.md` 1.1 체크.

왜: Phase 1의 관통 프로토타입은 서버(Edge Function)를 포함한다. 첫 함수를 배포까지 관통해
배포 파이프라인(link → deploy → 공개 URL 호출)이 동작함을 가장 먼저 검증.

트레이드오프: 처음 만든 프로젝트가 뭄바이(`ap-south-1`) region으로 잡혀 서울로 재생성
(Supabase는 생성 후 region 변경 불가). 스캐폴드가 딸려준 `deno.json`을 지웠다가 deploy가
파일을 요구해 `{"imports":{}}`로 복원 — 최신 CLI는 함수별 `deno.json`을 필수로 봄.
로컬 `supabase start`(Docker)는 쓰지 않음 — deploy는 Docker 없이 됨(WARNING만 뜨고 무시 가능).

## 2026-09-07 — 프로젝트 초기 구조 + 문서 뼈대

무엇을: 프로젝트명을 **Blogsmith**로 확정(폴더·저장소·`package.json` name 통일).
Vite + React 19 + TypeScript 스캐폴드 생성, `README.md`를 프로젝트 stub으로 교체,
`.gitignore`에 환경변수·Supabase 항목 추가, `CLAUDE.md` 템플릿 섹션 채움(개요·스택·커맨드·구조·컨벤션),
깨진 `.claude/skills` 참조 제거, 커밋 규칙(브랜치·개발일지·architecture.md 동반 갱신) 명문화,
`DEVLOG.md` / `docs/architecture.md` / `checklist.md` / `context-notes.md` 생성.

왜: 코드 착수 전 Phase 0 — 저장소와 문서 뼈대를 먼저 세워, 다음 세션이 결정을 재추론하지 않고
이어받게 하기 위함. 설계문서 7장 로드맵의 1단계 준비 작업.

트레이드오프: 린터는 스캐폴드 기본값인 oxlint를 그대로 사용(eslint 대신). 테스트 러너는
아직 도입하지 않음 — Phase 1에서 규칙 엔진 self-check가 처음 필요해질 때 결정.
