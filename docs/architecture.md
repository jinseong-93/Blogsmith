# Blogsmith — 서버 구성 (architecture)

> 인프라가 붙을 때마다 해당 섹션을 갱신한다. 커밋 규칙: 서버 구성 변경은 코드와 같은 커밋에서 이 문서도 갱신.
> 최초 작성: 2026-09-07 (Phase 0)

---

## 1. 3계층 구조

```
[생성 레이어]   LLM (Anthropic API) — 무엇을 말할지 + 의미 구조만.
                출력: 스타일 없는 구조화 텍스트 (## 소제목, ** 강조만)
        ↓
[렌더 레이어]   규칙 엔진 (src/renderer) — 구조를 받아 결정론적으로 서식 HTML 변환.
                색·형광펜·H3·인용 등 "스킨"을 코드 규칙으로 입힘. 랜덤 변주도 여기서만.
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

- 호스팅: Vercel (GitHub push → 자동 빌드·배포). *Phase 2에서 연결 후 상세 기입.*
- 환경변수 위치: *Phase 2에서 기입 (프론트 = Vercel, 서버 시크릿 = Supabase).*

## 4. Edge Functions

*Phase 1에서 함수 추가할 때마다 기입.*

- Supabase 프로젝트: `Blogsmith` (ref `glrgrifahpayfdpiiemc`, region `ap-northeast-2` 서울)
- 함수 URL 형식: `https://glrgrifahpayfdpiiemc.supabase.co/functions/v1/<함수명>`
- 시크릿: `ANTHROPIC_API_KEY` (`supabase secrets set` — generate가 사용)
- CORS: `_shared/cors.ts` — 브라우저 직접 호출용. 현재 오리진 `*` (개인용). Vercel 도메인 확정 시 제한.
- 프론트 환경변수: `.env` (gitignore) `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. 함수는 raw `fetch`로 호출(supabase-js 미도입).

| 함수 | 역할 | 상태 |
|---|---|---|
| health | 배포·기동 확인용 (`verify_jwt=false`, import 0개) | 배포됨 2026-09-07 |
| extract | URL → 기사 본문 평문 추출 (`@extractus/article-extractor`, `verify_jwt=true`) | 배포됨 2026-09-07 |
| source | 뉴스/트렌드 → 키워드 5개 + 근거 URL + 본문 | 예정 |
| generate | 키워드+제목+의도유형+출처본문 → 원고. `claude-sonnet-5` 호출, `verify_jwt=true` | 배포됨 2026-09-07 (Anthropic 결제수단 미등록 → 실호출 대기) |
| _shared | `prompts.ts` — 공통 시스템 프롬프트 + 의도 유형 6종 블록 조립 | prompts.ts 완료 / classify 예정 |

## 5. 데이터 모델 (Supabase / Postgres)

*Phase 3에서 스키마 확정 시 기입. 설계문서 6장과 동기화.*

- 후보 테이블: `articles`, `publish_history`, `keywords`, `source_urls`

## 6. 범위 밖

- 이미지 자동 삽입 = 네이버 세션 업로드 필요 → CORS·세션 때문에 브라우저 확장에서만 가능. 별도 프로젝트.
- 멀티계정·예약·연속 발행 = 네이버 약관 위반 영역. 하지 않음.
