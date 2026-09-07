# 개발 일지

> 커밋마다 최상단에 항목을 추가한다. 형식: `## YYYY-MM-DD — <커밋 요약>` 아래 `무엇을` / `왜` / `트레이드오프`.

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
