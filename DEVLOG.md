# 개발 일지

> 커밋마다 최상단에 항목을 추가한다. 형식: `## YYYY-MM-DD — <커밋 요약>` 아래 `무엇을` / `왜` / `트레이드오프`.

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
