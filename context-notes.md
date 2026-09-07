# 컨텍스트 노트

> 작업 중 내린 결정과 그 이유. 계속 추가. 최신 항목을 위로.

## 2026-09-07 — Phase 0

- **프로젝트명 = Blogsmith.** 폴더(`KJS/Blogsmith`), GitHub 저장소, `package.json` name(`blogsmith`)
  모두 통일. 기존 한국어 설계문서 파일명("블로그-원고-자동생성-도구-...")은 서술적 제목이라 그대로 둠.

- **Phase 1 범위에 이슈 소싱 포함.** 설계문서 5.4에 "초기엔 직접 입력·서버 없이 시작 가능"이란
  대안도 있었으나, 사용자가 "소싱 포함 관통"을 선택. → Phase 1부터 Supabase Edge Function 필요.
  단 Phase 1 안에서의 구현 순서는 소싱을 먼저 만들지 않고, 생성 레이어(1.3) 품질을 먼저 육안
  합격시킨 뒤 소싱을 앞단에 붙인다.

- **개발 일지 = 단일 파일 누적 (`DEVLOG.md`).** 커밋당 파일 1개 방식은 파일 수가 늘어 기각.
  최신 항목을 파일 최상단에 추가.

- **`docs/architecture.md`는 지금 스켈레톤만.** 인프라(Supabase, Vercel, DB)가 붙을 때마다
  해당 섹션을 코드와 같은 커밋에서 갱신. 배포 후 한 번에 쓰지 않는다 — 결정 시점에 바로 기록.

- **LLM 공급자 = Anthropic API.** 현재 수동 워크플로가 Claude 기반이라 승계. 추상화 레이어는
  두지 않는다 (교체 수요 없음, YAGNI).

- **린터 = oxlint.** create-vite 최신 스캐폴드 기본값. eslint로 바꾸지 않고 그대로 사용.

- **테스트 러너 미도입.** Phase 1의 규칙 엔진 self-check가 처음 필요해질 때 결정
  (assert 기반 최소 self-check 우선, 프레임워크는 필요할 때).

- **깨진 참조 정리.** `CLAUDE.md`가 `@.claude/skills/plan.md` 등을 가리켰으나 `.claude/` 디렉토리
  자체가 없어 스킬 목록 섹션과 헤더 주석의 `.claude/rules` 언급을 삭제. 필요해지면 그때 추가.

- **git 워크플로.** 논리적 변경마다 새 브랜치에서 커밋, `main` 직접 커밋 안 함. 저장소는 처음
  private, Phase 1(관통 MVP) 완료 시 public 전환.
