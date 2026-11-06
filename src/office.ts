// AI 사무실 상태 계산 — Writer 진행 상태를 직원 책상 6개(상태·말풍선)로 바꾸는 순수 함수(Office.tsx가 그림).

export type Status = 'idle' | 'working' | 'done' | 'error'
type Stage = { key: string; status: 'pending' | 'active' | 'done' | 'error'; ms?: number; detail?: string }

// Writer가 기존 상태에서 뽑아 올려 주는 값 — 새 상태를 만들지 않는다(context-notes 2026-11-04).
export type OfficeInput = {
  keyword: string
  seeding: boolean
  sourcing: boolean
  srcMode: 'news' | 'seed'
  srcCount: number | null
  seedCount: number | null
  sourceErr: string
  finding: boolean
  relErr: string
  refCount: number
  titling: boolean
  titleCount: number | null
  titleErr: string
  log: Stage[] | null
  warnings: number
  spent: number
}

export type Desk = { id: string; role: string; who: string; status: Status; say: string }

const short = (s: string) => (s.length > 40 ? `${s.slice(0, 40)}…` : s)
const sec = (ms?: number) => (ms ? ` · ${(ms / 1000).toFixed(1)}초` : '')

// 생성 로그 한 줄 → 책상 상태. pending은 "차례 기다리는 중".
function fromStage(s: Stage | undefined, working: string, done: (s: Stage) => string): Pick<Desk, 'status' | 'say'> | null {
  if (!s) return null
  if (s.status === 'active') return { status: 'working', say: working }
  if (s.status === 'error') return { status: 'error', say: short(`실패 — ${s.detail ?? ''}`) }
  if (s.status === 'done') return { status: 'done', say: done(s) }
  return { status: 'idle', say: '차례 기다리는 중' }
}

const IDLE = { status: 'idle' as const, say: '대기 중' }

export function officeDesks(i: OfficeInput): Desk[] {
  const stage = (k: string) => i.log?.find((s) => s.key === k)

  const researcher = i.seeding
    ? { status: 'working' as const, say: '제철·발행 글 보고 시드 단어 고르는 중' }
    : i.sourcing
      ? {
          status: 'working' as const,
          say: i.srcMode === 'seed' ? '연관 키워드 검색수 재는 중' : '뉴스 훑고 네이버 경쟁도·관심도 재는 중',
        }
      : i.sourceErr
        ? { status: 'error' as const, say: short(`추천 실패 — ${i.sourceErr}`) }
        : i.srcCount != null
          ? { status: 'done' as const, say: `키워드 ${i.srcCount}개 추천` }
          : i.seedCount != null
            ? { status: 'done' as const, say: `시드 ${i.seedCount}개 추천` }
            : IDLE

  const main = stage('main')
  const refs = stage('refs')
  const collector =
    (main?.status === 'active' && { status: 'working' as const, say: '주 출처 본문 뽑는 중' }) ||
    (refs?.status === 'active' && { status: 'working' as const, say: '참고 기사 본문 뽑는 중' }) ||
    (main?.status === 'error' && fromStage(main, '', () => '')) ||
    (refs?.status === 'error' && fromStage(refs, '', () => '')) ||
    (refs?.status === 'done' && {
      status: 'done' as const,
      say: `본문 ${main?.detail ?? ''}${sec(main?.ms)} · 참고 ${refs.detail ?? ''}`,
    }) ||
    (i.finding && { status: 'working' as const, say: '같은 주제 참고 기사 검색 중' }) ||
    (i.relErr && { status: 'error' as const, say: short(i.relErr) }) ||
    (i.refCount > 0 && { status: 'done' as const, say: `참고 URL ${i.refCount}개 준비` }) ||
    IDLE

  const copywriter = i.titling
    ? { status: 'working' as const, say: '출처 읽고 제목 뽑는 중' }
    : i.titleErr
      ? { status: 'error' as const, say: short(`제목 실패 — ${i.titleErr}`) }
      : i.titleCount != null
        ? { status: 'done' as const, say: `제목 ${i.titleCount}개 제안` }
        : IDLE

  const writer =
    fromStage(stage('gen'), '원고·카드 쓰는 중 (보통 40초)', (s) => `원고 완료${sec(s.ms)}`) ?? IDLE
  // 편집자 = 문장 다듬기(polish, Haiku) + 서식·경고(규칙 엔진). 다듬는 중이면 그걸, 끝나면 다듬은 결과와 경고 수를 함께.
  const polish = stage('polish')
  const editor =
    (polish?.status === 'active' && { status: 'working' as const, say: '긴 문장 나누는 중' }) ||
    fromStage(stage('check'), '서식 입히는 중', () =>
      [polish?.detail && polish.detail !== '다듬을 문장 없음' ? polish.detail : '', i.warnings ? `경고 ${i.warnings}건` : '경고 없음']
        .filter(Boolean)
        .join(' · '),
    ) ||
    IDLE
  const archivist = fromStage(stage('save'), '마이페이지에 저장 중', (s) => `저장 완료${sec(s.ms)}`) ?? IDLE

  return [
    { id: 'researcher', role: '리서처', who: 'source · Haiku', ...researcher },
    { id: 'collector', role: '자료조사원', who: 'extract · related', ...collector },
    { id: 'copywriter', role: '카피라이터', who: 'titles · Haiku', ...copywriter },
    { id: 'writer', role: '작가', who: 'generate · Sonnet', ...writer },
    { id: 'editor', role: '편집자', who: 'polish · Haiku + 규칙 엔진', ...editor },
    { id: 'archivist', role: '기록 담당', who: 'Supabase DB', ...archivist },
  ]
}

// --- 사무실 배치(SVG 좌표, viewBox 320×220) ---
export type Point = { x: number; y: number }

export const CHAR_W = 14 // 캐릭터 스프라이트 크기
export const CHAR_H = 18
export const DESK_W = 48
export const DESK_H = 16
const COLS = [60, 160, 260] // 책상 가운데 x
const ROWS = [56, 136] // 책상 윗변 y
export const AISLE_Y = 88 // 위·아래 줄 사이 통로(캐릭터 윗변)
export const BOTTOM_AISLE_Y = 160 // 아래 줄 밑 통로 — 서류함 가는 길
export const CABINET: Point = { x: 274, y: BOTTOM_AISLE_Y } // 서류함 앞

// 책상 i(0~5, 파이프라인 순서 Z자) — desk = 책상 왼쪽 위, seat = 앉은 캐릭터 왼쪽 위(책상 뒤, 하체는 책상에 가려짐),
// side = 책상 왼쪽 옆에 선 자리(걸어 나오는 곳이자 서류 받는 곳).
export function deskSpot(i: number): { desk: Point; seat: Point; side: Point } {
  const cx = COLS[i % 3]
  const top = ROWS[Math.floor(i / 3)]
  return {
    desk: { x: cx - DESK_W / 2, y: top },
    seat: { x: cx - CHAR_W / 2, y: top - 15 },
    side: { x: cx - DESK_W / 2 - CHAR_W - 2, y: top - 15 },
  }
}

// 서류 전달 경유지(자리 제외, 마지막이 도착점). 다음 책상 옆으로 — 같은 줄이어도 통로로 돈다(자리 높이로 가면 동료를 지나친다).
// 마지막 직원(기록 담당)은 아래 통로로 서류함까지.
export function route(i: number): Point[] {
  const { side } = deskSpot(i)
  const pts =
    i < 5
      ? [side, { x: side.x, y: AISLE_Y }, { x: deskSpot(i + 1).side.x, y: AISLE_Y }, deskSpot(i + 1).side]
      : [side, { x: side.x, y: BOTTOM_AISLE_Y }, CABINET]
  return pts.filter((p, k) => k === 0 || p.x !== pts[k - 1].x || p.y !== pts[k - 1].y)
}
