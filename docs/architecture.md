# Blogsmith — 서버 구성 (architecture)

> 인프라가 붙을 때마다 해당 섹션을 갱신한다. 커밋 규칙: 서버 구성 변경은 코드와 같은 커밋에서 이 문서도 갱신.
> 최초 작성: 2026-09-07 (Phase 0)

---

## 1. 3계층 구조

```
[생성 레이어]   LLM (Anthropic API) — 무엇을 말할지 + 의미 구조만.
                출력: 스타일 없는 구조화 텍스트 (## 소제목, ** 강조만)
        ↓
[렌더 레이어]   규칙 엔진 (src/renderer) — 구조를 받아 결정론적으로 서식 HTML 변환. [1.6 완료]
                `renderToHtml(article)`: 서식 매핑 스펙 v0.2 규격. ##→큰 볼드 span + 앞에 <hr>,
                **→b(섹션당 ≤3), 🔍 결론부터 본문→인용 블록(`<p><span>`, blockquote 태그는 네이버가
                자기 위젯으로 바꿔치기해서 안 씀 — 2026-09-18 실측, 인용 전체 ≤2·연속 금지), 표/리스트,
                근거 태그(참고1 등)·"Note:" 메모 줄 제거. 색은 소제목 1색만, 형광펜·색 앵커 없음. 전부 인라인 style
                (네이버가 class·<style> 제거). 장르 프리셋 `palette.ts`(정보형=파랑 계열).
                `lint.ts` `findMediaInBody`: 본문(하단 "출처:" 줄 제외)에 남은 출처 매체명 → UI 경고만(자동 치환 없음).
        ↓
[클립보드 레이어]  완성 HTML을 text/html + text/plain 으로 클립보드에 얹기.
                미리보기 요소의 copy 이벤트를 가로챈다. (네이버 커스텀 MIME 불필요 — 실측 확인)
```

## 2. 현재 결정

- **클라이언트는 외부를 직접 호출하지 않는다.** 크롤링·URL 본문 추출·LLM 호출은 전부 서버(Edge Function) 경유.
  - 이유: 브라우저에서 남의 사이트 fetch → CORS 차단. LLM 키를 브라우저에 두면 개발자도구로 노출.
- **LLM 공급자 = Anthropic API.** 현재 수동 워크플로가 Claude 기반이라 그대로 승계.
- **패키지 매니저 = npm.** 런타임은 프론트 Node/Vite, Edge Functions는 Deno.

## 3. 배포 구성

- 호스팅: Vercel — `https://blogsmith-amber.vercel.app` (GitHub `main` push → 자동 빌드·배포, 2026-09-16 연결).
- 환경변수: Vercel에 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`만(프론트, Production+Preview).
  Anthropic 키·`SUPABASE_SERVICE_ROLE_KEY`는 Vercel에 두지 않는다 — Supabase Edge Function 쪽에만
  존재(전자는 `supabase secrets set`, 후자는 플랫폼이 함수마다 자동 주입).

## 4. Edge Functions

*Phase 1에서 함수 추가할 때마다 기입.*

- Supabase 프로젝트: `Blogsmith` (ref `glrgrifahpayfdpiiemc`, region `ap-northeast-2` 서울)
- 함수 URL 형식: `https://glrgrifahpayfdpiiemc.supabase.co/functions/v1/<함수명>`
- 시크릿: `ANTHROPIC_API_KEY` (`supabase secrets set` — generate가 사용), `NCP_CLIENT_ID`/`NCP_CLIENT_SECRET`
  (NAVER API HUB — source의 2차 재선정이 사용, 2026-09-17. 2026-10-26 뉴스·웹문서 검색 API 추가 등록 — 에버그린 출처),
  `NAVER_AD_API_KEY`/`NAVER_AD_SECRET`/`NAVER_AD_CUSTOMER_ID` (네이버 검색광고 키워드도구 — source의 에버그린 추천, 2026-10-26)
- CORS(2026-09-16 제한): `_shared/cors.ts` `corsHeaders(req)` — 운영 도메인(`https://blogsmith-amber.vercel.app`)
  + `http://localhost:*`만 허용, Origin 헤더를 반사(reflect)해 둘 다 통과시킨다(고정 문자열로는 두 오리진을
  동시에 못 담아서). `json` 헬퍼를 각 함수 핸들러 안으로 옮겨 요청마다 계산 — 실제 보안 경계는 CORS가
  아니라 `requireUser`/`requireWriter`의 JWT·`can_write` 검증(Bearer 토큰은 동일 출처 정책으로 어차피
  다른 사이트 JS가 못 읽음), CORS는 위생 차원.
- 프론트 환경변수: `.env.local` (gitignore) `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. 함수는 raw `fetch`로 호출.
  DB·로그인은 `@supabase/supabase-js`(`src/supabase.ts`) — 2026-09-14 도입.
- 인증: Supabase Auth **카카오** provider(닉네임만, "Allow users without an email"). OAuth 콜백 `https://glrgrifahpayfdpiiemc.supabase.co/auth/v1/callback`,
  로그인 후 `window.location.origin`으로 복귀 → Site URL·Redirect URLs에 등록 필요. Vercel 배포(2026-09-16, `https://blogsmith-amber.vercel.app`)
  후 Site URL을 그 도메인으로, Redirect URLs에 그 도메인 + `http://localhost:*`(로컬 개발용) 등록.
  앱은 로그인 필수(UI 게이트).
- **함수 인증(2026-09-14)**: health 외 함수 전부(현재 6개 — 2026-11-06 polish 추가)가 `_shared/auth.ts` `requireUser`로 **사용자 JWT만** 통과(프로젝트 JWKS ES256,
  issuer `…/auth/v1`, aud `authenticated`, `jose`). 게이트웨이 `verify_jwt=true`는 publishable 키도 통과시켜서 함수 안에서 재검사.
  프론트 `callFn`은 세션 `access_token`을 Bearer로 보낸다. 실측: publishable 키·키 없음·위조 JWT 모두 401.
- **접근 제어(2026-09-16)**: Vercel 공개 배포 후 추가 — `requireUser`가 이제 `{userId}`를 반환하고, 5개 함수가
  `_shared/access.ts`로 한 번 더 게이트한다. `requireWriter`(extract·titles·related·generate) = `profiles.can_write`
  아니면 403. `checkSearchLimit`(source) = `can_write`면 무제한, 아니면 KST 기준 하루 5회 넘으면 429. 둘 다
  `SUPABASE_SERVICE_ROLE_KEY`로 `profiles`를 직접 읽고 쓴다(클라이언트는 컬럼 grant가 없어 이 컬럼들에 못 씀).
  새 계정 승인 = Supabase 대시보드 Table Editor → `profiles.can_write`을 `true`로 수동 변경(승인 요청·알림 흐름은
  범위 밖).
- **소싱 고도화 — NAVER API HUB 연동(2026-09-17)**: `source`가 1차 LLM 호출로 후보 8개(기존 5개에서
  확장)를 뽑은 뒤, `_shared/naver.ts`로 후보별 블로그 검색 `total`(경쟁도)·검색어트렌드 방향(최근 30일
  자기 시계열 상승/하락/평이 — 트렌드 API가 요청 한 번에 최대 5개 그룹만 절대 비교 가능해서 후보
  8개를 절대 비교할 순 없음. context-notes.md 참고)을 조회하고, 이 실측 데이터를 2차 Haiku 호출에
  같이 넣어 최종 5개를 재선정한다. NCP 시크릿 미설정·API 장애 시엔 재선정을 건너뛰고 1차 후보 상위
  5개를 그대로 반환(기능 자체는 안 죽음). 엔드포인트: `GET .../search/v1/blog`,
  `POST .../search-trend/v1/search` (base `https://naverapihub.apigw.ntruss.com`, 헤더
  `X-NCP-APIGW-API-KEY-ID`/`X-NCP-APIGW-API-KEY`).

| 함수 | 역할 | 상태 |
|---|---|---|
| health | 배포·기동 확인용 (`verify_jwt=false`, import 0개) | 배포됨 2026-09-07 |
| extract | URL → 기사 본문 평문 추출 + 매체명 `site`(`og:site_name`, 없으면 도메인). HTML은 직접 fetch → `extractFromHtml`(`@extractus/article-extractor`), `verify_jwt=true` | 배포됨 2026-09-07 · `site` 추가 재배포 2026-09-13 |
| source | 동아일보·경향신문·매일경제 RSS 3곳(`FEEDS`, 병렬 수집·개별 실패 허용) → **Haiku 4.5**로 키워드
  후보 8개(유입 등급 A/B/C·주 출처 URL·의도 유형) → NAVER API HUB(블로그 경쟁도·검색어트렌드) 실측 →
  **Haiku 4.5** 2차 호출로 최종 5개 재선정. 스펙 v0.3 §2(유입 공식·등급·롱테일). `verify_jwt=true`.
  ~10~13초·~$0.02(2차 호출 포함) | 배포됨 2026-09-09 · NAVER API HUB 재선정 추가 2026-09-17 ·
  RSS 3개 언론사로 확장 2026-09-18 · 섹션 피드 추가 2026-09-29 ·
  `seed` 분기(에버그린 추천 — 검색광고 키워드도구 연관어·월간 검색수 → 출처 첨부, `source/evergreen.ts`. 2026-11-12 후보 심사 Haiku 1회 추가) 2026-10-26 ·
  `suggest_seeds` 분기(시드 추천 — Haiku 4.5 + 키워드도구 실측 검증, `source/seeds.ts`) 2026-10-27 ·
  최종 5개 카테고리 섞기 2026-11-03~04 → 2026-11-06 폐기(`mix.ts` 삭제), 일상 생활정보 우선 프롬프트(소싱 스펙 v0.12) · 피드 비율 경제 15→5·건강 15→30, 2차 정책·속보형 제외(v0.12.1) |
| related | 키워드 → `web_search_20250305`(basic, 1회)로 같은 주제 언론사·공공기관 기사 URL 최대 2개. 개인 블로그·카페·지식인·위키 도메인은 코드에서 차단. 상시 검색형 키워드(`isEvergreenKeyword` 또는 body `evergreen: true` — 에버그린 추천에서 고른 키워드, 2026-11-12)면 공공기관 안내 페이지 우선(없으면 제조사·협회 공식 안내, 2026-11-12). 제품 추천·비교·리뷰 사이트와 홍보성 기사 제외(2026-12-16)·최근 2주 규칙 제외(`related/prompt.ts`, 2026-11-06). **Haiku 4.5**, `verify_jwt=true`. ~6초·~$0.023 | 배포됨 2026-09-09 |
| titles | 키워드+출처본문(앞 2000자) → 네이버 노출용 정보형 제목 3개(`evergreen: true`면 이벤트·브랜드 제외 규칙 추가, `titles/prompt.ts`). **Haiku 4.5**, `verify_jwt=true`. ~4초·~$0.001 | 배포됨 2026-09-09 |
| generate | 키워드+제목+의도유형+출처본문 → 원고 + 카드 JSON(`_shared/cards.ts`) + 카테고리 추천(`_shared/category.ts`). **`claude-sonnet-5`**(품질 게이트), `verify_jwt=true`. 출처본문은 프론트가 주 출처+참고 URL 최대 3개를 `[출처n: 매체명 날짜]` 태그(출처1=주 출처, 스펙 v0.6 3.2)로 합쳐 전달. ~40초·~$0.044 | 배포됨 2026-09-08 (관통 확인 완료) · 프롬프트 v0.9까지 재배포(카드 v0.7·가독성+태그 v0.8·카테고리 추천 v0.9, 2026-09-16) · 이후 v0.21(2026-10-22)까지 버전마다 재배포 — 이력은 생성 스펙 변경 이력 |
| polish | 작성 화면이 보낸 경고 문장(45자 넘는 문장·쉼표로 이은 결론, 최대 15개) → 사실·숫자 그대로 짧은 문장 1~3개로(활용 맞춤법·꼬리 문장 금지 규칙). 원고 전체는 받지 않는다. 결과는 프론트(`src/renderer/polish.ts`)가 숫자·볼드 수·45자 이하·분량을 다시 검사해 통과한 것만 끼워 넣는다. **Sonnet 5**(2026-12-21, 전엔 Haiku 4.5 — 나누다 맞춤법을 틀림), `verify_jwt=true`·`requireWriter` | 2026-11-06 추가(배포 필요) |
| _shared | `prompts.ts`(공통+의도 6종 조립 + `INTENT_GUIDE` 분류 가이드) / `cors.ts`(브라우저 호출) /
  `naver.ts`(NAVER API HUB 블로그 검색·검색어트렌드 + 검색광고 키워드도구·뉴스/웹문서 출처 찾기) / `auth.ts`·`access.ts`(JWT·`can_write`·하루 횟수) /
  `cards.ts`(카드 JSON 계약) / `category.ts`(카테고리 줄 분리) / `hosts.ts`(차단 도메인, source·related 공유) / `usage.ts`(토큰 사용량 로그) | 완료 |

**소싱(discovery) 방식**: "지금 뭐가 화제인가"는 쿼리가 아니라 피드가 필요 →
동아일보·경향신문·매일경제의 종합+경제·사회·건강 섹션 RSS 9개(`FEEDS`, 피드별 상한 10~15건, URL
중복 제거, 2026-09-29) 병렬 수집 + 툴 없는 Haiku 단일 호출.
LLM은 근거 기사 번호만 반환하고 코드가 피드 URL로 복원(범위 밖 번호는 버림, 환각 차단). 피드 하나가 실패해도 나머지로 계속 진행하고
전부 실패할 때만 에러(2026-09-18, 소싱 다양화). 후보 언론사 선정 기준은 ① URL이 깔끔해서 `extract`가
안정적으로 뜯을 수 있는가 ② 피드 자체에 "AI 학습·활용 금지" 문구가 없는가(있으면 제외) — 한겨레·
연합뉴스는 이 문구가 있어 실측 후 제외.
- web_search 서버 툴을 discovery(넓은 탐색 5회)에 쓰면 Edge 한도 초과(60~152초 `WORKER_RESOURCE_LIMIT`)·$0.26 → discovery엔 부적합.
- 네이버 뉴스 RSS·실검 폐지. 네이버 검색 API는 2024년부터 신규 앱에 미개방(401 Scope Invalid).
- 여러 언론사 RSS 병합으로 참고 기사를 찾는 시도 → 피드끼리 같은 사건 겹침이 드물어 `refs` 거의 빈 배열, 폐기
  (이건 "참고 기사 매칭" 목적이었고, 지금의 후보 풀 확장과는 다른 시도였음).

**참고 출처(related) 방식**: 정해진 키워드 하나로 좁게 web_search 1회 → 16초·$0.13로 Edge 한도 안에서 동작.
구글 뉴스 RSS 검색은 결과는 좋으나 URL이 `news.google.com` 리다이렉트(protobuf 토큰)라 해석 불가로 미채택.

**다중 출처 조립**: 프론트가 주 출처 1 + 참고 최대 2개를 각각 `extract`(url별 캐시) 후
`[출처n: 매체명 날짜]` 태그(출처1=주 출처, 매체명=`extract`의 `site`)로 이어붙여 `generate`의 `source_text` 하나로 전달.

## 5. 데이터 모델 (Supabase / Postgres)

- 마이그레이션: `20260914000000_profiles_articles.sql`(최초) → `20260915000000_articles_cards.sql`(`cards jsonb`)
  → `20260916000000_articles_delete_policy.sql`(delete 정책) → `20260916010000_articles_category.sql`(`category`).
  전부 `supabase db push --linked`로 적용.
- 접근: 프론트가 publishable 키 + 카카오 로그인 세션으로 직접 조회·저장. **RLS로 본인 행만** (비로그인 select는 빈 배열,
  insert는 401 — 적용 후 curl로 확인).

| 테이블 | 컬럼 | 권한 |
|---|---|---|
| `profiles` | `id`(= auth.users.id), `nickname`(1~20자), `created_at`, `updated_at` | 본인 select · `nickname` 컬럼만 update. 행 생성은 `auth.users` insert 트리거 `handle_new_user`(카카오 닉네임 `raw_user_meta_data.name`, 없으면 '사용자') |
| `articles` | `id`, `user_id`(default auth.uid()), `keyword`, `title`, `body`(원고 원문), `intent_type`, `source_urls text[]`, `model`, `input_tokens`, `output_tokens`, `cost_usd`(생성 시점 추정치), `cards jsonb`(카드 이미지 데이터, nullable), `category`(추천 네이버 블로그 카테고리, nullable), `created_at` | 본인 select · insert · delete(2026-09-16, 웹사이트 디자인 적용 G). update 권한 없음 |

- 설계 후보였던 `publish_history`·`keywords`·`source_urls` 별도 테이블은 보류 — 저장·재열람 범위엔 `articles` 컬럼으로 충분.
  발행 이력·키워드 중복 방지가 필요해질 때 분리.

## 6. 범위 밖

- 이미지 자동 삽입 = 네이버 세션 업로드 필요 → CORS·세션 때문에 브라우저 확장에서만 가능. 별도 프로젝트.
- 멀티계정·예약·연속 발행 = 네이버 약관 위반 영역. 하지 않음.
