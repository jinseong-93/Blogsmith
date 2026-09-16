repo: jinseong-93/Blogsmith
branch: main

## Last sync

date: 2026-09-15T11:55:37Z

### Updated in this project

- Read the app shell, writer flow, renderer, cards, login and mypage to ground the design
- Two layout directions for 작성 화면 (3열 작업대 / 판면 2열)
- 서식 미리보기 lifted verbatim from renderer/palette.ts (heading/quote/table/placeholder styles)
- 카드 2종 shown as the existing blue #1a73c2 ThumbnailCard/DataCard at 760px

## Screen map

| Screen | Repo files |
| --- | --- |
| 작성 화면 (1a, 1b) | src/App.tsx, src/App.css, src/intents.ts |
| 서식 미리보기 | src/renderer/index.ts, src/renderer/palette.ts, src/components/ArticleView.tsx |
| 붙여넣기 전 확인 경고 | src/renderer/lint.ts |
| 카드 이미지 2장 | src/components/cards/ThumbnailCard.tsx, src/components/cards/DataCard.tsx |
| 로그인 (1c) | src/components/Login.tsx |
| 마이페이지 (1c) | src/components/MyPage.tsx, src/db.ts |
