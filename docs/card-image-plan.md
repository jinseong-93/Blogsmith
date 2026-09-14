# 카드 이미지 구현 계획 (인수인계)

> 작성 2026-09-14. 다음 세션이 이 문서만 읽고 이어서 작업할 수 있게 결정·현재 상태·작업 순서·열린 질문을 모았다.
> 원본 스펙: `카드-이미지-자동화-스펙.md` v0.1 (루트). 이 문서는 그 스펙을 **이 프로젝트에 맞게 조정한 실행 계획**이다.

---

## 1. 확정된 방향 (2026-09-14 사용자 결정)

- 원고를 뽑을 때 **이미지 넣을 위치를 원고에 표시**하고, 이미지는 **사용자가 네이버 에디터에서 그 자리에 직접 붙여넣는다.**
- 이미지는 앱이 **카드(HTML/CSS)로 그려 PNG 저장·이미지 복사**까지 해 준다. → 원본 스펙의 **2단계(앱 통합)**를 채택.
  - 스펙 권장 1단계("JSON 복사 → 별도 카드 툴")는 그 툴이 저장소에 없어 결국 새로 만들어야 하고, 원고마다 복붙이 한 번 더 생겨서 기각.
  - 3단계(서버 Puppeteer PNG)는 스펙 판단대로 하지 않는다 — 네이버 발행 자체가 수동이라 과투자.
- 카드 내용(JSON)은 **원고 생성 호출 1회에서 함께 출력**(스펙 §6-a). 원고를 쓴 모델이 숫자를 이미 알고 있고, 추가 비용이 거의 없다.
- 이미지 자리는 **최대 2개** — 썸네일(항상) + 데이터 카드(숫자가 강한 글만). 세 번째 카드는 JSON에 종류 필드를 두고 나중에 확장.

---

## 2. 전체 흐름

```
[원고 생성 1회]  Sonnet → 원고(자리표시자 포함) + 카드 JSON(원고 뒤 fenced block)
      ↓
[generate 함수]  원고 / JSON 분리 · JSON 깨지면 cards=null(원고는 살림)
                 data=null이면 [이미지: 데이터카드] 줄 제거
      ↓
[프론트]         articles 자동 저장 시 cards도 함께 (jsonb)
      ↓
[결과 화면]      원고 미리보기(자리표시자 = 눈에 띄는 한 줄) + 아래에 카드 2장
                 카드마다 [PNG 저장] [이미지 복사] · 카드 숫자가 본문에 없으면 경고
      ↓
[네이버]         원고 서식째 붙여넣기 → "📷 … 이미지 자리" 줄에 카드 이미지 붙여넣고 그 줄 삭제
```

---

## 3. 작업 순서 (각 단계 = 커밋 1개 권장)

### 3.1 생성 스펙 v0.7 + `prompts.ts`
- `정보형-글-뼈대-프롬프트-정의.md` v0.6 → **v0.7**. (원본 카드 스펙은 "v0.6에 넣자"고 했지만 v0.6은 2026-09-13 출처 표기 수정에 이미 사용)
- 공통 프롬프트 [출력 형식]에 추가할 규칙(카드 스펙 §4·§6 기반):
  - 본문에 `[이미지: 썸네일]`(도입 앞) / `[이미지: 데이터카드]`(핵심 숫자 문단 직후, data 있을 때만) 자리표시자를 **단독 줄**로.
  - 원고 마지막 줄은 여전히 `출처: ○○ 외`(v0.6 규칙). **그 뒤에** 카드 JSON을 ` ```json ` fenced block 하나로 — "원고 밖 부록"임을 명시해 v0.6 "원고 밖 메모 금지"와 충돌하지 않게.
  - 카드 숫자·문구는 본문에 이미 쓴 값만. 비교 수치가 없으면 `"data": null`.
  - JSON 스키마는 카드 스펙 §2 그대로(`thumb` 필수, `data` 선택, `rows` 2~5개, `value`는 막대용 숫자).
- `prompts.test.ts`에 규칙 존재 검사 추가(로컬 deno 없으면 node로 prompts.ts import해 같은 단언 확인 — 2026-09-13 방식).

### 3.2 generate 함수 — 원고/JSON 분리
- 순수 함수 `splitCards(text) → { article, cards }` (마지막 ` ```json ` 블록 추출·파싱·최소 검증 `thumb.title` 문자열).
  - 파싱 실패·블록 없음 → `cards: null`, 원고는 원문에서 블록만 제거.
  - `cards.data`가 null이면 `[이미지: 데이터카드]` 줄 제거.
- 응답에 `cards` 필드 추가. **테스트 가능하게 순수 함수로** — `npm test`(node)로 돌릴 수 있는 위치/형태로 둘 것.
- 재배포: `npx supabase functions deploy generate --project-ref glrgrifahpayfdpiiemc --use-api`.

### 3.3 렌더러 — 자리표시자 표시
- `src/renderer/index.ts`: `[이미지: 썸네일]`·`[이미지: 데이터카드]` 단독 줄 → 눈에 띄는 안내 문단(예: `📷 썸네일 이미지 넣는 자리`, 회색 박스 인라인 style). 섹션 볼드 상한·인용 규칙에 영향 없게 별도 블록 타입.
- `renderToPlain`: 자리표시자 텍스트는 그대로 둔다(평문 붙여넣기에서도 위치 보이게).
- 기존 `REF_TAG`는 `[이미지: …]`를 건드리지 않음(확인함). `renderer.test.ts`에 케이스 추가.
- 서식 스펙(`네이버-서식-매핑-규칙엔진-스펙-v0.2.md`) 5장 매핑표에 자리표시자 행 추가 → v0.3.

### 3.4 DB — `articles.cards`
- 마이그레이션 `supabase/migrations/<ts>_articles_cards.sql`: `alter table public.articles add column cards jsonb;` (nullable, 기존 행 영향 없음).
- `src/db.ts` 타입·`saveArticle`에 `cards`, 마이페이지 원고 보기에 카드 표시.
- 적용: `npx supabase db push --linked` (CLI 로그인만으로 됨 — 2026-09-14 확인).

### 3.5 카드 UI + PNG
- `src/components/cards/` — 썸네일 카드·데이터 카드 컴포넌트 + 버튼 묶음. 폭 760px 고정, 브랜드 남색 `#16324f` + 노랑 `#f5b301` + 흰 배경, 말풍선+전구 마크(카드 스펙 §3).
- 데이터 카드 막대: `value` 최댓값 = 100%, `value` 없으면 막대 없이.
- PNG: `html2canvas`(scale 2). 저장 = `canvas.toDataURL` → 다운로드, 복사 = `canvas.toBlob` → `ClipboardItem({'image/png': blob})`, 실패 시 "PNG 저장을 쓰세요" 안내.
- 폰트: 시스템 한글 폰트(Apple SD Gothic Neo / 맑은 고딕). 웹폰트 쓰면 캡처 전 로드 보장 필요.

### 3.6 정직성 안전망
- `src/renderer/lint.ts`에 카드 숫자(`amount`·`count`·`value`) 중 본문에 없는 것 찾는 함수 → 결과 화면 경고(매체명 경고와 같은 자리).
- 표기 차이("11" vs "11만원") 때문에 **숫자 토큰 기준 포함 여부**로 느슨하게 비교. 테스트 필수.

### 3.7 E2E
- 실제 원고 1편: 자리표시자 위치 / JSON 분리 / 카드 한글·숫자 렌더 / PNG 저장·복사(크롬) / 네이버에 원고 붙여넣기 → 자리에 이미지 붙여넣기.

---

## 4. 열린 질문 (시작 전에 사용자에게 확인)

1. **카드 디자인 원본이 있는가?** 카드 스펙이 "툴에 이미 처리"라고 언급 — 기존 카드 툴 HTML이 있으면 그 레이아웃을 옮기고, 없으면 스펙 §3 기준으로 새로 디자인.
2. **썸네일 자리 위치**: 원고가 `## 제목`으로 시작하는 경우 제목 다음·도입 앞인지, 맨 첫 줄인지. (네이버는 제목이 별도 입력칸)
3. **`thumb.category` 값**: 자유 문구로 둘지, 의도 유형 6종에서 파생할지(예: howto → "지원금·혜택").
4. **색 기준 통일**: 카드는 남색·노랑, 원고 소제목은 파랑 `#1a73c2` — 일단 스펙대로 가고 결과 보고 결정 제안.

---

## 5. 현재 프로젝트 상태 (2026-09-14 기준)

- `main` = `4774382` (PR #6 머지). 이 문서는 브랜치 `card-image-plan`.
- **배포됨**: Edge Functions 전부(extract·generate·source·related·titles는 **로그인 사용자 JWT만** 통과, health 공개). DB `profiles`·`articles` + RLS.
- **로그인**: 카카오(Supabase Auth). 카카오 앱은 비즈 앱 전환 + 이메일·프로필 사진 "선택 동의"(Supabase가 이메일 scope를 항상 요청 → KOE205였음).
- **미확인**: 로그인 상태 원고 생성 → `articles` 자동 저장 → 마이페이지 재열람(checklist 3.7). 이미지 작업 전에 먼저 한 번 확인 권장.
- **미착수**: Vercel 연결(GitHub Import + 환경변수 2개 + Supabase URL Configuration에 도메인 추가), 네이버 붙여넣기에서 `<hr>`·인용 박스 생존 확인.
- **알려진 이슈**: 이 맥북에서 백그라운드 개발 서버가 메모리 부족으로 자주 종료됨 → 일반 터미널에서 `npm run dev` 권장. 로컬 deno 없음.

### 다른 컴퓨터에서 시작할 때
```
git fetch && git checkout card-image-plan   # 또는 PR 머지 후 main
npm install
# .env.local 은 git에 없음 — 직접 생성
#   VITE_SUPABASE_URL=https://glrgrifahpayfdpiiemc.supabase.co
#   VITE_SUPABASE_ANON_KEY=<Supabase 대시보드 → API Keys의 publishable 키>
npx supabase login        # 일반 터미널에서(브라우저 로그인)
npx supabase link --project-ref glrgrifahpayfdpiiemc
npm test && npm run build
```
- Supabase 계정에 이름이 비슷한 `blogsmith`(뭄바이) 프로젝트가 따로 있음 — 쓰는 건 서울 `Blogsmith`(`glrgrifahpayfdpiiemc`).

### 같이 읽을 파일
- `카드-이미지-자동화-스펙.md` — 카드 JSON 계약·카드 역할·기술 메모 원본
- `정보형-글-뼈대-프롬프트-정의.md` v0.6 · `supabase/functions/_shared/prompts.ts` — 생성 규칙
- `네이버-서식-매핑-규칙엔진-스펙-v0.2.md` · `src/renderer/` — 서식 규칙 엔진
- `CLAUDE.md`(작업 규칙: 브랜치·DEVLOG·계획/체크리스트/컨텍스트 노트) · `checklist.md` · `context-notes.md` · `docs/architecture.md`
