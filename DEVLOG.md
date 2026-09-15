# 개발 일지

> 커밋마다 최상단에 항목을 추가한다. 형식: `## YYYY-MM-DD — <커밋 요약>` 아래 `무엇을` / `왜` / `트레이드오프`.

## 2026-09-15 — 카드 이미지 I.5 — 카드 컴포넌트 2종 + PNG 저장·복사

무엇을: `html2canvas` 설치. `src/components/cards/`에 `ThumbnailCard`(카테고리 배지+💡 노랑 포인트,
제목·핵심 수치·부제·캡션)·`DataCard`(제목+막대 그래프 행, `value` 기준 폭 비율)·`CardExport`(카드를
ref로 감싸 `html2canvas(scale:2)`로 캡처 → `canvas.toDataURL`로 다운로드 저장 / `canvas.toBlob` →
`ClipboardItem`으로 이미지 복사)·`pngExport.ts`(캡처 공통 함수). 폭 760px 고정, 색은 소제목과 같은
파랑(#1a73c2)으로 통일하고 전구 아이콘만 노랑(2026-09-15 색 통일 결정 반영). 모바일에서 이미지가
축소돼 보이는 점을 고려해 폰트를 크게(제목 44px·핵심수치 56px) 잡음. `ArticleView`의 I.4 임시 텍스트
요약(`CardsPreview`)을 실제 카드 렌더링으로 교체. `npm test`(34개, 변동 없음)·build·lint 통과.
왜: 사용자가 네이버에 붙일 이미지를 앱 안에서 바로 만들어야 자리표시자 워크플로가 완성된다.
트레이드오프: 실제 브라우저 렌더링·PNG 캡처 육안 확인은 아직 안 함(로컬 dev 서버+클립보드 권한이
필요해 I.7 E2E로 미룸) — 카드 레이아웃·색상은 코드 리뷰 수준 확인까지만. 코드 스플리팅은 안 함
(html2canvas가 번들에 합류해 청크 500KB 경고가 뜨지만, 개인용 앱이라 지금은 투자 안 함).

## 2026-09-15 — 카드 이미지 I.4 — DB `articles.cards` + 프론트 배선

무엇을: 마이그레이션 `20260915000000_articles_cards.sql` — `articles`에 `cards jsonb`(nullable) 추가,
`supabase db push --linked`로 원격 적용 완료. `src/db.ts`에 `Cards`/`CardData`/`CardThumb`/`CardRow`
타입을 `_shared/cards.ts` 계약대로 미러링(프론트가 Deno 함수 코드를 import할 수 없어 타입만 복제)하고
`Article.cards`에 추가. `App.tsx` `GenerateResult`에 `cards` 필드, 생성 직후 자동 저장에 `gen.cards` 포함.
`ArticleView`에 `cards` prop과 `CardsPreview`(썸네일·데이터카드 요약 한 줄씩) 추가 — 작성 화면·마이페이지
양쪽에서 배선. `npm test`(34개)·build·lint 통과.
왜: I.5(카드 컴포넌트+PNG)를 만들기 전에 저장·재열람 경로부터 뚫어 두면, 실제 로그인 원고 생성으로
데이터가 잘 왕복하는지 I.5 착수 전에 검증할 수 있다.
트레이드오프: `CardsPreview`는 진짜 카드 디자인이 아니라 텍스트 한두 줄짜리 임시 표시 — I.5가
`src/components/cards/`의 실제 컴포넌트로 교체한다. 그 전까지 화면에는 이 텍스트가 그대로 보인다.

## 2026-09-15 — 카드 이미지 I.3 — 렌더러에 이미지 자리표시자 안내 블록 추가

무엇을: `[이미지: 썸네일]`/`[이미지: 데이터카드]` 단독 줄을 감지해(`IMAGE_LINE`) 문단 대신
"📷 여기에 …를 붙여넣으세요" 안내 박스로 렌더링. 색은 소제목과 같은 파랑(`palette.ts`
`accent`)+연파랑 배경(`imageBg`)으로 통일 — 실측 확인된 color/background-color/font-size/
font-weight만으로 눈에 띄게 하고, border·padding·border-radius·display는 살아남으면
좋고 아니어도 무방한 보너스로 얹었다(네이버 실측 미확인). 다른 텍스트와 한 줄에 섞이면
그냥 일반 문단으로 취급(스펙 §4). `renderToPlain`은 마커 줄을 그대로 남겨 평문
붙여넣기에서도 이미지 위치가 보이게 함. `renderer.test.ts`에 3케이스 추가(단독 줄 렌더링,
혼합 줄은 문단 취급, plain 보존) — 총 34개 통과, build·lint 통과. 서식 스펙 문서도
v0.2→v0.3(파일명 포함 리네임) — 5장 매핑표·4장 HTML 규격에 자리표시자 행 추가, CLAUDE.md·
card-image-plan.md·렌더러 헤더 주석의 참조 경로 갱신.
왜: 카드 PNG는 사용자가 브라우저에서 직접 붙여넣는 수작업(html2canvas는 I.5)이라, 그 전까지
렌더러 출력만 봐도 어디에 뭘 넣을지 명확해야 한다. 모바일에서도 눈에 띄게(사용자 요청)
하려면 텍스트 배지보다 색상 박스가 낫다고 판단.
트레이드오프: border-radius 등 미확인 스타일이 네이버에서 잘려도 기능(위치 안내)엔 지장
없음 — 육안 확인은 I.7 E2E로 미룸. 이미지 자리표시자 자체를 실제 이미지로 바꾸는 건 I.5 몫.

## 2026-09-15 — 카드 이미지 I.1·I.2 — 생성 스펙 v0.7 + 원고/JSON 분리

무엇을: 착수 전 열린 질문 4개를 사용자와 확정(디자인은 스펙+담당 추천, 썸네일 자리는 원고 맨
첫 줄 고정, category는 의도 유형에서 코드가 고정 파생, 카드 색은 렌더러 파랑#1a73c2로 통일).
`정보형-글-뼈대-프롬프트-정의.md` v0.6→v0.7 — §6에 [이미지 자리표시자](썸네일=맨 첫 줄, 데이터카드=
결론부터 직후·data 있을 때만) + [카드 데이터](원고 뒤 fenced json, thumb 필수·data는 본문 수치
없으면 null) 신설, self-check 2항목 추가. `prompts.ts`에 `CARD_CATEGORY`(의도→고정 문구 6종)
+ `buildCardGuide`가 `buildSystemPrompt`에 자동 첨부(카테고리 값이 코드에서 프롬프트에 박혀
LLM이 표를 보고 고르지 않음). `_shared/cards.ts` `splitCards(raw)` — 원고 끝 fenced json 블록을
떼어 `{thumb, data|null}`로 파싱(thumb.title 없으면 무효, rows 5개 초과 컷), data 없으면
`[이미지: 데이터카드]` 줄만 제거(썸네일 줄은 유지). `generate/index.ts` 응답에 `cards` 필드 추가,
재배포.

검증: `npm test` 31/31(카드 관련 12케이스 신규). 빌드·린트 통과. 실제 LLM 호출 검증은
edge-auth(로그인 사용자 JWT 필수)가 붙어 있어 curl로 못 함 — 사용자가 로그인해서 실제로 확인
필요.

왜: `docs/card-image-plan.md` §3.1·3.2. 원고를 쓴 모델이 본문 숫자를 이미 알고 있어 같은 호출에서
카드 데이터까지 뽑는 게 정확도·비용 면에서 유리(2차 호출 대비).

트레이드오프: `splitCards`는 마지막 \`\`\`json 블록만 찾는다(모델이 fenced block을 본문 중간에도
넣거나 여러 개 낼 가능성은 낮다고 보고 방어 안 함) — 실측에서 문제되면 보강.

## 2026-09-15 — prompts.test.ts를 node 실행 가능하게 전환 + npm test 커버리지 확장

무엇을: `supabase/functions/_shared/prompts.test.ts`가 `jsr:@std/assert` + `Deno.test`를 써서
`npm test`(순수 node)로는 안 돌아가던 것을, `node:test`/`node:assert`(`renderer.test.ts`와 같은
패턴)로 전환. `package.json`의 `test` 스크립트에 `supabase/functions/**/*.test.ts`도 포함해
이 파일이 실제로 매번 검증되게 함.

검증: `npm test` 24/24 통과(기존 18 + 이 파일 6). 빌드·린트 통과.

왜: 카드 이미지 기능(`docs/card-image-plan.md` §3.1~3.2)에서 `_shared/`에 순수 함수(`splitCards`
등)를 추가하고 테스트할 예정 — 그 전에 이 디렉토리의 테스트가 실제로 실행되게 먼저 고쳐야 함.
(로컬 deno 미설치라 지금까지 이 파일은 커밋만 되고 실행 확인 없이 방치돼 있었음.)

## 2026-09-14 — 카드 이미지 구현 계획 문서 + 카드 스펙 추가

무엇을: 사용자가 추가한 `카드-이미지-자동화-스펙.md` v0.1을 커밋하고, 이 프로젝트에 맞게 조정한 실행 계획
`docs/card-image-plan.md` 작성(확정 방향·흐름·작업 순서 7단계·열린 질문·현재 상태·다른 컴퓨터 시작 절차).
checklist에 "이미지 카드" 섹션, context-notes에 결정 이유. checklist 3.8(문서 동기화)은 이미 완료돼 체크.

왜: 원고 생성까지 확인돼 이미지 단계로 넘어감. 사용자가 다른 세션(회사)에서 이어서 작업하도록 인수인계 문서 요청.

트레이드오프: 코드 변경 없음. 카드 디자인 원본 유무 등 열린 질문 4개는 다음 세션 착수 전에 확인해야 함.

## 2026-09-14 — index.html lang="en" → "ko" (크롬 자동 번역으로 등급 A/B가 "에이/비"로 보이던 문제)

무엇을: `index.html`의 `<html lang>`을 Vite 템플릿 기본값 `en`에서 `ko`로.

왜: 사용자 제보 — 키워드 추천 카드의 등급 배지가 "에이·비"로 표시. `source`는 grade를 A/B/C로 정규화해 반환하므로(`source/index.ts`)
데이터 문제가 아님. 페이지가 영어로 선언돼 크롬이 한국어로 자동 번역하며 단일 알파벳을 음역한 것으로 판단.

트레이드오프: 없음. `<title>vite-scaffold`도 템플릿 잔재지만 이번 범위 밖이라 그대로 둠.

## 2026-09-14 — Edge Function 로그인 사용자만 호출 (JWKS 검증) + 재배포

무엇을: `supabase/functions/_shared/auth.ts` `requireUser` — Bearer 토큰을 프로젝트 JWKS(ES256)로 검증(issuer·aud·role·sub),
실패 시 401 `login required`. extract·generate·source·related·titles에 적용(deno.json에 `jose` 추가), health 제외.
프론트 `callFn`은 anon 키 대신 세션 access_token 전송. 5개 함수 재배포. architecture.md·checklist·context-notes 갱신.

검증: `npm test` 18/18, 빌드·린트 통과. 배포 후 curl — 5개 함수 모두 publishable 키만 401, 키 없음 401, 위조 JWT 401,
OPTIONS 204, health 200. 로그인 사용자 토큰 경로는 로컬 앱에서 사용자 확인 필요.

왜: Vercel로 공개 배포하기 전에 비용이 드는 함수를 막기 위함(사용자 결정). 게이트웨이 verify_jwt는 publishable 키도 통과시킴.

트레이드오프: JWKS를 첫 호출 때 받아 캐시 — 콜드 스타트마다 JWKS fetch 1회. 대칭키 서명으로 바꾸면 검증 로직 교체 필요.
세션 만료 직후 요청은 401이 날 수 있음(supabase-js 자동 갱신에 의존).

## 2026-09-14 — 카카오 로그인 설정 확정: KOE205 → 비즈 앱 전환, 로그인·프로필 생성 확인

무엇을: 카카오 앱·Supabase Kakao provider 설정(사용자). 첫 로그인에서 KOE205 — Supabase `/auth/v1/authorize` 리다이렉트를
확인하니 scope가 `account_email+profile_image+profile_nickname`로 고정. 카카오 비즈 앱 전환 후 이메일·프로필 사진을
"선택 동의"로 설정해 해결. checklist·context-notes 기록.

검증: `supabase db query --linked` — auth.users 1, profiles 1(닉네임이 기본값이 아닌 카카오 닉네임), identity provider kakao.
원고 자동 저장(articles)은 아직 0건 — 로그인 상태 생성 E2E 미확인.

왜: Supabase 문서는 이메일 동의항목을 생략하고 "Allow users without an email"만 켜면 된다고 했지만, supabase/auth kakao
provider가 이메일 scope를 항상 요청해 카카오가 거부.

트레이드오프: "닉네임만" 방향에서 벗어나 이메일을 선택 동의로 요청 — 동의 시 auth.users에만 저장되고 앱은 쓰지 않는다.
닉네임만 받으려면 Edge Function으로 code→id_token 교환 후 signInWithIdToken 구현이 필요(대안 B, 보류).

## 2026-09-14 — 카카오 로그인 게이트 + 원고 자동 저장 + 마이페이지(닉네임·원고 목록·보기)

무엇을: `@supabase/supabase-js` 도입(`src/supabase.ts`), `src/db.ts`(profiles·articles 조회·저장). `App`을 로그인 게이트 +
상단 바(닉네임·원고 작성·마이페이지·로그아웃)로 바꾸고 기존 작성 화면은 `Writer`로. 생성 성공 직후 `articles` 자동 insert,
결과 영역에 저장 성공/실패 표시. `components/Login.tsx`(카카오로 시작하기), `components/MyPage.tsx`(닉네임 수정, 내 원고
목록 → 보기: 메타·출처 URL·미리보기·원문·서식째 복사). 미리보기·원문·복사 UI는 `components/ArticleView.tsx`로 빼서 공유,
`INTENTS`는 `src/intents.ts`로 이동.

검증: `npm test` 18/18, 빌드·린트 통과. 카카오 provider 설정 전이라 로그인→저장→재열람 E2E는 미검증.

왜: 사용자 요청 — 카카오 로그인(간단정보), 마이페이지(닉네임만 수정), 원고 생성 시 원고·키워드·제목 저장. 질의로 목록+보기,
로그인 필수, 의도 유형·출처 URL·모델·토큰 비용 추가 저장 확정.

트레이드오프: 라우터 없이 state 전환 — 새로고침하면 작성 화면으로 돌아감. 작성 화면은 `hidden`으로 숨겨 마이페이지에 다녀와도
입력·결과 유지. 저장은 프론트 insert라 생성 중 창을 닫으면 저장 안 됨. 로그인 필수는 UI만 — Edge Function 직접 호출은 여전히 가능.

## 2026-09-14 — DB 스키마: profiles(닉네임) + articles(생성 원고), RLS 본인만

무엇을: `supabase/migrations/20260914000000_profiles_articles.sql` 작성·원격 적용(`supabase link` → `db push --linked`).
`profiles`는 `auth.users` insert 트리거로 생성(카카오 닉네임 = `raw_user_meta_data.name`), 클라이언트는 `nickname` 컬럼만
update. `articles`는 원고·키워드·제목·의도 유형·출처 URL·모델·토큰·비용, 본인 select·insert만. architecture.md 5장·
설계문서 6장·CLAUDE.md 디렉토리 구조 갱신.

검증: `migration list` 로컬=원격. publishable 키만(비로그인)으로 curl — profiles·articles select 빈 배열, articles insert
401(RLS 위반), profiles insert 401(권한 없음). 로그인 사용자 경로는 카카오 설정 후 E2E에서.

왜: 사용자 결정으로 3단계(DB)를 Vercel 배포보다 먼저 — 카카오 로그인 사용자별 원고 저장·재열람. 추가 저장 항목(의도 유형·
출처 URL·모델·토큰 비용)도 사용자 선택.

트레이드오프: 설계 후보 4테이블을 `articles` 하나로 줄임(조인 불필요한 범위). 발행 이력·키워드 중복 방지 때 분리 필요.
update·delete 권한을 아예 안 줘서 원고 삭제 기능이 생기면 정책 추가 마이그레이션이 필요.

## 2026-09-13 — extract·generate 재배포 (매체명 site·프롬프트 v0.6)

무엇을: `supabase functions deploy extract generate --project-ref glrgrifahpayfdpiiemc --use-api`. architecture.md 상태 갱신.

검증: 무인증 extract 401(verify_jwt 유지). anon 키로 donga 기사 → `site: "동아일보"`, hidomin 기사 →
`site: "경북도민일보"`, `published` ISO 날짜 정상. generate는 비용 때문에 배포만 하고 실생성 검증은 사용자 몫.

왜: 앞의 두 커밋(입력 태그·프롬프트 v0.6)이 서버에 반영돼야 프론트 태그와 프롬프트가 맞물림.

트레이드오프: 계정에 동명 프로젝트 `blogsmith`(ref svhntrlvx…, ap-south-1)가 따로 있음 — 앱·문서가 쓰는 서울
`Blogsmith`에만 배포. 처음 받은 무효 publishable 키가 그쪽 것이었을 가능성.

## 2026-09-13 — 안전망: "Note:" 메모 줄 삭제 + 본문 매체명 잔존 UI 경고

무엇을: 렌더러 전처리 `clean()`에 `Note:` 줄 통째 삭제 추가(html·plain 공통, 근거 태그 제거와 합침).
`src/renderer/lint.ts` `findMediaInBody(article, media)` — 이번 생성에 쓴 출처 매체명(`extract`의 `site`)이
본문(하단 "출처:" 줄 제외)에 남으면 목록 반환 → App 결과 영역에 경고 표시. `lint.test.ts` 2케이스,
`renderer.test.ts`에 Note 삭제 1케이스 — 전체 18케이스. `npm test` 18/18, 빌드·린트 통과.

왜: 프롬프트 v0.6으로 원인은 막았지만 모델이 또 어길 수 있음(콘텐츠 스펙 10장 lint 영역). 20대 취업 원고의
"Note: 참고 매체로 하이도민, 비즈니스포스트 인용" 같은 줄은 네이버에 그대로 붙으면 치명적이라 코드로 막는다.

트레이드오프: 매체명은 지우지 않고 경고만 — "동아일보 취재에 응한 ○○ 국장은"처럼 문장에 박혀 있어 기계 치환 시
비문. 매체명 목록은 og:site_name 기준이라, 사이트명이 없어 도메인으로 폴백된 출처를 모델이 음역하면 못 잡는다.
Note 패턴은 영어 "Note:"만 — "참고:"는 정상 본문에도 쓰여 오탐 위험이 커서 제외.

## 2026-09-13 — 입력 태그를 [출처n: 매체명 날짜]로, extract가 og:site_name 매체명 반환, 프롬프트 v0.6 반영

무엇을: `extract`가 HTML을 직접 fetch해 `og:site_name`을 뽑아 `site`로 반환(없으면 도메인), 본문은
`extractFromHtml`로 추출. 프론트는 출처 라벨 `[주 출처] URL`/`[참고 N] URL` → `[출처n: 매체명 날짜]`(URL 제거,
출처1=주 출처). `prompts.ts` 공통 프롬프트·cause 블록·유저 프롬프트 라벨을 스펙 v0.6에 맞춤.
`prompts.test.ts`에 v0.6 규칙 존재 검사 추가.

검증: `npm test` 15/15, 빌드·린트 통과. og:site_name 실측 — donga 기사 "동아일보", hidomin "경북도민일보",
businesspost "비즈니스포스트". `siteName` 정규식은 속성 순서 2종·폴백을 node로 확인. 로컬 deno 부재로
`prompts.test.ts`는 미실행 — 같은 단언을 node로 prompts.ts를 import해 대신 확인. 재배포 전이라 실생성 검증은 아직.

왜: 매체명이 입력에 없어 모델이 hidomin.com을 "하이도민"으로 음역했고, "출처: ○○ 외" 한 줄을 쓰려면 이름이
필요했음. article-extractor v8의 `source`는 도메인(`getDomain`)만 줘서 og:site_name을 직접 파싱.

트레이드오프: HTML fetch를 라이브러리에서 코드로 가져와 리다이렉트·인코딩 처리가 라이브러리 기본 동작과
미세하게 달라질 수 있음(`res.url`로 최종 URL은 반영). og:site_name 없는 사이트는 여전히 도메인이 들어감.

## 2026-09-13 — 콘텐츠 스펙 v0.6: 출처 표기 규칙 충돌 해소 (본문 매체명·Note 메모 사고)

무엇을: `정보형-글-뼈대-프롬프트-정의.md` v0.5 → v0.6. 3.2 추적성은 입력 태그로 내부에서만, 수치 충돌 병기·단일
출처 수치 표기를 기관명 또는 "보도"로(매체명 금지). 3.6에 본문 출처 주체=기관·인물 한정, 언론사명 본문 금지,
하단 "출처:" 줄=마지막 줄, 원고 밖 메모("Note:") 금지, 3.6 > 3.2 우선순위 명시. 5.3·6장 프롬프트·self-check·
품질 원칙 #14·10장 lint 동기화. 코드(prompts.ts·입력 태그)는 다음 커밋.

왜: "20대 취업자 감소" 원고에서 참고 출처에만 있는 수치마다 "하이도민 보도에 따르면"이 붙고 하단에 "Note: 참고
매체로 하이도민, 비즈니스포스트 인용"이 찍힘. 모델이 규칙을 무시한 게 아니라 [사실·정직성]의 "추적 가능하게",
"○○ 기준 A, △△ 기준 B"와 3.2 "○○ 보도 기준"을 매체명 표기 신호로 읽고, 뒤에 나오는 3.6보다 우선한 것.

트레이드오프: 독자 입장에선 어느 매체가 어떤 수치를 말했는지 본문에서 알 수 없게 된다 — 정보형 가독성·자동생성 티
제거를 우선. 수치 충돌은 "보도마다 엇갈려요"로 뭉개질 수 있어 검수(10장 lint) 몫이 커진다.

## 2026-09-13 — 규칙 엔진을 서식 매핑 스펙 v0.2에 맞춤 (색·형광펜 제거, 결론부터 인용, 볼드·인용 상한)

무엇을: `네이버-서식-매핑-규칙엔진-스펙-v0.2.md` 추가 및 `src/renderer` 반영. 숫자 색 앵커·형광펜·시드 RNG 제거,
소제목 앞 `<hr>`(글 맨 앞 제외), 🔍 결론부터 섹션 본문 → blockquote(제목은 박스 밖), blockquote 전체 2곳·연속 금지
(초과·연속분은 일반 문단), `**` 섹션당 3개 초과분 볼드 해제, `(참고1)`·`[출처1: …]` 류 태그 제거(html·plain).
`palette.ts`에서 `accent`·`highlights` 삭제. 테스트는 색·형광펜 5케이스를 "본문 색 없음" 1케이스로 바꾸고
규칙별 6케이스 추가 — 15케이스. `npm test` 15/15, 빌드·린트 통과.

왜: 네이버 붙여넣기 생존 실측(28항목) 뒤 "생존 ≠ 채택" 편집 판단으로 서식 스펙을 확정. 정보형은 장식보다 위계 —
색·형광펜 남발은 저품질 통설 신호라 강조를 볼드로 일원화하고, 인용·볼드 개수를 코드로 상한 건다.

트레이드오프: 원고별 서식 변주(자동생성 티 감소 목적)가 사라져 모든 글이 같은 모양이 된다 — 스펙이 절제를 우선.
"연속 인용"은 사이에 소제목만 있어도 연속으로 보는 보수적 해석(사용자 확인). 설계문서 §4.1·README의
색·형광펜 서술은 아직 옛 내용으로 남아 있음 — 별도 정리 필요.

## 2026-09-11 — 굵기 문제 결론: span+font-weight:400 수정이 맞았음 (에디터 세션 상태 문제였음)

무엇을: 위 커밋(문단 span 감싸기) 이후에도 "전부 굵게" 재현되어 속성별 diff 진단(A~G, 대조군
포함)을 추가로 돌림 — 처음엔 대조군[A](스타일 0개)까지 똑같이 굵게 나와서 "네이버 블로그
기본 폰트가 원래 이렇게 두꺼운 것"으로 잠정 결론지었으나, 사용자가 네이버 포스팅 화면을
나갔다가 다시 들어와서 서식4를 재붙여넣기하니 정상(안 굵게) 적용됨을 확인.

결론: **span+font-weight:400 수정이 맞는 수정이었다.** "전부 굵게"의 실제 원인은 네이버 에디터가
이전 세션(테스트를 여러 번 반복하며 열어둔 상태)에서 굵게 토글이 걸려 있던 걸 새 붙여넣기에도
물려 썼던 것으로 추정 — 에디터를 새로 열면 그 상태가 초기화되어 우리 HTML의 `font-weight:400`이
정상 반영됨. 렌더러 코드는 이 커밋 상태(35abe35)에서 더 손댈 것 없음.

## 2026-09-11 — 문단도 span으로 감싸 굵기 명시 (네이버 기본 굵기 상속 방지)

무엇을: 문단·리스트 항목 텍스트를 `<p>`/`<li>`에 맨텍스트로 넣던 걸 `<span style="font-weight:400;...">`
로 감싸도록 변경. `palette.ts`의 `para`를 문자열에서 `{wrap, text}`로(헤딩과 같은 구조).
`renderer.test.ts`에 회귀 테스트 2개 추가 — 13케이스.

검증: `npm test` 13/13, 빌드·린트 통과. 실제 HTML 출력 확인 — 의도된 굵은 곳(헤딩 4·`**`마킹
1·표 헤더 2)만 `font-weight:700`, 그 외엔 전부 없음 — 우리 쪽 산출물은 처음부터 정상이었음.

왜: 사용자가 "표·인용은 정상인데 글자 전부 굵게 나온다" 제보. 렌더러 HTML 자체엔 문제 없었고
(직접 렌더링해 확인), 소제목(`<p><span>`)·표(`<td>` 자체 스타일)·인용(네이버가 별도 위젯으로
치환 추정)은 괜찮은데 **일반 문단만 `<span>` 없이 `<p>` 안에 맨텍스트로 들어가 있었음** — 네이버가
런(run) 단위 서식 정보가 없는 텍스트에 자체 기본 굵기를 씌우는 것으로 추정. 소제목과 같은
패턴(항상 `<span>`으로 감싸기)으로 통일해 우회.

트레이드오프: 이번에도 실측 확정이 아니라 관찰 기반 추정 — 네이버 파싱 내부를 볼 수 없어 매번
"만들고 → 사용자가 붙여넣어 확인" 사이클로 갈 수밖에 없다. 안 되면 다음은 body 전체를 감싸는
바깥 span 하나로 강제 상속을 끊는 방법 시도.

## 2026-09-11 — 헤딩 바로 다음 문단은 스페이서 제거

무엇을: 헤딩→그 섹션 첫 문단 전환엔 스페이서를 아예 안 넣도록 수정. 기존엔 1개(거의 안 보이지만
존재)였는데, 완전히 붙게. 문단→문단은 1개, (무엇이든)→헤딩은 2개 그대로. `renderer.test.ts`에
회귀 테스트 추가 — 11케이스.

검증: `npm test` 11/11, 빌드·린트 통과.

왜: 사용자가 실제 네이버 붙여넣기 스샷 보고 "헤딩과 첫 문단 사이는 간격 없어도 되는 거 아니냐"
확인 — 맞다고 판단, 스페이서 자체를 제거.

## 2026-09-11 — 네이버 margin 무시 확인 → 빈 문단 스페이서로 전환

무엇을: 진단 페이지(대조군/b/span color·font-size·background·font-weight/margin/h3, 10개 항목)를
만들어 네이버에 실제로 붙여넣어 확인. 결과: **span의 color·font-size·background-color, h3 스타일은
전부 살아남고, `<p>`/`<h3>`의 margin만 네이버가 무시**한다(자체 블록 간격으로 덮어씀). 이에 맞춰
`index.ts`를 CSS margin 의존에서 **실제 빈 문단(`<p>&nbsp;</p>`) 삽입** 방식으로 전환 — 문단 사이
1개, 섹션(헤딩) 앞은 2개. `palette.ts`의 모든 margin을 0으로, 헤딩 폰트는 23px·accent색으로
(진단에서 26~28px가 또렷하게 보였던 것 반영). 헤딩을 h3로 되돌릴 수도 있었지만(h3도 스타일은
살아남았음) p+span을 유지 — 네이버가 시맨틱 태그를 자체 위젯으로 바꿔치기할 여지를 피하기 위함.
`renderer.test.ts`에 스페이서 회귀 테스트 추가, 헤딩 색 변경에 맞춰 섹션 분리 마커 갱신 — 10케이스.

검증: `npm test` 10/10, 빌드·린트 통과. 네이버 재테스트는 사용자 몫(v2 테스트 페이지 재생성).

왜: 이전 두 번의 추측 기반 수정(h3→span, `<br><br>`)이 핵심 원인(margin 무시)을 못 맞혀서,
이번엔 항목별 진단 페이지로 먼저 실측하고 코드를 바꿈 — 설계문서 "네이버 실측으로 확인" 원칙.

## 2026-09-11 — 소제목을 h3 대신 p+span으로 (네이버가 h태그 정규화)

무엇을: 소제목 렌더링을 `<h3 style="...">` → `<p style="margin"><span style="font-size·color·weight">`
로 변경. `palette.ts`의 `heading`을 문자열에서 `{wrap, text}` 객체로. 테스트도 h3 검사 →
p+span 패턴 검사로 갱신(9케이스 그대로 통과).

검증: 실제 원고("2026 여수섬박람회")로 미리보기 vs 네이버 붙여넣기 스샷 비교 — 우리 미리보기는
소제목이 크고 진하게 나오는데, 네이버에 붙이면 굵은 본문과 구분이 안 될 만큼 밋밋해짐(여백도
축소). 색 강조 `<span>`은 앞서 잘 살았던 걸로 봐서, 네이버 에디터가 시맨틱 헤딩 태그(`<h1>`~`<h6>`)만
자기 스타일로 정규화하는 것으로 추정 — `<span>` 인라인 스타일 경로로 우회.

왜: 사용자 제보(네이버 붙여넣기 결과 스샷) — 소제목이 안 살아남음.

트레이드오프: 실측 추정이라 100% 확신은 아님 — 사용자가 다시 붙여넣어 확인 필요. 안 되면
다음 후보는 폰트 크기를 더 키우거나 밑줄·테두리 같은 다른 시각 신호 추가.

## 2026-09-11 — 문장 줄바꿈 원복 (문단·섹션 구분과 겹치던 문제)

무엇을: 문단 안 문장 사이 `<br><br>`(직전 커밋에서 넓힘) → `<br>` 한 번으로 원복. 문단 간격은
margin(26px)에게, 섹션 간격은 헤딩 margin(44px)에게만 맡긴다.

검증: 네이버 붙여넣기 스샷 — `<br><br>`가 문단 margin(26px)이랑 비슷한 크기가 돼서, 원래 한
문단(2문장)이 중간에 다른 문단인 것처럼 끊겨 보였음. 문장/문단/섹션 간격이 전부 비슷해 보여
계층이 사라지는 문제. `<br>` 하나로 되돌리니 문장은 붙어 보이고 문단·섹션만 확실히 떨어짐.
`npm test` 9/9, 빌드·린트 통과.

왜: 사용자가 "줄바꿈도 이상하다" 재제보 — 간격 확대(직전 커밋)가 방향은 맞았지만 문장 사이까지
넓힌 게 과했음.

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
