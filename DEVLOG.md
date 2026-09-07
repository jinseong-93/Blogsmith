# 개발 일지

> 커밋마다 최상단에 항목을 추가한다. 형식: `## YYYY-MM-DD — <커밋 요약>` 아래 `무엇을` / `왜` / `트레이드오프`.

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
