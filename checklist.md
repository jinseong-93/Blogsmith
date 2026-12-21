# 체크리스트

> 진행하면서 체크. 상세 계획은 설계문서 7장 로드맵 참조.

## Phase 0 — 저장소 + 문서 뼈대

- [x] Vite + React + TS 스캐폴드
- [x] `.gitignore` 보강 (환경변수·Supabase)
- [x] `README.md` 프로젝트 stub
- [x] `CLAUDE.md` 템플릿 섹션 채우기 + 깨진 참조 제거 + 커밋 규칙 명문화
- [x] `DEVLOG.md` 생성 + 첫 항목
- [x] `docs/architecture.md` 스켈레톤
- [x] `checklist.md` / `context-notes.md` 생성
- [x] `git init` → GitHub 저장소 `jinseong-93/Blogsmith` (private) → 최초 push (main, 부트스트랩)
- [ ] 로컬 폴더 `KJS/blog` → `KJS/Blogsmith` 이름 변경 (현재 세션이 폴더를 점유 중 → 세션 종료 후 수동)

## Phase 1 — 관통 프로토타입 (정보형 1장르, 소싱 포함, DB 없음)

- [x] 1.1 Supabase 프로젝트 + `health` Edge Function 배포 확인
- [x] 1.2 `extract` — URL 본문 추출 (Readability)
- [x] 1.3 `generate` — 공통 프롬프트 + 의도 유형 6종 블록 + Anthropic 호출 ← 품질 게이트
      (배포·배선 완료. Anthropic 결제수단 등록 후 생성물 품질 육안 합격 필요)
- [x] 1.4 의도 분류 — `source`가 키워드마다 6종 유형 함께 반환 → UI에서 자동 선택 (드롭다운으로 수정 가능)
      별도 `_shared/classify.ts` 안 만듦: source 호출에 얹어 추가 지연·비용 없음. 분류 가이드는 `_shared/prompts.ts` `INTENT_GUIDE`.
- [x] 1.5 `source` — 이슈 소싱 (키워드 5개 + 근거 URL + 유입 등급 A/B/C). 검색량 최적화 제외
      RSS(동아 total.xml) + Sonnet 단일 호출. 스펙 v0.3 §2 유입 공식·등급·롱테일 반영. A등급 먼저 정렬.
      본문은 키워드 선택 후 extract가 담당. (키워드 3안·발행비율은 별건 — DB/UX 결정 필요)
- [x] 1.5b `titles` — 제목 추천 (네이버 노출용 정보형 제목 3개 → UI 라디오 택1, 수정 가능)
      키워드+출처본문 앞 2000자 → Sonnet. extract 결과는 url별 캐시로 재사용.
- [x] 1.6 규칙 엔진 (`src/renderer`) + 강조 밀도 상한 self-check
      `renderToHtml(article)` — ##→h3, **→b, 표/인용/리스트, 문단당 색 앵커 1개, 섹션당 형광펜 ≤3,
      시드 RNG 변주, 전부 인라인 style. `renderer.test.ts` 8케이스(`npm test`). App에 미리보기/원문 토글.
- [x] 1.6b 규칙 엔진을 서식 매핑 스펙 v0.2(`네이버-서식-매핑-규칙엔진-스펙-v0.2.md`)에 맞춤
  - [x] 색 앵커·형광펜·시드 RNG 제거 (§6 — 강조는 볼드만)
  - [x] 소제목 앞 `<hr>` (글 맨 앞 제외)
  - [x] 🔍 결론부터 섹션 본문 → blockquote (제목은 박스 밖, §3.2)
  - [x] blockquote 전체 2곳까지, 연속 금지 → 초과·연속분은 일반 문단 (§3.1)
  - [x] `**` 섹션당 3개 초과분 볼드 해제 (§5)
  - [x] `(참고1)`·`[출처1: …]` 류 태그 제거 — html·plain 양쪽 (§5)
  - [x] 테스트 교체·추가, `npm test`·build·lint 통과
  - [x] DEVLOG·architecture.md·CLAUDE.md 문서 목록 갱신
- [x] 1.6c 본문 매체명 노출·"Note:" 메모 줄 해결 (20대 취업 원고 실측 사고)
  - [x] 콘텐츠 스펙 v0.6 — 본문 출처 주체는 기관·인물만, 매체명은 하단 한 줄 전용, 3.2↔3.6 우선순위, 원고 외 메모 금지
  - [x] `extract`가 `og:site_name`으로 매체명(`site`) 반환 (없으면 도메인)
  - [x] 입력 태그 `[주 출처]/[참고 N] URL` → `[출처n: 매체명 날짜]` (출처1 = 주 출처)
  - [x] `prompts.ts` 공통 프롬프트를 v0.6에 맞춤
  - [x] 안전망 — 렌더러에서 `Note:` 줄 제거, 본문 매체명 잔존 시 UI 경고
  - [x] `npm test`·build·lint 통과, DEVLOG·architecture.md 갱신
  - [x] `extract`·`generate` 재배포 (사용자 `supabase login` 필요)
- [x] 1.6d 가독성 강화 + 태그 출력 (사용자 요청, 2026-09-15)
  - [x] 프롬프트 스펙 v0.8 — 한 문단 한 문장(긴 기관명·인명 문장은 단독 문단), 섹션당 볼드
        최소 1개(품질 원칙 #6을 처음 실제 프롬프트 지시로 반영), 소제목 4~5개 상한
  - [x] `[태그 출력]` 신설 — 핵심 검색어 4~5 + 롱테일 4~5, 본문에 있는 고유명사만, 변형 남발 금지,
        "출처: ○○ 외" 다음 줄·카드 JSON보다 앞
  - [x] `prompts.ts` COMMON_SYSTEM·self-check 동기화, `prompts.test.ts` 2케이스 추가(총 39개)
  - [x] `npm test`·build·lint 통과. `generate` 재배포 완료(2026-09-15)
- [x] 1.7 클립보드 복사 (`src/clipboard.ts`) — 네이버 붙여넣기 확인
      "서식째 복사" 버튼(`navigator.clipboard.write`, text/html+text/plain) + 미리보기 copy 이벤트 가로채기.
      네이버 실제 붙여넣기 육안 확인은 사용자 몫(원고 생성 비용).
- [~] 1.8 React UI 최소 (소싱→키워드→제목→생성→미리보기→복사)
      완료: 키워드 추천 → [이 키워드 쓰기] → (참고 기사 찾기) → 제목 추천(택1) → generate → 원고 + 토큰·비용.
      주 출처 URL + 참고 URL 2개 → 3개 본문 합쳐 생성(설계문서 3[3] 사용자 추가 URL).
      참고 URL은 `related`(web_search)로 자동 채우거나 직접 붙여넣기. 미리보기 서식·복사는 1.6~1.7 후.
- [x] 1.9 API 키 은닉 확인 (2026-09-16) — `grep -rn ANTHROPIC_API_KEY src/` 결과 없음. 프론트는
      `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`만 알고, Anthropic 키·서비스 롤 키는 Supabase
      Edge Function 환경에만 존재
- [x] E2E 관통 1회 + 생성물 품질 육안 합격 — Vercel 배포본에서 실제 로그인→소싱→생성→카드→저장→
      재열람까지 실사용으로 확인됨(2026-09-16, "서울버스노조 16일 파업" 원고)
- [x] README 설계 의도·트레이드오프 정리 (2026-09-16) — 포트폴리오 프레이밍(LLM 오케스트레이션·결정론적
      렌더 엔진·클립보드 리버스엔지니어링·프롬프트 버저닝) 반영해 전면 재작성
- [x] 카카오 로그인 버튼 공식 에셋 (2026-09-16) — 상단바·히어로·클로징 3곳을 공식 브랜드 컬러
      (#FEE500/#191919) + 말풍선 SVG 아이콘(`.btn-kakao`)으로 교체. 로그인 상태(같은 버튼이
      "원고 작성하러 가기"로 재사용될 때)는 gold 스타일 유지
- [ ] 저장소 public 전환 — 사용자가 필요할 때 직접 전환 예정

## Phase 2 — Vercel 배포

- [x] Vercel ↔ GitHub 연결 — `https://blogsmith-amber.vercel.app`, `main` push마다 자동 배포(2026-09-16)
- [x] 환경변수 프론트/서버 분리 — Vercel엔 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`만,
      Anthropic 키·서비스 롤 키는 Supabase 쪽에만
- [x] CORS·허용 도메인 (2026-09-16) — `corsHeaders(req)`가 운영 도메인 + `localhost:*`만 허용(Origin
      반사 방식), `json` 헬퍼를 각 함수 핸들러 안으로 이동. 5개 함수 재배포 완료. `npm test` 51/51·
      build·lint 통과. 실제 브라우저 호출 확인은 미실시(코드 경로로만 확인) — 다음 사용 때 정상
      동작하는지(CORS 에러 안 뜨는지) 확인 필요
- [x] 다른 기기에서 E2E 동작 확인 — Vercel 배포본에서 실제 로그인→생성→저장 확인 완료(2026-09-16)

## Phase 3 — DB (Phase 1 마무리·Phase 2보다 앞당김, 2026-09-14 사용자 결정)

- [x] 3.1 스키마 — `profiles`(닉네임) + `articles`(원고·키워드·제목·의도 유형·출처 URL·모델·토큰·비용), RLS 본인만
      (`publish_history`·`keywords`·`source_urls` 별도 테이블은 보류 — context-notes)
- [x] 3.2 마이그레이션 원격 적용 (`supabase db push --linked` — CLI 로그인만으로 비밀번호 불필요, RLS curl 확인)
- [x] 3.3 카카오 로그인 — 사용자 설정: Kakao Developers 앱·REST 키·Client Secret·Redirect URI·동의항목 /
      Supabase Kakao provider·"이메일 없는 사용자 허용"·Site URL·Redirect URLs
      KOE205(이메일 scope 강제) → 카카오 비즈 앱 전환 + 이메일·프로필 사진 "선택 동의"로 해결. 로그인·profiles 트리거 확인(2026-09-14)
- [x] 3.4 프론트 로그인 게이트 — `@supabase/supabase-js`, 비로그인 시 로그인 화면만, 헤더에 닉네임·마이페이지·로그아웃
- [x] 3.5 원고 자동 저장 — 생성 성공 직후 `articles` insert, 저장 성공/실패 표시
- [x] 3.6 마이페이지 — 닉네임 수정 + 내 원고 목록(키워드·제목·날짜) + 보기(미리보기·원문·서식째 복사)
- [ ] 3.7 `npm test`·build·lint, 카카오 로그인→생성→저장→마이페이지 재열람 E2E 1회
- [x] 3.8 architecture.md 5장 + 설계문서 6장 동기화, DEVLOG
- [ ] 원고 삭제 (요청 없음 — 필요해지면)
- [ ] 키워드 중복 방지
- [x] Edge Function 로그인 사용자만 호출 — `_shared/auth.ts` JWKS 검증, 5개 함수 재배포, 비로그인 401 확인 (2026-09-14)

## 이미지 카드 (계획: `docs/card-image-plan.md`, 스펙: `카드-이미지-자동화-스펙.md`)

- [x] 착수 전 열린 질문 확인 (2026-09-15 사용자 결정)
      1) 디자인 원본 없음 → 스펙 §3 기준 + 담당(Claude) 추천대로 새로 디자인
      2) 썸네일 자리는 원고마다 안 바꾸고 고정 — 원고 맨 첫 줄(공감 질문 도입보다 앞)
      3) `thumb.category`는 자유 문구 아니고 의도 유형 6종에서 코드가 고정 파생(표는 prompts.ts CARD_CATEGORY)
      4) 카드 색은 남색·노랑 대신 렌더러 파랑(`#1a73c2`)으로 통일, 전구 마크만 노랑 유지
- [x] I.1 생성 스펙 v0.7 + `prompts.ts` — 자리표시자 `[이미지: 썸네일/데이터카드]` + 원고 뒤 카드 JSON fenced block
      `CARD_CATEGORY` 의도→문구 고정 매핑, `buildSystemPrompt`가 카드 가이드 자동 첨부. self-check 2항목 추가.
- [x] I.2 generate — 원고/JSON 분리 순수 함수(`_shared/cards.ts` `splitCards`, 테스트 6케이스),
      data null/파싱실패면 데이터카드 자리 제거(썸네일 줄은 유지), 응답에 `cards` 필드, 재배포
- [x] I.3 렌더러 — `[이미지: 썸네일/데이터카드]` 단독 줄 → 파랑+연파랑 안내 박스(`renderer/index.ts`, `palette.ts`),
      다른 텍스트와 섞이면 일반 문단, `renderToPlain`은 마커 그대로 유지. 테스트 3케이스 추가(총 34개), build·lint 통과
      서식 스펙 v0.2→v0.3(파일명 리네임) 5장 매핑표 반영
- [x] I.4 DB `articles.cards jsonb` 마이그레이션(적용 완료) + `db.ts` 타입(`Cards` 계열 미러링)·
      `saveArticle`/`GenerateResult`에 `cards` 배선, `ArticleView`에 임시 요약 표시(실제 카드 UI는 I.5)
- [x] I.5 카드 컴포넌트 2종(760px, 파랑#1a73c2+노랑 전구만) + html2canvas PNG 저장·이미지 복사
      `src/components/cards/`(ThumbnailCard·DataCard·CardExport·pngExport), 큰 폰트로 모바일 가독성 고려.
      `ArticleView`의 임시 텍스트 요약을 실제 카드로 교체. 브라우저 육안 확인은 미실시(I.7 몫)
- [x] I.6 카드 숫자 본문 대조 경고 — `lint.ts` `findMissingCardNumbers`(숫자 토큰 느슨 비교),
      생성 결과 화면에 경고 문구. 테스트 4케이스 추가(총 37개)
- [x] I.8 머지 후 점검에서 찾은 문제 수정 (2026-09-15)
  - [x] ① 카드 JSON 블록이 아예 없을 때도 `[이미지: 데이터카드]` 줄 제거 (`splitCards`) + generate 재배포
  - [x] ② 태그 줄(`#…`)을 매체명 검사에서 제외 (`findMediaInBody`)
  - [x] ③ 결론부터 섹션 중간의 이미지 자리표시자를 인용 박스 뒤로 이동 (`wrapConclusion`) — 인용 박스 쪼개짐 방지
  - (보류) 자리표시자 박스 인라인 span 점선 테두리 — 네이버 실측표상 사라지는 서식이나 사용자 확인상 쓰는 데 문제없음
- [ ] I.7 E2E — 원고 1편, 카드 렌더·PNG·네이버 붙여넣기 (로그인 필요 — 사용자 브라우저에서)

## 웹사이트 디자인 적용 (Classical — `design_handoff_blogsmith_web/` 참고, 2026-09-16 착수)

> 디자인 소스: `design_handoff_blogsmith_web/README.md`(색·타이포·화면별 스펙) + `Blogsmith 웹 디자인.dc.html` + `screenshots/`.
> 원칙: `src/renderer/`·`src/components/cards/`의 실제 출력 스타일(파랑 #1a73c2 등)은 손대지 않는다 — 네이버에 붙이는 결과물이라 앱 크롬과 다른 세계.
> 단계마다 브랜치 하나. A→B→C 순서 권장(토큰 없이 다음 단계 가면 색값 또 하드코딩하게 됨). D·E·F·G는 순서 무관.

- [x] A. 디자인 토큰 — Google Fonts 4종 로드(`index.html`) + 타이틀 "Blogsmith"로 수정,
      `src/index.css`에 색·타이포·모양 CSS 변수(다크모드 어댑티브 제거 — 고정 라이트 디자인),
      `.plate` 유틸(8px 지면톤 매트+1px outline)로 렌더러 미리보기·카드 감쌈(컴포넌트 내부는 안 건드림,
      카드는 PNG 캡처 대상 밖에서만 감싸 캡처엔 안 들어감), h1/h2·`.meta`에 폰트 토큰 적용.
      `npm test` 42/42·build·lint 통과, 브라우저로 폰트·배경 로드 확인
- [x] B-1. 로그인 후 "메인"(랜딩) 복귀 (사용자 요청, 2026-09-16) — 상단바 브랜드를 클릭 가능한 버튼으로,
      누르면 `page:'landing'`. `Landing`에 `onEnter` prop 추가 — 있으면 CTA가 `signIn` 대신 `onEnter`로,
      다크 상단바는 생략(App 상단바랑 중복이라). 로그인 상태 CTA 문구도 "원고 작성하러 가기"로 교체.
      실제 로그인해서 브랜드 클릭·중복 상단바 없음·CTA 동작 확인.
- [x] B. 앱 셸 — 로그인 후 상단바를 다크로 재스킨. 랜딩 페이지 신규(`Landing.tsx`, 4a) —
      비로그인 화면은 랜딩 하나뿐(2026-09-16 결정, 디자인 문서 state 모델과 일치), CTA가 곧
      `signIn()` 호출 → `Login.tsx`는 은퇴(삭제, 1c 디자인은 참고만). 3단 섹션(공정 4열,
      "붙여넣기 전에 걸러주는 것" + 실제 renderer로 렌더링한 서식 샘플, 닫는 CTA) 구현.
      카카오 버튼은 아직 텍스트뿐(공식 에셋 교체는 별건). `npm test` 42/42·build·lint 통과,
      브라우저로 레이아웃·색·폰트 확인(디자인 스크린샷과 근접 일치)
- [x] C. 작성 화면 마법사 — 4단계 공정 바(3a/4b) + 좌측 "원고 지시서"(완료 필드는 한 줄 요약+바꾸기,
      미완료는 기존 입력창 그대로) + 우측 단계별 판(01 키워드 추천/02 출처 힌트/03 제목 후보 카드/
      04 원고+카드). `step = viewStep ?? derivedStep`(파생값: keyword/url/title/result 채워졌는가) —
      공정 바·바꾸기 클릭이 `viewStep`을 덮어씀, pick()·run()·제목 확정 시 null로 리셋해 자동 진행.
      "새 원고"(`resetAll`) 신규 추가. 기존 핸들러(recommend/pick/findRefs/suggestTitles/run) 로직은
      안 건드림 — 레이아웃·상태 파생만 추가. 내 것 때문에 죽은 CSS(`.tag`·`.spent`·`.sourcing`·
      `.title-opts`·`.source`·`.src-title`) 제거. `npm test` 42/42·build·lint 통과.
  - [x] **실기기 버그 수정(2026-09-16, 사용자 로그인 후 발견)** — `step`을 매 렌더 `done`에서 다시
        계산했더니 타이핑 한 글자에 값이 채워지자마자 그 입력창이 접혀버림(포커스 튕김, 이어지는
        키 입력 유실). `viewStep`을 파생값이 아니라 유일한 소스로 바꾸고(기본값 1), 각 입력에
        `onFocus={() => setViewStep(n)}` 추가해 "지금 편집 중인 단계"가 포커스를 따라가게 함.
        브라우저 재확인(실제 로그인) — 키워드·URL 연속 입력, 공정 바 클릭 이동, 완료 필드 접힘
        (URL+"주" 배지 정상 표시) 전부 정상 동작 확인.
- [x] D. 생성 진행 로그 + 실패 재설계 (3b) — `run(opts?: {skipRefs})`이 `log`(단계별 상태·소요시간·상세)를
      갱신하며 진행. 5단계(주 출처 추출/참고 추출/생성/서식·검사/저장), `performance.now()` 기반 소요시간,
      진행 바. 실패 시 `error` + `excludedRefs`로 "다시 생성"(`run()`)/"참고 URL 없이 생성"(`run({skipRefs:true})`)
      분리 버튼. 지시서 입력값은 그대로 보존(`resetAll` 호출 안 함). `busy` 상태는 그대로 유지(버튼 텍스트용).
      `npm test` 42/42(변동 없음)·build·lint 통과. C단계 실기기 버그 수정 때 마법사 자체는 로그인해서
      확인했지만, **진행 로그·실패 재시도는 실제 원고 생성(API 비용 발생)을 안 돌려봐서 미확인**
- [x] E. 마이페이지 리디자인 — 요약 4칸(저장 원고 수·이번 달·누적 비용·마지막 저장, `list`에서
      `useMemo` 계산) + 좌측 "계정"(닉네임·카카오 연결 표시·의도 유형별 집계·"새 원고 작성 →") +
      우측 "내 원고"(필터 칩 전체/카드 있는 것/이번 달 + 검색, `article-table`). `ArticleSummary`에
      `cost_usd`·`cards` 추가(요약·카드 수 열에 필요). 내 것 때문에 죽은 CSS(`.form`·`.cards .date`·
      `.wrap`) 제거. `npm test` 42/42·build·lint 통과. **실제 로그인 + 실제 저장된 원고로 확인** —
      요약 수치·필터·원고 보기·카드 렌더(ThumbnailCard/DataCard)까지 전부 정상 동작.
- [x] F. 저장 원고 열람 독립 화면 (2b) — `ArticlePage.tsx` 신규, `page:'article'`로 승격(마이페이지
      인라인 `open` 상태·`.mypage-open` 제거). 브레드크럼(← 내 원고 + 키워드·의도 태그 + "N편 중
      K번째" + ←/→, `list`에서 인덱스 계산) + 그리드 340px/1fr. 좌측: 제목·출처(주 표시)·생성 기록
      표·"서식째 복사"(clipboard.ts 직접 호출)·"카드 PNG"(카드 탭으로 이동)·"이 설정으로 새로"
      (`Seed` 만들어 `page:'write'`, Writer가 `seed` prop으로 소비 후 `onSeeded`로 리셋).
      우측: 탭(서식 미리보기/원문/카드, `renderToHtml`/`renderToPlain` 직접 호출 — `ArticleView`는
      안 건드림, Writer가 계속 씀). 카드는 `CardExport`에 `scale` prop 추가해 50% 축소 —
      `transform`(레이아웃 크기 안 바꿈, PNG 캡처 안전) + `useLayoutEffect`로 실측한 높이의 프레임
      으로 잘림 방지(zoom은 캡처 해상도를 깨뜨려서 안 씀). `list`·`listErr`를 App으로 올려 마이페이지·
      저장 원고 열람이 공유. `npm test` 42/42·build·lint 통과(react-hooks set-state-in-effect 경고는
      `key={openId}` 리마운트로 해결 — 이펙트에서 직접 리셋 안 함). **실제 로그인 + 실제 원고로
      확인** — 브레드크럼·탭 전환(카드 탭 두 카드 50% 축소 안 잘리고 표시)·"이 설정으로 새로"(4단계
      전부 프리필돼 04에서 바로 생성 가능한 상태) 정상 동작.
- [x] G. 원고 삭제 (신규 기능, 2026-09-16 사용자 결정 — 이번에 같이 함)
      - [x] 마이그레이션 — `articles` RLS에 `delete` 정책(본인 행만) + `grant delete` 추가, 원격 적용 완료
      - [x] `db.ts`에 `deleteArticle(id)` 추가
      - [x] 마이페이지 테이블 — 평소 숨김(`visibility:hidden`), 행 hover 시에만 "삭제" 텍스트 링크 노출(4c)
      - [x] 확인 모달(그대로 두기/삭제, `DeleteModal`) + 삭제 후 좌측 금색 바 알림 줄
      - [x] `list`는 App이 들고 있어 삭제 성공 시 재조회 없이 `filter`로만 갱신(`onDeleted`)
      - [x] `npm test` 42/42·build·lint 통과. **실제 삭제 클릭은 미실시** — 유일한 실제 저장 원고를
            지우게 되므로 코드 리뷰까지만, 실제 클릭 확인은 사용자 몫
- [x] H. 전역 폰트 크기 수정 (사용자 피드백, 2026-09-16 — "전체적으로 글씨가 작다") —
      `src/index.css` `:root`의 base font가 재설계 전 "관통 테스트" 시절 값(14px)에서 안 바뀌고
      남아있던 게 원인. `App.css`의 `rem` 단위 규칙(input·select·button 등 130곳 이상 — Classical
      디자인 신규 클래스는 대부분 `px` 고정값이라 영향 적음)이 전부 14/16 = 87.5%로 축소돼 있었음.
      16px로 복구 — 개별 규칙 전부 손대지 않고 근본 원인 한 곳만 고침. `npm test`·build·lint 통과,
      브라우저로 랜딩 확대 확인. 로그인 화면(작성 폼 입력창·버튼)은 카카오 OAuth라 직접 재현은
      못 하고 코드 경로(동일한 전역 규칙 상속)로만 확인 — 실기기 확인은 사용자 몫.
- [x] I. 작성 화면 공정 바 확대 + "원고 지시서" 제목 축소 (사용자 피드백, 2026-09-16) —
      `.process-cell` 13.5px → 17px, `.writer-brief h2`(원고 지시서) 30px → 22px. 시각적 위계
      균형 조정. `npm test`·build·lint 통과. 로그인 필요 화면이라 실기기 확인은 사용자 몫.

## 생성 후 보완 기능 (사용자 요청, 2026-09-16 — Vercel 배포 후 실사용 피드백)

- [x] 의도 유형 표시 복원 — C단계 마법사 재구성 때 04(원고·카드) 결과 메타 줄에서 빠졌음(01 요약 줄에는
      남아있지만 결과 볼 때 바로 안 보임). `result.intent_label`을 04 meta에 다시 노출. build 통과.
- [x] 제목 복사 버튼 — `clipboard.ts`에 `copyText` 추가, "서식째 복사" 옆에 "제목 복사"(제목만
      클립보드로). `ArticleView`(작성 화면 결과, `title` prop 추가)와 `ArticlePage`(저장 원고 열람)
      양쪽에. `npm test` 42/42·build·lint 통과.
- [x] 카테고리 추천 (신규 기능) — 프롬프트 스펙 v0.9. `prompts.ts`에 `BLOG_CATEGORIES`(4종) 상수 +
      `[카테고리 추천]` 블록(태그 줄 다음, 카드 JSON 앞 — "[카테고리] 지원금·혜택" 또는 "[카테고리]
      새로 추천: {제안명}") 신설, `generate` 응답에 얹음(추가 API 호출 없음, 카드·태그와 같은 패턴).
      `_shared/category.ts` `extractCategory()`(순수 함수, 테스트 3케이스) — 원고에서 카테고리 줄만
      떼어냄(원고 밖 내부 메모, 클립보드 복사엔 안 남음). `articles.category` 컬럼 추가(마이그레이션
      원격 적용 완료) + `generate` 재배포 완료. 프론트 — 작성 화면 04 결과 메타에 "카테고리: OOO"
      표시(새 카테고리 제안이면 강조색), 저장 원고 열람 생성 기록 표에도 표시. `npm test` 46/46·
      build·lint 통과. **실기기 확인 미실시** — 실제 생성 1회(API 비용 발생)가 필요해 사용자 몫.
- [x] 접근 제어 (신규 기능, Vercel 공개 배포 후 사용자 요청) — `profiles`에 `can_write`(기본 false,
      배포 전 기존 계정은 그랜드파더링으로 전부 true) + `search_count`/`search_date`(하루 5회 제한용)
      컬럼 추가. `_shared/access.ts` — `requireWriter(userId)`(extract/titles/related/generate 게이트,
      403) / `checkSearchLimit(userId)`(source 게이트, `can_write`면 무제한·아니면 KST 기준 하루 5회,
      429). `SUPABASE_SERVICE_ROLE_KEY`로 profiles 직접 읽고 쓰기(클라이언트는 컬럼 grant 없어서
      못 건드림). `requireUser`가 이제 `{userId}` 반환(기존 `Response|null`에서 변경, 5개 함수 호출부
      전부 수정). 순수 함수(`kstDateString`·`todaysCount`) 테스트 5케이스. 마이그레이션 원격 적용 +
      5개 함수(extract·generate·related·source·titles) 재배포 완료. `npm test` 51/51·build·lint 통과.
      프론트 코드 변경 없음 — 기존 에러 처리(`callFn`이 `data.error`를 그대로 throw)가 403/429
      메시지를 그대로 보여줌. **실제 로그인으로 확인 완료(2026-09-16)** — 그랜드파더링된 본인
      계정이 정상 통과(서비스 롤 키 자동 주입 가정 맞음 확인). 하루 검색 한도는 착수 직후
      3 → 5로 변경(사용자 요청) — `source` 재배포 완료.
      새 계정 승인은 Supabase 대시보드 Table Editor → `profiles.can_write`을 `true`로 수동 변경.

## Phase 4 — 소싱 고도화

- [x] NAVER API HUB 연동 — 검색량·경쟁도 데이터로 키워드 선정 품질 개선 (2026-09-17 착수, 2026-09-18 main 병합)
      설계: RSS→LLM 1차 후보 8개(기존 5개에서 확장) → 후보별 블로그 검색 `total`(경쟁도) +
      검색어트렌드 방향(최근 상승/하락/평이, 자기 자신의 시계열 내에서만 비교 — 트렌드 API 그룹당
      정규화 기준이 요청마다 달라 5개 넘는 후보를 한 번에 절대 비교할 수 없어서 자기-상대 방향만 씀)
      조회 → 그 실측 데이터를 2차 LLM(Haiku) 호출에 같이 넣어 최종 5개 재선정·재정렬.
  - [x] `_shared/naver.ts` — `searchBlogTotal(keyword)`(GET search/v1/blog, `total`만),
        `fetchTrendDirections(keywords)`(POST search-trend/v1/search, 5개씩 청크, 순수 함수
        `classifyTrend(data)`로 상승/하락/평이 분류 — 이 함수만 테스트 가능)
  - [x] `_shared/naver.test.ts` — `classifyTrend` 5케이스
  - [x] `source/index.ts` — 1차 프롬프트 8개로 확장, 실측 데이터 조회, 2차 재선정 프롬프트,
        응답에 `competition`(블로그 경쟁 글수)·`trend`(방향) 필드 추가. NCP 실패 시 1차 상위 5개로 폴백
  - [x] 프론트 — `SourceItem`에 필드 추가, 01/03 카드(`KeywordCard`로 공통화)에 경쟁도·트렌드 배지 표시
  - [x] `docs/architecture.md` — 새 시크릿(`NCP_CLIENT_ID`/`NCP_CLIENT_SECRET`)·함수 동작 갱신
  - [x] 사용자가 NAVER API HUB 인증 정보 확인 → `supabase secrets set NCP_CLIENT_ID=... NCP_CLIENT_SECRET=...`
        본인 터미널에서 직접 실행 → `source` 재배포 → 실기기로 키워드 추천 확인(경쟁도·트렌드
        배지 정상 표시, 2026-09-17)

- [x] 소싱 다양화 — RSS 후보 언론사 동아일보 1곳 → 3곳 (2026-09-18)
      선정 기준: ① URL이 깔끔해서 `extract` 추출이 안정적인가 ② 피드에 "AI 학습·활용 금지" 문구가
      없는가. 실측으로 경향신문·매일경제·뉴시스 확인(뉴시스는 예비), 한겨레·연합뉴스는 문구 있어 제외,
      서울신문은 URL이 `?id=`로 필수 파라미터라 기존 쿼리스트링 제거 로직과 안 맞아 보류.
  - [x] `FEEDS` 배열로 확장(동아일보·경향신문·매일경제), `Promise.allSettled`로 병렬 수집 —
        피드 하나 실패해도 나머지로 계속, 전부 실패할 때만 에러. 피드당 상한 45→20(3곳 합쳐 최대 60)
  - [x] 응답 필드 `source_feed`(문자열) → `source_feeds`(실제로 성공한 언론사 이름 배열)로 변경
  - [x] `docs/architecture.md` 소싱 방식·함수 표 갱신

- [ ] 키워드 추천 보완 — 관심도 "바닥" 게이트 + 제목 검색어형 규칙 (2026-09-25)
      배경: 발행 16편 조회수에서 전망·통계·제도형 주제가 0~1회. 트렌드 API가 자기-상대 방향만 줘서
      "아무도 안 찾는 주제"가 "평이"로 통과되던 구멍을 블로그 total 교차 판정으로 막는다.
  - [ ] `_shared/naver.ts` — `applyFloor(trend, competition)` 순수 함수(평이·하락 + total < 100 → floor, 상승은 예외, 조회 실패는 판정 안 함)
  - [x] `_shared/naver.test.ts` — `applyFloor` 케이스
  - [x] `source/index.ts` — `enrich`에서 판정 연결, `fmtTrend`에 "바닥", 후보별 실측값 로그(임계값 튜닝용)
  - [x] `source/index.ts` — 1차 SYSTEM 약한 유형 규칙(A 정의와 충돌 안 나게), 2차 RANK_SYSTEM 바닥 게이트
  - [x] `src/App.tsx` — 추세 배지에 "바닥" 표시
  - [x] `키워드-소싱-스펙.md` §3.2·§3.3·§3.4·§4·변경 이력
  - [x] `titles/index.ts` — 제목은 검색어형 규칙 추가, 기존 "총정리" 권장 삭제
  - [ ] test·lint·build → 커밋 2개 → PR 병합(Vercel 자동 배포) → `supabase functions deploy source titles`
  - [ ] 며칠 뒤 Supabase 로그로 total 분포 확인 → FLOOR_THRESHOLD 조정

- [x] 키워드 추천 2차 재선정 정합성 (2026-09-28)
      배경: 실측 결과 5개에서 바닥 후보가 4위에 남음, A등급인데 이유가 "포화", 순서가 B·A·B·C·B,
      공무원 합격자 발표→지원금·혜택 같은 카테고리 억지 배정.
  - [x] 바닥 후보를 2차 LLM 전에 코드로 제외 + 빈 목록 안내 문구 + 도달 불가해진 "바닥" 배지 정리
  - [x] 경쟁 구간(낮음·보통·높음) 코드 계산 + 테스트, 2차 프롬프트 등급·이유·순서 일치 규칙, 등급순 정렬
  - [x] 1차 프롬프트 카테고리 배정 규칙 강화
  - [x] test·lint·build → 커밋 3개 → PR #35 병합 → `supabase functions deploy source`

- [ ] 키워드 추천 방식 변경 이력 화면 (2026-09-28)
  - [x] `KeywordHistory.tsx` — 버전 데이터(v1~v9) + 페이지, topbar "추천 방식 이력" 연결
  - [x] test·lint·build
  - [ ] 로그인 상태에서 화면 육안 확인(로컬은 미로그인이라 미확인) → PR 병합(Vercel 자동 배포)

- [x] 키워드 추천 카테고리 배정 판정 기준 (2026-09-29)
      배경: 반례 도입 후에도 아시안게임 양궁 → 생활·교통 억지 배정 재발.
  - [x] 1차 프롬프트 반례 2개 → 판정 문장, 스펙 v0.5, 이력 화면 v10
  - [x] test·lint·build → 커밋 → PR #37 병합 → `supabase functions deploy source`

- [ ] 키워드 추천 뉴스 출처 섹션 피드 추가 (2026-09-29)
      배경: 종합 피드 20건은 아침 기준 1~3시간치 → 전날 저녁 은행 9시 30분 개점 기사 누락.
  - [x] `FEEDS` 종합 10건 + 경제·사회·건강 섹션 15건, 피드별 limit, URL·언론사명 중복 제거
  - [x] 스펙 v0.6, architecture.md, 이력 화면 v11
  - [x] test·lint·build → 커밋 → PR #39 병합 → `supabase functions deploy source`
  - [ ] 추천 몇 번 돌려 120건 입력에서 품질 확인 → 나쁘면 limit 축소

- [x] 데이터 카드 3종 + 목업 디자인 (2026-09-29)
      배경: 데이터 카드가 막대(ranking) 1종뿐. 사용자 목업(남색·노랑·아하 마크) 기준으로 3종화.
  - [x] `_shared/cards.ts` type(ranking·bignumber·change)별 검증, type 없음 → ranking, 그 외 → null + 테스트
  - [x] `db.ts` 타입 미러링(type 없는 예전 저장분 호환)
  - [x] `buildCardGuide` 3종 스키마·선택 규칙(일정은 본문 표, 숫자 길이 제한)
  - [x] 공통 헤더/푸터(마크·제목·노트·출처·워터마크) + Ranking·BigNumber·Change 컴포넌트, 길이별 폰트 축소
  - [x] `lint.ts` 카드 숫자 검사 3종 대응 + 테스트
  - [x] 브라우저 미리보기로 3종 + 긴 값 육안 확인
  - [x] 카드 스펙 문서, DEVLOG → test·lint·build → 커밋 → PR
  - [x] PR #40 병합 → `supabase functions deploy generate`
  - [x] 썸네일 톤 통일(남색·노랑·마크) → PR 병합(Vercel 자동 배포)

- [x] generate 출력 잘림 수정 (2026-09-29)
      배경: 보이스피싱 원고 out 8,000(상한) → 카드 JSON 잘림, 원고만 저장.
  - [x] `MAX_TOKENS` 8000 → 16000, `stop_reason: max_tokens` 경고
  - [x] test·lint·build → 커밋 → PR 병합 → `supabase functions deploy generate`

- [x] 가독성 개선 3종 (2026-09-29)
      배경: 보이스피싱 원고 "텍스트가 따닥따닥". 원문 확인 결과 볼드 누락 2섹션, 결론 박스 <br> 한 번, 행동 조언 문장 속.
  - [x] 결론부터 박스 문단 사이 <br><br> + 테스트
  - [x] 볼드 없는 섹션 경고(`findSectionsWithoutBold`) + 실제 원고로 확인
  - [x] 프롬프트 v0.12(행동 번호 목록·결론 한 문장 한 사실) + 스펙 + 테스트
  - [x] test·lint·build → 커밋 3개 → PR 병합 → `supabase functions deploy generate`
  - [ ] 네이버 에디터에 붙여넣어 결론 박스 <br><br> 여백이 살아남는지 확인(사용자)

- [x] 카드·프롬프트 후속 수정 (2026-09-29)
      배경: 농업경영주 원고 — 썸네일 마크 빈칸(네이버 붙여넣기), bignumber 카드 빈 제목, 요약·목록 섹션 볼드 누락.
  - [x] Mark SVG `position:relative`(html2canvas 배경 덮어쓰기 우회) — 최소 재현 + 실제 캡처 경로 확인
  - [x] `data.title` 비면 썸네일 제목으로 + 테스트
  - [x] 프롬프트 v0.13(요약·목록 볼드, 스키마 title) + 스펙 + 테스트
  - [x] test·lint·build → 커밋 3개 → PR 병합 → `supabase functions deploy generate`
  - [ ] 다음 원고에서 마크·카드 제목·볼드 경고 재확인(사용자)

- [x] 태그·썸네일 라벨·FAQ 볼드 (2026-09-30)
      배경: 마이홈차저 원고 — 태그 두 줄, 유료 구독에 "지원금·혜택" 라벨, FAQ·목록 섹션 볼드 누락.
  - [x] 연속 태그 줄 한 줄로(규칙 엔진 전처리) + 테스트
  - [x] `CARD_CATEGORY.howto` → "신청·이용 방법" + 콘텐츠 스펙 카드 스키마 정리
  - [x] 프롬프트 v0.14 FAQ 질문 볼드 + 테스트
  - [x] test·lint·build → 커밋 3개 → PR 병합 → `supabase functions deploy generate`

- [x] 토큰 절감 1차 (2026-09-30)
      배경: 비용 검토 — generate 건당 $0.077(출력·사고가 대부분), source 뉴스 목록 28,576자.
  - [x] source·related·titles 사용량 로그(`logUsage`, event:"usage")
  - [x] source 목록 URL 제거(번호로 복원)·요약 100자 + 스펙 v0.7·architecture·이력 v12
  - [x] test·lint·build → 커밋 2개 → PR 병합 → `supabase functions deploy source related titles`
  - [ ] 배포 후 추천 1회 → 함수 로그 usage로 source 입력 토큰 감소 확인, 추천 품질 확인(사용자)
  - [x] generate effort 비교 테스트(2026-10-02, $0.784) — medium은 -32% 비용·경고 9건 vs high 0건 → high 유지

- [x] 카드 숫자 두 층 + generate 카테고리 억지 배정 (2026-09-30)
      배경: 실손24 원고 — 카드 노트 "105,643곳"(본문 없음, 출처에만) 경고 누락, 실손보험 청구 → 지원금·혜택 억지 배정.
  - [x] lint 핵심 수치(본문)·보조 문구(본문·출처) 분리 + 작성 화면 출처 대조 + 프롬프트·스펙 + 테스트
  - [x] generate 카테고리 독자 기준 판정 + 형식 예시 중립화 + 자리표시자 값 버림 + 테스트
  - [x] test·lint·build → 커밋 2개 → PR 병합 → `supabase functions deploy generate`

- [x] 한 글 한 주제 규칙 (2026-10-01)
      배경: 배달라이더 원천세율 원고 — 간담회 종합 기사라 주제 5개 혼재, 출력 15,185토큰($0.198, 상한 근접).
  - [x] 프롬프트 v0.17(한 글 한 주제·FAQ 다른 주제 금지·self-check) + 스펙 + 테스트
  - [x] test·lint·build → 커밋 → PR 병합 → `supabase functions deploy generate`
  - [ ] 다음 종합 기사형 출처에서 주제 집중·출력 토큰 감소 확인(사용자)

- [x] 데이터 카드 썸네일 숫자 반복 방지 (2026-10-07)
      배경: "카드 두 개가 비슷" — 3종화 이후 12편 중 10편 겹침, bignumber 7편은 hero=thumb.amount.
  - [x] 프롬프트 v0.18(썸네일 보완 규칙) + 스펙 + 테스트
  - [x] 작성 화면 반복 경고(`findRepeatedThumbNumbers`) + 테스트 + 기존 12편 확인
  - [x] test·lint·build → 커밋 2개 → PR 병합 → `supabase functions deploy generate`
  - [ ] 다음 원고들에서 반복 감소·data:null 비율 확인(사용자)

- [ ] 에버그린 추천 — 시드 → 연관 키워드·월간 검색수 → 출처 자동 첨부 (2026-10-26 착수, 브랜치 `naver-searchad-volume`)
      배경: 수요를 잰 적이 없음(스펙 §6). 실측 결과 검색수는 조회수와 무관 → 뉴스 후보 배지(A) 생략, 연관 키워드
      확장(B)으로 직행. 실측·결정은 context-notes.md 2026-10-26.
  - [x] 사용자 검색광고 가입 + 시크릿 3개 등록
  - [x] 로컬 프로브로 응답 형식 확인(공백 400, "< 10", 롱테일은 자기 자신만, 연속 호출 시 빈 목록)
  - [x] 흐름 결정: 키워드 추천 화면 탭 [뉴스 | 에버그린], 카드 이후 흐름은 동일, 출처 URL 자동 첨부
  - [x] 뉴스·웹문서 검색 엔드포인트 공식 문서 확인
  - [x] NCP 콘솔에서 기존 앱에 뉴스·웹문서 검색 권한 확인(사용자)
  - [x] `_shared/naver.ts` — 키워드도구 호출(서명·공백 제거·"< 10" 파싱·재시도), 뉴스/웹문서 출처 찾기(도메인 필터)
        + 순수 함수 테스트
  - [x] 새 함수(또는 source 분기) — 시드 → 연관어 → 검색수 구간 → 발행 키워드 제외 → 블로그 total → 출처 첨부 → 정렬
  - [x] 프론트 — 탭·시드 입력칸, `KeywordCard` 재사용 + 검색수 표시
  - [x] 소싱 스펙 v0.9 · architecture.md(시크릿) · DEVLOG
  - [x] test·lint·build → 커밋 → PR #59 병합 → `source`·`related` 배포 → 실화면 확인(동작 OK, 품질 문제)
  - [x] 시드 포함·쇼핑형 제외 필터(v0.9.1) → PR #60 병합 → `source` 배포
  - [ ] 김장·가습기·케첩으로 필터 실화면 확인(사용자)
  - [x] 시드 추천(제철 + 발행 글 형제, Haiku 1회) — `seeds.ts`·테스트·화면 칩·스펙 v0.10
  - [x] 시드 추천 PR → 병합 → `source` 배포 → 실화면 확인 — 난방비 카드 1장, 보일러에 가격 키워드 섞임
  - [x] 시드 실측 검증(`rankSeeds`) + 쇼핑형 `가격` + 안내 문구 — 스펙 v0.10.1
  - [ ] 실측 검증 PR → 병합 → `source` 배포 → 실화면 확인(추천 칩마다 카드 5장 근처인지)

## 정리 (2026-11-02)

- [x] 안 쓰는 템플릿 에셋(`src/assets/`)·파일 안에서만 쓰는 export 정리 — knip 후보를 grep으로 재확인
- [x] 문서 상태 최신화 — CLAUDE.md(Phase·테스트·함수 목록), README(프롬프트 버전·상태), architecture.md(source 분기·_shared)
- [x] test·lint·build
- [ ] (보류) App.tsx 분리, html2canvas 지연 로딩 — 이번 범위에서 제외(사용자 선택)

## 키워드 추천 카테고리 섞기 (2026-11-03, 소싱 스펙 v0.11)

배경: 10/22(v0.8) 이후 발행 10편 중 8편이 건강·음식, 조회수는 이전 글보다 낫지 않음. 근거는 context-notes.md 2026-11-03.
- [x] `source/mix.ts` `mixByCategory`(한 카테고리 상한 + 부족분 채우기) + 테스트 3개
- [x] 2차 재선정은 전체 순서만 받고 코드가 등급순 → 섞기 → 등급순. 폴백 경로 2곳도 같은 함수
- [x] 1차 프롬프트 한 카테고리 최대 3개 + 비건강 에버그린 예시
- [x] 시드 추천 카테고리 분산 + 경제 시드 예시
- [x] 소싱 스펙 v0.11 · 추천 방식 화면 · 이력 v14 · architecture.md · DEVLOG
- [x] test·lint·build
- [x] PR 병합 → `supabase functions deploy source`
- [ ] 추천 몇 번 돌려 최종 5개 카테고리 분포 확인, 2~3주 뒤 발행 분포·조회수 재확인(사용자)

## 시드 추천 카테고리 섞기 (2026-11-04, 소싱 스펙 v0.11.1)

배경: v0.11 배포 후 시드 7개 중 4개가 건강. 근거는 context-notes.md 2026-11-04.
- [x] 시드 출력 `{seed, category}` + `parseSeeds`(문자열 형식도 허용) + `rankSeeds`에 `mixByCategory`(최대 3개) + 테스트
- [x] 소싱 스펙 v0.11.1 · 이력 v15 · architecture.md · DEVLOG
- [x] test·lint·build
- [x] PR 병합 → `npx supabase functions deploy source`
- [ ] 시드 추천 칩 분포 확인(사용자)

## AI 사무실 화면 (2026-11-04)

배경: 파이프라인 단계를 "직원"으로 보여 주는 별도 페이지(포트폴리오용 시각화). 백엔드 변경 없음. 결정은 context-notes.md 2026-11-04.
- [x] 상태 계산은 `src/office.ts`(순수 함수 + 테스트 4개), Writer 기존 상태 → 직원 6명 상태(`OfficeState`) 파생, `onOffice`로 App에 올림
- [x] `src/components/Office.tsx` — 책상 6개(리서처·자료조사원·카피라이터·작가·편집자·기록 담당), 상태·말풍선·모델·세션 비용
- [x] CSS(`office-*`, 디자인 토큰, 작업 중 애니메이션 + reduced-motion)
- [x] 상단 메뉴 "AI 사무실"
- [x] 로컬 화면 스크린샷 확인(임시 미리보기 페이지로 컴포넌트만 렌더 — 1280px·390px, 가로 스크롤 없음)
- [x] README·CLAUDE.md·DEVLOG, test·lint·build
- [ ] PR 병합(Vercel 자동 배포) → 로그인 상태에서 생성 중 사무실 페이지 확인(사용자)

## AI 사무실 탑뷰 픽셀 장면 (2026-11-04)

배경: 카드 6장 → 실제 사무실처럼, 캐릭터가 움직이게(사용자 선택: 탑뷰 픽셀 · 서류 전달 · 작업 중 모션). 결정은 context-notes.md.
- [x] SVG 픽셀 사무실(벽·창문·책상 6·화분·커피머신·서류함), crispEdges
- [x] 캐릭터 6명(역할별 색), 작업 중 타이핑·"…", 실패 "!", 완료 체크
- [x] 서류 전달 — 단계 완료 시 다음 책상까지 걸어갔다 복귀(`tripPath` 순수 함수 + 테스트), 기록 담당은 서류함
- [x] 작업 중·실패 말풍선(HTML 오버레이) + 장면 아래 직원별 상태 목록
- [x] reduced-motion이면 걷기·애니메이션 끔
- [x] 1280px·390px 스크린샷, 걷는 중간 프레임 확인
- [x] README·DEVLOG, test·lint·build
- [ ] PR 병합(Vercel 자동 배포) → 로그인 상태에서 생성하며 걷기 확인(사용자)

## 작성 화면에 AI 사무실 미니 창 (2026-11-04)

배경: 사무실 페이지로 넘어가 있어야만 보여서 짧은 작업(추천·제목·참고 찾기)을 놓친다. 사용자 선택: 떠 있는 미니 창.
- [x] `OfficeScene` 분리(장면·걷기·말풍선) — 사무실 페이지와 미니 창 공용
- [x] `MiniOffice` — 작성 화면 오른쪽 아래 고정, 접기/펴기(localStorage, 실패해도 동작), "크게 보기"
- [x] 미니 창은 이름표·말풍선 숨기고 창 아래 한 줄 상태
- [x] 모바일 기본 접힘
- [x] 1280px·390px 스크린샷(펼침·걷기·접힘·모바일), DEVLOG, test·lint·build
- [ ] PR 병합(Vercel 자동 배포) → 키워드 추천·제목·생성하면서 미니 창 확인(사용자)

## AI 사무실 그림 다시 그리기 — 아기자기한 픽셀 (2026-11-04)

배경: "작업 중일 때 말풍선(…) 표시" + "UI가 구리다"(사용자 선택: 사무실 그림만, 아기자기한 픽셀). 결정은 context-notes.md.
- [x] 픽셀 맵 렌더러(가로 연속 칸 병합) + 캐릭터 14×18(외곽선·명암·볼터치, 역할별 머리·옷)
- [x] 책상 뒤에 앉기(얼굴 보이게, 모니터는 옆), 의자 등받이, 그림자
- [x] 방 — 벽지·징두리·창문·책장·액자·화이트보드·시계·마루·러그·커피 카운터·정수기·화분·서류함
- [x] 작업 중 SVG 말풍선 "…"·모니터 빛·머그 김, 실패 "!" 말풍선 — 미니 창에서도 보임
- [x] 걷는 길 `route`(책상 옆 → 통로 → 받는 사람 책상 옆 / 서류함) + 겹침 테스트
- [x] 1280px·390px·미니 창 스크린샷, 걷는 중간 프레임
- [x] README·DEVLOG, test·lint·build
- [ ] PR 병합(Vercel 자동 배포) → 실제 화면 확인(사용자)

## 키워드 추천 일상 생활정보 우선 — 카테고리 섞기 폐기 (2026-11-06, 소싱 스펙 v0.12)

배경: 최근 4일 조회(11/2→11/6 누적 차이) 일상·생활·건강 편당 2.55 vs 정책·제도·경제 뉴스 0.38. 근거는 context-notes.md 2026-11-06.
- [x] `source/index.ts`·`seeds.ts`·`seeds.test.ts`를 v0.11 이전(208dae2)으로, `mix.ts`·`mix.test.ts` 삭제
- [x] 1차 프롬프트 "일상 생활정보 우선" 블록, 2차 "정책 뉴스는 직접 신청·수령 절차 아니면 A 금지", 시드 식품·건강·생활용품 위주
- [x] 소싱 스펙 v0.12(v0.11 폐기 표시), 추천 방식 화면, 이력 v16, architecture.md, DEVLOG
- [x] test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자)
- [ ] 1~2주 뒤 글 목록 다시 받아 기간별 조회 차이로 효과 확인

## 뉴스 추천 피드 비율 + 5개 억지로 채우지 않기 (2026-11-06, 소싱 스펙 v0.12.1)

배경: v0.12 첫 실화면 — 시드 7개 모두 일상형, 뉴스는 5개 중 3개가 정책·속보형. 수집 풀의 38%가 경제 기사.
- [x] FEEDS 경제 섹션 3개 15→5건, 동아 건강 15→30건
- [x] 2차 프롬프트 — 직접 신청 절차 아닌 정책·경제, 사건·속보형 제외, 최대 5개(적으면 적게), C는 일상형만
- [x] 화면 — 뉴스 결과 1~4개면 에버그린 추천 안내
- [x] 스펙 v0.12.1, 추천 방식 화면, 이력 v17, architecture.md, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source` → 뉴스 추천 실화면 확인(사용자)

## 상시 검색형 키워드 원고 개선 3종 (2026-11-06)

배경: "독감 증상 vs 감기 구별법" 원고가 제목은 구별법인데 본문 2/3·썸네일·데이터 카드가 이번 주 유행 통계(뉴스 출처를 그대로 따름).
- [x] `isEvergreenKeyword` 정규식 판정(_shared/prompts.ts) + 테스트
- [x] 생성 프롬프트 v0.22 — 상시 검색형 규칙 블록(키워드 판정 시에만) + 조립 테스트 + 생성 스펙 미러
- [x] 비교 카드 `compare` — cards.ts 계약·정규화 + 테스트, db.ts 미러, DataCard 렌더, lint 숫자 대조, 카드 안내 프롬프트, 카드 스펙
- [x] 참고 기사 — 상시 검색형이면 공공기관 안내 페이지 우선·최근 2주 규칙 제외 + 테스트
- [x] DEVLOG, test·lint·build, PNG 스크린샷 → PR
- [ ] 병합 → `npx supabase functions deploy generate related`(사용자) → 상시 검색형 키워드로 원고 1편 확인

## 편집자 자동 문장 다듬기 + 대비 결론 쉼표 경고 제외 (2026-11-06)

배경: 60자 넘는 문장이 원고마다 반복(독감 원고 6개), 프롬프트 v0.20 규칙은 모델이 글자 수를 못 세 못 지킨다. 쉼표 경고는 대비 결론까지 잡음.
- [x] `findCommaJoinedConclusion` 대비 제외 + 테스트
- [x] `src/renderer/polish.ts` — 다듬을 문장(원고 속 실제 구간, 볼드 포함)·안전 판정·끼워 넣기 + 테스트
- [x] polish Edge Function(Haiku, 문장만, 최대 15개) + 프롬프트·응답 해석 테스트 + config.toml
- [x] 작성 화면 "문장 다듬기" 단계(생성 뒤·저장 전, 실패해도 원문으로 계속), 저장은 다듬은 원고
- [x] AI 사무실 편집자 — 다듬는 중 표시, 결과 "N문장 중 M개 다듬음 · 경고 K건"
- [x] README·CLAUDE.md·architecture.md·생성 스펙·DEVLOG, test·lint·build
- [ ] 병합 → `npx supabase functions deploy generate related polish`(사용자) → 원고 1편으로 다듬기 결과 확인

## 뉴스 추천 최근 7일 발행 주제 거르기 (2026-11-06, 소싱 스펙 v0.12.2)

배경: 뉴스 추천엔 발행 키워드 제외가 없어 11/4에 쓴 토핑 요거트가 11/6 다시 추천됨. 같은 키워드도 시기가 다르면 다시 쓸 수 있다(사용자) → 7일.
- [x] `source/dedup.ts` — 핵심 단어 2개 이상 겹침(흔한 단어·조사 제외), 7일 안 제외·오래된 겹침 표시 + 테스트 4개
- [x] `publishedArticles`(키워드+작성 시각), 1차 프롬프트에 7일 안 발행 키워드 힌트, 1차 결과 코드 거르기, 전부 빠지면 빈 결과
- [x] 화면 — 카드에 "↺ ○/○에 쓴 「…」과 겹쳐요"
- [x] 스펙 v0.12.2, 추천 방식 화면, 이력 v18, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자)

## 생성 프롬프트 v0.23 — 전문 용어 풀어 쓰기 (2026-11-06)

배경: "검정콩 vs 황색콩" 원고가 연구 보도자료 측정 지표(DPPH·FRAP·ABTS·mg AAE/g 등)를 설명 없이 옮기고, 비교 카드 항목명도 "DPPH"·"FRAP".
- [x] 공통 프롬프트 [문장·구조]에 전문 용어 규칙 + self-check 짝 + 조립 테스트
- [x] `findAcronyms`(본문·표·카드 영문 대문자 약어 3종 이상, 흔한 약어 제외) + 붙여넣기 전 확인 + 테스트
- [x] 생성 스펙 v0.23 미러, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy generate`(사용자)
- [ ] 문장 다듬기가 검정콩 원고의 긴 문장 3개를 못 고친 원인 — 진행 로그 "문장 다듬기" 줄 받아 확인

## 성장 전략 4주 실험 (2026-11-12 ~ 12-09, `docs/growth-strategy.md` §4)

- [x] 전략 문서 개정 — 소싱 스펙 v0.12 실측과 맞추고 돈·제도·자동차를 실험 축으로
- [ ] 시작 시점 글 목록(제목·조회수) 기록(사용자)
- [ ] 1주 — 연말정산·건강보험료 / 자동차검사·타이어 / 일상 3편
- [ ] 2주 — 실업급여·퇴직금 / 과태료·배터리 / 일상 3편
- [ ] 3주 — 월세·전입신고 / 부동액·자동차보험 / 일상 3편
- [ ] 4주 — 주휴수당·자동차세 / 하이패스·전기차 / 일상 3편
- [ ] 매주 같은 요일 글 목록 기록 → 축별 편당 주간 조회 비교
- [ ] 판정 — 실험 축이 일상 축의 절반에 못 미치면 `source/seeds.ts`에서 그 축 삭제(소싱 스펙 §3.6)

## 시드 추천 축 선택 (2026-11-12, 소싱 스펙 v0.13)

계획: 4주 실험에서 돈·제도·자동차 시드를 사람이 떠올려 넣고 재시도하는 일을 없앤다. 시드 추천에 축(일상 기본 / 돈·제도 / 자동차)을
받아 축별 프롬프트로 시드를 뽑고, 실측 검증(구간 후보 5개 이상)은 그대로 쓴다.

- [x] `seeds.ts` — 축별 프롬프트(`seedSystem`)·`toSeedAxis`, 일상은 문구 그대로 + 테스트
- [x] `source/index.ts` — body `seed_axis` 전달
- [x] `App.tsx` — 시드 추천 버튼 앞 축 선택
- [x] 소싱 스펙 v0.13, 키워드 이력 v19, 전략 문서 §4, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자)
- [x] 자동차 칩 실화면 확인(2026-11-12) — 칩 7개 정상, 카드는 거의 전부 C(엔진오일: 브랜드·점도 규격 위주, B 1장)
- [ ] 돈·제도 칩 실화면 확인(사용자)
- [ ] 실험 글마다 경쟁 글 수 기록 → 4주 뒤 에버그린 등급 기준 재조정

## 에버그린 추천 키워드는 전부 상시 검색형으로 (2026-11-12, 생성 스펙 v0.23.1)

계획: 상시 검색형 판정이 키워드 정규식(구별·보관·증상…)뿐이라 자동차·돈 축 키워드(교체시기·카드발급·연말정산)는 뉴스 글처럼
써진다. 에버그린 추천 카드에서 고른 키워드면 화면이 `evergreen: true`를 보내 generate·related가 상시 검색형 규칙을 쓰게 한다.

- [x] `buildSystemPrompt`·`buildRelatedSystem`에 evergreen 인자 + 테스트 2개
- [x] `generate`·`related` body `evergreen`, `App.tsx`가 선택 카드 기준으로 전달
- [x] 상시 검색형 블록에 업체 보도자료 홍보 내용 금지 한 줄(코드·스펙 §6.1)
- [x] related 공공기관 예시에 국세청·고용노동부·한국도로공사·한국교통안전공단
- [x] 생성 스펙 v0.23.1, architecture.md, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy generate related`(사용자)
- [x] 실화면 확인(2026-11-12, 타이어규격보는법) — 홍보·시점 표현 없음. 단 주 출처가 공기압 기사라 글이 키워드와 어긋남, 참고 기사 0건
- [x] related 상시 검색형 프롬프트 — 붙여 쓴 키워드 띄어 검색, 공공기관 다음에 제조사·협회 공식 안내
- [ ] `npx supabase functions deploy related` 후 타이어규격보는법 참고 기사가 잡히는지 확인(사용자)
- [ ] 그래도 주 출처가 어긋나면 에버그린 카드의 주 출처를 안내 페이지 검색 결과로 바꾸기

## 에버그린 추천 정보형 먼저 (2026-11-12, 소싱 스펙 v0.13.1)

계획: 자동차 시드의 카드가 브랜드·차종·업체·지역 키워드로 채워져 칩을 여러 번 눌러야 한다. 질문형 단어가 붙은 키워드를 앞에
세우고(거르지 않음), 출장·렌탈·렌트·중고는 쇼핑형으로 제외한다.

- [x] `evergreen.ts` — `isInfoKeyword`·`infoFirst`, 경쟁도 측정 대상 선정과 최종 정렬에 적용, COMMERCIAL 확장 + 테스트 3개
- [x] 후보 심사(Haiku 1회) — `FILTER_SYSTEM`·`parseKept`·`filterCandidates`, 실패 시 심사 없이 계속 + 테스트
- [x] 소싱 스펙 v0.13.1, 키워드 이력 v20, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자)
- [ ] 주 출처가 키워드와 어긋나는 문제는 미해결 — 다음 작업 후보
- [ ] 자동차·일상 칩에서 브랜드·차종·업체 카드가 빠지는지, 일상 축 결과가 나빠지지 않았는지 실화면 확인(사용자)

## 에버그린 전용 등급 (2026-11-12, 소싱 스펙 v0.13.2)

계획: 심사 뒤에도 카드가 전부 C라 무엇을 쓸지 알 수 없다. 등급을 에버그린 전용 구간으로 다시 매겨 "A부터 위에서 고르기"가 되게 한다.

- [x] `gradeOf` 전용 구간(3만·10만) + 등급순 정렬 + why 문구 + 테스트
- [x] 화면 안내 — A부터 고르기 / 전부 C면 다른 칩
- [x] 소싱 스펙 v0.13.2, 키워드 이력 v21, 성장 전략 §4, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자)
- [ ] 4주 실험 조회수로 3만·10만 구간 재조정

## 재시작 계획 + 자동차 축 삭제 (2026-12-16, 소싱 스펙 v0.13.3)

계획: 첫 4주 실험이 2편으로 멈췄다. 주 3~4편(일상 2~3·돈·제도 1)으로 줄여 12/16~1/12에 다시 하고, 손이 가장 많이 간 자동차 축은 뺀다.

- [x] `seeds.ts`·`App.tsx`에서 자동차 축 삭제 + 테스트
- [x] 성장 전략 §1·§3·§4·§7, 소싱 스펙 v0.13.3, 키워드 이력 v22, DEVLOG, test·lint·build
- [ ] PR 병합 → `npx supabase functions deploy source`(사용자 — 이전 v0.13.1·v0.13.2 미배포면 generate·related도)
- [ ] 매주 같은 요일 글 목록 기록(사용자) → 1/12에 분야별 편당 조회 비교

## 제품명 키워드·리뷰 사이트 출처 제외 (2026-12-16, 소싱 스펙 v0.13.4)

- [x] `evergreen.ts` 심사 프롬프트에 제품 이름만 있는 키워드 제외 + 테스트
- [x] `related/prompt.ts` 제품 추천·비교·리뷰 사이트·홍보성 기사 제외(뉴스·상시 검색형 공통) + 테스트
- [x] 소싱 스펙 v0.13.4, 키워드 이력 v23, architecture.md, DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source related`(사용자)

## 에버그린 등급 기준 재조정용 경쟁 글 수 측정 (2026-12-16)

계획: 3만·10만 기준이 건강 키워드에서 거의 전부 C. 발행 글 키워드의 블로그 total을 재서 34일 조회 증가와 비교해 기준을 다시 잡는다.

- [x] `scripts/measure-competition.mjs` + `scripts/competition-keywords.tsv`(29개, 키워드는 제목에서 추정) + `npm run measure:competition`
- [x] 사용자가 `.env.local`에 NCP 키 넣고 실행 → 결과 붙여 주기
- [x] 결과로 `gradeOf` 구간 조정 — C 경계 10만 → 7만(A 3만 유지)
- [x] 시드 경쟁도 검사(`gradeSeeds`·`pickWritableSeeds`) + 일상 시드 큰 건강 주제 피하기 + 테스트
- [x] 소싱 스펙 v0.14, 키워드 이력 v24, 성장 전략, DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source`(사용자) → 칩 수·시드 추천 시간 확인

## 원고 품질 — 외부 리뷰 반영(콘텐츠 스펙 v0.24, 2026-12-16)

- [x] 방법·정보형 배지 "방법 정리"
- [x] 상대 날짜 금지 프롬프트 + `findRelativeDates` 경고
- [x] 문장 45자(프롬프트·lint·polish)
- [x] 요약에 썸네일·결론 숫자 반복 금지
- [x] 테스트·스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy generate polish`(사용자) → 원고 한두 편으로 확인
- [ ] 반도체 계약 글 FAQ에 하이패스 질문이 들어간 원인(원고 받으면)
- [x] 내부링크 — 비슷한 예전 글 추천(`src/related.ts`, 콘텐츠 스펙 v0.25)
- [ ] 써 보고 번거로우면 발행 주소 저장 → 링크 자동 삽입

## 에버그린 출처 홍보 기사 건너뛰기(소싱 스펙 v0.14.1, 2026-12-16)

- [x] `isPromo` + `findSourceUrl` 홍보 아닌 결과 우선, 없으면 예전처럼
- [x] 제목 추천 `titles/prompt.ts` 분리 + 에버그린 규칙, 화면이 `evergreen` 전송
- [x] 테스트 2개, 스펙·architecture·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source titles`(사용자) → 똑딱이핫팩 카드 출처 다시 확인

## 시드 추천 0개 대응(소싱 스펙 v0.14.2, 2026-12-16)

- [x] `SeedGrades.measured` — 측정 실패 시드는 칩으로 남김
- [x] 블로그 검색 3개씩 + 실패분 1초 뒤 재시도, 연관어 조회 재시도
- [x] 테스트 1개 추가·1개 갱신, 스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source`(사용자) → 0개가 또 나오면 `seeds_ranked` 로그 확인

## 내부링크 기준 강화(콘텐츠 스펙 v0.25.1, 2026-12-16)

- [x] 흔한 말·숫자 제외, 키워드만 비교, 겹침 0 제외, 카테고리는 동점 순서만
- [x] 테스트(똑딱이핫팩 실사례), 스펙·DEVLOG, test·lint·build

## 시드 검사 전 AI 심사(소싱 스펙 v0.14.3, 2026-12-17)

- [x] `screenCandidates` — 시드 후보 10개씩 모아 40개 묶음 심사 → 통과분 6개로 경쟁도
- [x] 심사에서 다 빠진 시드 제외(`sampled`), 토큰 합산
- [x] 테스트 갱신, 스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source`(사용자) → 칩을 눌렀을 때 카드가 1~2장뿐인 일이 줄었는지

## 후보 심사 응답 다루기(소싱 스펙 v0.14.4, 2026-12-17)

- [x] `parseKept` 마지막 배열, 출력 한도 600, 한도·파싱 실패 시 재요청 + 원문 로그
- [x] 테스트, 스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source`(사용자) → 또 나오면 `evergreen_filter_bad_reply` 로그로 원문 확인

## 건강 기준 출처 규칙 + 내부링크 대상어(콘텐츠 스펙 v0.26, 2026-12-18)

- [x] 생성 프롬프트 [사실·정직성] 건강·안전 기준 규칙 + self-check
- [x] `src/related.ts` 대상어 흔한 말 목록에 추가
- [x] 테스트 2개, 스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy generate`(사용자) → 건강 주제 원고로 확인

## 시드 0개 대체(소싱 스펙 v0.14.5, 2026-12-21)

- [x] `finalSeeds` — 0개면 1차 통과 시드를 미확인으로, 화면 안내
- [x] 테스트, 스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy source`(사용자) → 미확인 칩이 자주 나오면 `seeds_ranked` 로그로 어느 관문에서 떨어지는지 확인

## 문장 다듬기 맞춤법(콘텐츠 스펙 v0.26.1, 2026-12-21)

- [x] polish 모델 Sonnet 5, 맞춤법·꼬리 문장 규칙 + 테스트
- [x] architecture·스펙·DEVLOG, test·lint·build
- [ ] `npx supabase functions deploy polish`(사용자) → 다듬은 문장 오타가 줄었는지 두세 편 확인
