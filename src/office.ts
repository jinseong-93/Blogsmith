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
  const editor =
    fromStage(stage('check'), '서식 입히는 중', () =>
      i.warnings ? `서식 입힘 · 붙여넣기 전 경고 ${i.warnings}건` : '서식 입힘 · 경고 없음',
    ) ?? IDLE
  const archivist = fromStage(stage('save'), '마이페이지에 저장 중', (s) => `저장 완료${sec(s.ms)}`) ?? IDLE

  return [
    { id: 'researcher', role: '리서처', who: 'source · Haiku', ...researcher },
    { id: 'collector', role: '자료조사원', who: 'extract · related', ...collector },
    { id: 'copywriter', role: '카피라이터', who: 'titles · Haiku', ...copywriter },
    { id: 'writer', role: '작가', who: 'generate · Sonnet', ...writer },
    { id: 'editor', role: '편집자', who: '규칙 엔진 · 코드(AI 아님)', ...editor },
    { id: 'archivist', role: '기록 담당', who: 'Supabase DB', ...archivist },
  ]
}
