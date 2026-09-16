# Handoff: Blogsmith 웹 화면 (작성 · 마이페이지 · 랜딩)

## Overview

Blogsmith(키워드 추천 → 기사 URL → 원고 생성 → 네이버 서식 → 카드 이미지)의 웹 화면 디자인입니다.
대상 저장소: `jinseong-93/Blogsmith` (Vite + React + TS, Supabase Edge Functions, 카카오 로그인).
기존 기능·플로우는 그대로 두고 **화면(레이아웃·타이포·색·상태)만** 이 디자인으로 교체하는 작업입니다.

## About the Design Files

이 묶음의 HTML은 **디자인 참조**입니다 — 의도한 모양과 동작을 보여주는 프로토타입이고, 그대로 복사해 넣을 프로덕션 코드가 아닙니다.
해야 할 일은 이 디자인을 **대상 저장소의 기존 환경(React + TS, 인라인/전역 CSS, `src/App.css`)에 맞춰 다시 구현**하는 것입니다.
기존 컴포넌트 구조(`App.tsx`의 `Writer`/`App`, `components/ArticleView.tsx`, `Login.tsx`, `MyPage.tsx`, `components/cards/*`, `renderer/*`)를 유지하고 마크업·스타일만 바꾸는 방향을 권합니다.

중요: **`src/renderer/`와 `src/components/cards/`의 출력 스타일은 바꾸지 마세요.** 네이버에 붙여넣는 결과물이라 이 디자인에서도 렌더러/카드의 실제 값(파랑 `#1a73c2` 계열)을 그대로 썼습니다. 앱 크롬(Classical 지면 톤)과 원고 판면(렌더러 색)은 의도적으로 다른 두 세계입니다.

## Fidelity

**High-fidelity.** 색·타이포·간격·상태가 최종 값입니다. 다만 데스크톱 폭 1380px 기준으로만 그렸고, 모바일은 범위 밖입니다(요청 기준: 웹사이트용).

## Design System

Classical (편집·서적 톤). 인라인 스타일로 리터럴 값을 박아 뒀지만, 구현 시에는 CSS 변수로 올려 쓰길 권합니다.

### Colors

| 역할 | 값 |
| --- | --- |
| 지면(bg) | `#f3f2f2` |
| 보조 면(surface) | `#eae9e9` |
| 본문 텍스트 | `#201f1d` |
| 헤더/다크 지면 | `#201f1d` (텍스트 `#f3f2f2`) |
| 악센트(금) | `#b68235` |
| 악센트 · 본문 크기 텍스트용 | `#7d5411` (accent-700) |
| 악센트 · 다크 지면 위 | `#e1ad66` (accent-400) |
| 헤어라인 divider | `rgba(32,31,29,.16)` (표 내부 행 구분 `rgba(32,31,29,.1)`) |
| 악센트 틴트(선택/호버 배경) | `rgba(182,130,53,.06 ~ .12)` |
| 카카오 | 배경 `#fee500`, 테두리 `#d9c400`, 텍스트 `#191919` |
| 원고 판면(렌더러) | 소제목·강조 `#1a73c2`, 인용 배경 `#f6f9fc`, 자리표시자 배경 `#eef5fc`, 표 테두리 `#d0dae5`, 표 헤더 `#f2f6fb`, 구분선 `#e0e0e0`, 텍스트 `#1b1b1b` |
| 카드 이미지 | 파랑 `#1a73c2`, 옅은 파랑 `#eef5fc`, 막대 트랙 `#eef1f5`, 전구 노랑 `#f5b301` |

원칙: 색은 **선(테두리·밑줄·좌측 3px 바)으로만** 쓰고, 큰 면적 채우기는 쓰지 않습니다. 버튼은 채우지 않고 1px 악센트 테두리 + 아주 옅은 틴트.

### Typography

- 제목: `'Cormorant Garamond', 'Noto Serif KR', serif` — weight 400(큰 디스플레이) / 600(인터페이스 제목)
- 본문: `'Lora', 'Noto Serif KR', serif` — weight 400
- 숫자·URL·기술 문자열: `'IBM Plex Mono', monospace` + `font-variant-numeric: tabular-nums`
- 원고 판면과 카드 안쪽만 `'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif` (네이버 본문과 같게)
- Google Fonts: `Cormorant+Garamond:wght@400;600`, `Lora:ital,wght@0,400;0,600;1,400`, `Noto+Serif+KR:wght@400;600`, `IBM+Plex+Mono:wght@400;600`
- 한글은 **모든 본문 블록에 `word-break: keep-all`** 필수 (없으면 단어 중간에서 끊깁니다)
- 크기 기준: 화면 제목 30px / 섹션 제목 26~28px / 리스트 항목 제목 16~19px / 본문 13.5~15px / 라벨 12px / 키커 10.5~11px(letter-spacing .14em, uppercase) / 메타 monospace 11.5~12.5px

### Spacing & shape

- 라운드: 4px (카드 이미지 안쪽만 20px — 기존 컴포넌트 값)
- 패딩: 화면 여백 26px, 헤더 20px 30px, 카드/박스 13~22px
- 그림자: 모달만 `0 12px 32px rgba(45,43,43,.22)`. 그 외 없음(테두리로 해결)
- 구조는 CSS Grid: 작성/마이페이지 모두 `grid-template-columns: <좌측 고정> minmax(0,1fr)`

### Interaction states

- 버튼 hover: 악센트 틴트 `rgba(182,130,53,.12)`, active `.22`
- 포커스: `:focus-visible { outline: 2px solid #b68235; outline-offset: 2px }` (브라우저 기본 파란 링 금지)
- disabled: `opacity: .45`, `cursor: not-allowed`
- 표 행 hover: `rgba(182,130,53,.06)` + 그 행에서만 "삭제" 링크 표시

## Screens / Views

### 1. 랜딩 (비로그인 진입) — `4a`

- **목적**: 서비스 소개 + 카카오 로그인 유도.
- **레이아웃**: 위에서 아래로 4블록.
  1. 다크 지면(`#201f1d`, 아래 패딩 64px): 상단 바(브랜드 28px Cormorant, 우측 텍스트 링크 2개 + "카카오로 시작" 금색 아웃라인 버튼) → 히어로 그리드 `1.1fr / .9fr`, gap 52px, padding 64px 44px.
     - 키커 11px/letter-spacing .18em/`#e1ad66`, h1 62px/line-height 1.06/`#f3f2f2`(3줄, `<br>`로 끊음), 본문 16.5px/1.9/`rgba(243,242,242,.72)`/max-width 44ch/justify, CTA(금 아웃라인 + `rgba(225,173,102,.12)`) + 옆에 12.5px 보조 문구.
     - 오른쪽: 스크린샷 자리 — 6px 매트 + 1px outline, 높이 360px, 사선 스트라이프 플레이스홀더. **여기에 작성 화면 실제 스크린샷(1380×900)을 넣으세요.**
  2. 지면(`#f3f2f2`): 4열 공정(01~04), 열 사이 1px 헤어라인, 각 열 padding 34px 26px. 번호(monospace 13px 금) / 제목 20px / 설명 13.5px/1.75.
  3. 2열(1fr/1fr, gap 48px, padding 44px): 왼쪽 "붙여넣기 전에 걸러주는 것" 3항목(각 항목 위 헤어라인 + monospace 번호), 오른쪽은 실제 서식 판면 축소 샘플(흰 배경 + 8px 매트).
  4. 닫는 CTA: `#eae9e9` 지면, 좌측 제목 32px + 설명, 우측 금 아웃라인 버튼 17px.

### 2. 로그인 — `1c` 좌측 패널

- 중앙 정렬, 지면 `#eae9e9`, padding 58px 36px.
- 키커 "로그인" → 브랜드 34px Cormorant → 설명 14px/1.8 max-width 30ch(문구: "키워드 하나로 정보형 블로그 원고를 만들고, 네이버에 바로 붙여넣으세요. 닉네임만 받고 이메일은 쓰지 않아요.") → 카카오 버튼(`#fee500`, 1px `#d9c400`, 텍스트 `#191919`, 좌측 16px 원형 심볼 자리) → 11.5px 보조 문구.
- 카카오 심볼은 플레이스홀더(검은 원)입니다. 실제 구현 시 카카오 로그인 버튼 가이드의 공식 에셋을 쓰세요.

### 3. 작성 화면 — `1b` (확정안)

가장 중요한 화면. 구조:

- **다크 상단 바** (`#201f1d`, padding 20px 30px 14px): 브랜드 27px + 보조 문구 12px `rgba(243,242,242,.6)` · 우측에 닉네임, "마이페이지"(`#e1ad66` + 밑줄 `rgba(225,173,102,.5)`), "로그아웃".
- **가로 공정 바** (`#f3f2f2`, 4등분, 열 사이 헤어라인): 각 칸 `01 키워드 — <값>` 형태. 현재 단계 칸만 `rgba(182,130,53,.1)` 배경 + 하단 2px `#b68235`(margin-bottom:-1px로 경계선과 겹침), 제목은 Cormorant 600 13.5px.
- **본문 그리드**: `440px minmax(0,1fr)`, 좌측 `#f3f2f2`, 우측 `#eae9e9`.
- **좌측 "원고 지시서"** (padding 26px, gap 18px):
  - h2 30px Cormorant 400 → 설명 14px/1.7 justify.
  - 완료 단계는 **한 줄 요약**으로 접힘: 위 1px 헤어라인 + monospace 번호(11px) + 제목 16px Cormorant 600 + 보조 12px + 우측 "바꾸기" 밑줄 텍스트 버튼.
  - 03 제목: 확정 제목은 좌측 3px `#b68235` 바 + 17px/1.5, 후보는 들여쓰기 13px `rgba(32,31,29,.5)`.
  - 04 생성: "다시 생성"(금 아웃라인 + 틴트) / "새 원고"(중성 아웃라인) 2버튼 flex + 아래 monospace 메타(모델 · in/out 토큰 · 비용 · 세션 누적).
  - 맨 아래 경고 박스: 1px `#b68235` + 좌측 3px, 배경 `rgba(182,130,53,.08)`, 제목 "붙여넣기 전 확인 N", 본문 12.5px/1.6 (매체명 잔존, 카드에만 있는 숫자).
- **우측 판면 영역** (padding 26px 30px, gap 22px):
  - 툴바 줄: 키커 "네이버에 붙일 판면" + 늘어나는 헤어라인 + "서식째 복사"(금 아웃라인) + "원문 보기"(중성).
  - 판면: 흰 배경 + **8px `#f3f2f2` 매트 + 1px outline**(plate), padding 34px 44px. 안쪽은 렌더러 출력 그대로(아래 "원고 판면 스펙").
  - 카드 줄: 키커 "카드 이미지 2장 · 760×400" + "PNG 2장 저장".
  - 카드 2장: 각각 6px 매트 + outline, 높이 255px/overflow hidden 안에 **760px 원본을 `transform: scale(.5)`**. 실제 구현은 기존 `ThumbnailCard`/`DataCard`를 그대로 쓰고 축소만 하세요.
  - 캡션: monospace 11.5px `rgba(32,31,29,.5)`.

#### 상태 — 첫 진입 `3a`

- 공정 바는 01만 활성, 나머지 회색(`rgba(32,31,29,.45)`).
- 좌측 지시서는 빈 입력 3개(키워드/주 출처 URL/제목) + **비활성 "원고 생성"**(opacity .45) + 이유 한 줄("키워드 · 주 출처 · 제목이 채워지면 열립니다").
- 우측이 키워드 추천 판: 분야 입력 + "키워드 추천받기"(금 아웃라인, 38px 높이) → 키커 "오늘 뽑힌 키워드 5" + 우측 monospace 비용 → 첫 카드는 크게(등급 뱃지 A/B/C, 키워드 19px, 의도 태그, 이유 13.5px, 근거 URL monospace, "이 키워드 쓰기 →") + 나머지는 한 줄 카드(쓰기 →).
- 등급 뱃지: A는 `#7d5411` 글자 + `#b68235` 1px, B·C는 중성 `rgba(32,31,29,.55)` + `rgba(32,31,29,.2)`.

#### 상태 — 제목 추천 `4b`

- 공정 바 03 활성. 좌측 제목 칸은 **1px dashed `#b68235`** + `rgba(182,130,53,.06)` 배경(입력 대기), 생성 버튼은 비활성 + "제목을 고르면 열려요".
- 우측: 키커 "네이버 노출용 제목 3안" + "다시 뽑기" → 카드 3장(라디오 + 제목 24px Cormorant 400 + monospace 메타 3개: 글자수 · 키워드 위치 · 어투). 선택 카드만 1px `#b68235`, 라디오는 `box-shadow: inset 0 0 0 3px #f3f2f2, inset 0 0 0 9px #b68235`로 채운 점.
- 하단 설명 박스: "무엇을 보고 뽑았나" — 키워드 + 주 출처 본문 앞 2000자 + 의도 유형 근거.

#### 상태 — 생성 중 / 실패 `3b`

- 좌측 지시서는 그대로 두고 생성 버튼만 "원고 생성 중…" 비활성 + "창을 닫으면 결과가 사라져요. 보통 30~60초".
- 우측 판면 자리에 **공정 로그**: 행마다 상태 글리프(`✓` `#7d5411` / `●` `#b68235` / `○` `rgba(32,31,29,.3)`) + 설명 14.5px + 우측 소요시간 monospace. 진행 중 행만 Cormorant 600. 아래 2px 트랙(`rgba(32,31,29,.12)`) + `#b68235` 진행 바.
- 실패: 같은 자리에 1px `#7d5411` + 좌측 3px 박스 — 제목 17px, 원인 문장(예: `generate 502`), 제외된 URL monospace, 버튼 2개("다시 생성" 금 / "참고 URL 없이 생성" 중성). **지시서 입력은 절대 지우지 않습니다.**

### 4. 마이페이지 — `2a`

- 다크 상단 바(마이페이지 활성) → **가로 요약 4칸**(저장된 원고 12편 / 이번 달 4편 / 누적 생성 비용 $0.4128 / 마지막 저장 일시): 키커 10.5px + 값 21px monospace tabular.
- 그리드 `320px minmax(0,1fr)`.
- 좌측 "계정": 닉네임 입력 + "저장"(금 아웃라인) + 안내 → 헤어라인 → "연결"(카카오 노란 점 + "카카오 계정 연결됨" + 안내) → 헤어라인 → "의도 유형별" 4행(행마다 아래 헤어라인, 우측 숫자 monospace) → 맨 아래 "새 원고 작성 →"(금 아웃라인 블록).
- 우측 "내 원고": 제목 28px + 헤어라인 + 필터 칩 3개(전체/카드 있는 것/이번 달 — 선택만 금 테두리) + 검색 입력 180px.
- 표는 `#f3f2f2` 면 + 1px 테두리 안에: 헤더는 키커 스타일 10.5px uppercase + 하단 1px `rgba(32,31,29,.3)`. 열 = 키워드·제목 / 카드 수 / 비용 / 저장 시각 / 액션.
  - 1열: 키워드 16px Cormorant 600 + 의도 태그(11px, 1px `rgba(32,31,29,.2)`, radius 2px) / 아래 제목 12.5px `rgba(32,31,29,.55)`.
  - 카드 수는 `#7d5411`, 없으면 `—` `rgba(32,31,29,.4)`. 비용·시각은 monospace tabular, `white-space: nowrap`.
  - 액션: "원고 보기 →" — 첫 행만 금 테두리, 나머지는 중성.

### 5. 저장 원고 열람 — `2b`

- 다크 상단 바 → 브레드크럼 줄(`← 내 원고` 금색 + 키워드 + 의도 태그 + 우측 "12편 중 1번째" + ←/→ 버튼).
- 그리드 `340px minmax(0,1fr)`.
- 좌측: 제목(키커 + h2 26px/1.25) → 헤어라인 → 출처 3건(매체명 13px + 주 출처는 `#7d5411` "주" 표시 + URL 11px monospace, `word-break: break-all`) → 헤어라인 → 생성 기록 표(저장/모델/토큰/비용, 우측 정렬 monospace tabular) + "비용은 생성 당시 단가로 박제된 값" 안내 → 맨 아래 "서식째 복사"(금) + "카드 PNG" / "이 설정으로 새로"(중성 2열).
- 우측: 탭 줄(서식 미리보기 / 원문 / 카드 2 — 활성 탭만 하단 2px `#b68235`) → 판면(작성 화면과 동일) → "저장된 카드 2장" 키커 + 카드 2장(50% 축소).

### 6. 원고 삭제 — `4c`

- 표 행 hover 시에만 액션 칸 왼쪽에 "삭제" 텍스트 링크(12.5px, `rgba(32,31,29,.55)`, underline offset 3px).
- 확인 모달: 배경 `rgba(32,31,29,.35)`, 카드 420px, `#f3f2f2`, 1px divider, radius 4px, shadow `0 12px 32px rgba(45,43,43,.22)`, padding 24px.
  - 제목 24px Cormorant "이 원고를 삭제할까요?" → 본문 13.5px/1.8(제목 인용 + "원고와 저장된 카드가 함께 지워지고, 되돌릴 수 없어요") → monospace 메타(저장 시각 · 카드 수) → 우측 정렬 버튼 2개: "그대로 두기"(중성) / "삭제"(1px `#7d5411` + `rgba(125,84,17,.1)`).
- 삭제 후: 좌측 3px `#b68235` 알림 줄 — "원고 1편을 삭제했어요. 저장된 원고 11편".

## 원고 판면 스펙 (변경 금지 — `src/renderer/palette.ts`와 동일)

미리보기 컨테이너: 흰 배경, 8px `#f3f2f2` 매트 + 1px outline, `font-family: 'Apple SD Gothic Neo','Malgun Gothic',sans-serif`, `word-break: keep-all`.

- 소제목: `<p style="margin:0"><span style="font-size:23px;font-weight:700;color:#1a73c2;line-height:1.5">`
- 문단: `<p style="margin:0"><span style="font-weight:400;line-height:1.9;font-size:16px">`
- 인용: `margin:0;padding:14px 18px;border-left:3px solid #1a73c2;background:#f6f9fc;color:#333;line-height:1.9`
- 표: `border-collapse:collapse;width:100%;margin:0;font-size:15px` / th `border:1px solid #d0dae5;background:#f2f6fb;padding:9px 12px;font-weight:700;text-align:left` / td 동일 테두리 + `padding:9px 12px`
- 이미지 자리표시자: 16px/700/`#1a73c2`, 배경 `#eef5fc`, `padding:14px 16px`, `2px dashed #1a73c2`, radius 8px, 폭 100%, 가운데 정렬, 문구 `📷 여기에 대표 이미지(썸네일)를 붙여넣으세요` / `📷 여기에 데이터 카드 이미지를 붙여넣으세요`
- 간격: CSS margin이 아니라 **빈 문단(`<p style="margin:0">&nbsp;</p>`)**. 소제목 앞은 `빈 문단 + <hr> + 빈 문단`.
- 태그 줄·"출처:" 줄은 특별한 색 없이 일반 문단입니다(디자인에서 파랗게 칠하지 마세요).

## State Management

기존 `App.tsx`의 상태를 그대로 쓰되, 화면이 요구하는 것만 추가로 정리:

- `page: 'landing' | 'write' | 'mypage' | 'article'` — 저장 원고 열람(`2b`)이 새 화면입니다. `MyPage` 안의 `open` 상태를 전체 화면으로 올리는 방식이면 충분(라우터 도입은 선택).
- 공정 바 단계: 파생 값으로 계산 — `keyword ? 완료`, `url ? 완료`, `title ? 완료`, `result ? 완료`. 현재 단계 = 첫 미완료 단계.
- 생성 중 로그(`3b`): 기존 `busy: '' | 'extract' | 'generate'`를 단계 배열로 확장(추출 주 출처 / 추출 참고 / 생성 / 서식·검사 / 저장). 소요시간 표시는 각 단계 시작·종료 타임스탬프.
- 실패: `error` 유지 + 지시서 입력값 보존(현재 동작과 동일). 제외된 참고 URL 목록을 따로 들고 있어야 "참고 URL 없이 생성" 버튼을 만들 수 있습니다.
- 삭제(`4c`): `confirmDelete: ArticleSummary | null` + 삭제 후 알림 문자열. DB 쪽 delete 정책·함수는 아직 없으므로 새로 필요합니다(RLS: 본인 행만).
- 마이페이지 요약 4칸: 목록에서 계산(편수·이번 달·`cost_usd` 합계·최신 `created_at`).
- 필터 칩·검색은 클라이언트 필터로 충분(현재 목록 규모).

## Assets

- 스크린샷 자리 1곳(랜딩 히어로) — 사선 스트라이프 플레이스홀더. 작성 화면 실제 캡처로 교체.
- 카카오 심볼 — 플레이스홀더(검은 원). 공식 에셋으로 교체.
- 아이콘은 쓰지 않았습니다. 필요하면 Lucide(디자인 시스템 지정)로 추가.
- 카드 이미지 2종은 저장소의 기존 컴포넌트를 그대로 사용.

## Files

- `Blogsmith 웹 디자인.dc.html` — 모든 화면이 담긴 디자인 파일. 위에서 아래로 turn 4 → 1 순서이고, 각 안에 `4a`·`4b`·`4c`·`2a`·`2b`·`3a`·`3b`·`1b`·`1c` 배지가 붙어 있습니다. (`1a`는 보류된 대안으로 숨김 처리)
- `screenshots/` — 화면별 캡처 (1x)
  - `4a-랜딩.png`, `1b-작성화면.png`, `3a-첫진입.png`, `4b-제목추천.png`, `3b-생성중-실패.png`, `2a-마이페이지.png`, `2b-저장원고보기.png`, `4c-원고삭제.png`, `1c-로그인-마이페이지-공통.png`
- 참조한 저장소 파일: `src/App.tsx`, `src/App.css`, `src/intents.ts`, `src/renderer/index.ts`, `src/renderer/palette.ts`, `src/renderer/lint.ts`, `src/components/ArticleView.tsx`, `src/components/Login.tsx`, `src/components/MyPage.tsx`, `src/components/cards/ThumbnailCard.tsx`, `src/components/cards/DataCard.tsx`, `src/db.ts`
