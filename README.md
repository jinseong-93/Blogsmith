# Blogsmith

LLM 기반 정보형 블로그 원고 생성 + 서식 자동화 파이프라인. 개인 사용 / 포트폴리오용.

키워드 하나로 정보형 블로그 원고를 생성하고, 가독성 서식(색·형광펜·굵게·소제목·문단)을
규칙 엔진이 자동으로 입혀서, 네이버 블로그 에디터에 바로 붙여넣을 수 있는 상태로 만든다.

## 문서

- [설계문서](블로그-원고-자동생성-도구-설계문서.md) — 아키텍처·의사결정
- [정보형 글 뼈대 & 프롬프트 정의](정보형-글-뼈대-프롬프트-정의.md) — 생성 레이어(콘텐츠) 스펙
- [docs/architecture.md](docs/architecture.md) — 서버 구성 (인프라가 붙을 때마다 갱신)
- [DEVLOG.md](DEVLOG.md) — 개발 일지 (커밋마다 기록)

## 기술 스택

- 프론트: React 19 + TypeScript + Vite
- 서버: Supabase Edge Functions (Deno) — 크롤링·URL 본문 추출·LLM 호출·API 키 은닉
- DB/저장: Supabase (Postgres + Storage) — Phase 3부터
- 호스팅: Vercel
- LLM: Anthropic API

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm run build    # 타입체크 + 프로덕션 빌드
npm run lint     # oxlint
```

## 상태

Phase 0 진행 중 — 저장소·문서 뼈대. 진행 순서(Phase 0~4)는 설계문서 7장 로드맵 참조.

> 상세 README(설계 의도·트레이드오프 정리)는 Phase 1(관통 MVP) 완료 시 작성한다.
