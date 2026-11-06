// office.ts self-check — 진행 상태 → 책상 상태·말풍선. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { AISLE_Y, CABINET, CHAR_H, CHAR_W, DESK_H, DESK_W, deskSpot, officeDesks, route, type OfficeInput } from './office.ts'

const base: OfficeInput = {
  keyword: '',
  seeding: false,
  sourcing: false,
  srcMode: 'news',
  srcCount: null,
  seedCount: null,
  sourceErr: '',
  finding: false,
  relErr: '',
  refCount: 0,
  titling: false,
  titleCount: null,
  titleErr: '',
  log: null,
  warnings: 0,
  spent: 0,
}
const desk = (i: OfficeInput, id: string) => officeDesks(i).find((d) => d.id === id)!

test('아무것도 안 했으면 전원 대기', () => {
  assert.ok(officeDesks(base).every((d) => d.status === 'idle'))
})

test('추천 중 → 리서처 작업 중, 끝나면 개수', () => {
  assert.equal(desk({ ...base, sourcing: true }, 'researcher').status, 'working')
  assert.match(desk({ ...base, sourcing: true, srcMode: 'seed' }, 'researcher').say, /검색수/)
  assert.equal(desk({ ...base, srcCount: 5 }, 'researcher').say, '키워드 5개 추천')
})

test('생성 로그 — 작가 작업 중이면 편집자·기록 담당은 차례 대기', () => {
  const log = [
    { key: 'main', status: 'done' as const, ms: 1200, detail: '3,200자' },
    { key: 'refs', status: 'done' as const, detail: '없음' },
    { key: 'gen', status: 'active' as const },
    { key: 'check', status: 'pending' as const },
    { key: 'save', status: 'pending' as const },
  ]
  const i = { ...base, log }
  assert.equal(desk(i, 'writer').status, 'working')
  assert.equal(desk(i, 'collector').say, '본문 3,200자 · 1.2초 · 참고 없음')
  assert.equal(desk(i, 'editor').say, '차례 기다리는 중')
  assert.equal(desk(i, 'archivist').status, 'idle')
})

test('편집자 경고 수, 실패는 error', () => {
  const log = [
    { key: 'gen', status: 'done' as const, ms: 40000 },
    { key: 'check', status: 'done' as const },
    { key: 'save', status: 'error' as const, detail: '저장 실패' },
  ]
  const i = { ...base, log, warnings: 2 }
  assert.equal(desk(i, 'editor').say, '경고 2건')
  assert.equal(desk(i, 'writer').say, '원고 완료 · 40.0초')
  assert.equal(desk(i, 'archivist').status, 'error')
})

test('route — 다음 책상 옆으로 통로를 거쳐 간다, 기록 담당은 서류함', () => {
  assert.deepEqual(route(0).at(-1), deskSpot(1).side)
  assert.deepEqual(route(2), [deskSpot(2).side, { x: 220, y: AISLE_Y }, { x: 20, y: AISLE_Y }, deskSpot(3).side])
  assert.deepEqual(route(5).at(-1), CABINET)
})

test('route — 책상 옆으로 나온 뒤엔 걷는 내내 어떤 책상과도 안 겹친다', () => {
  const desks = [0, 1, 2, 3, 4, 5].map((j) => deskSpot(j).desk)
  for (let i = 0; i < 6; i++) {
    const pts = route(i)
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1]
      const b = pts[k]
      const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))
      for (let t = 0; t <= n; t++) {
        const x = a.x + ((b.x - a.x) * t) / n
        const y = a.y + ((b.y - a.y) * t) / n
        for (const d of desks) {
          const hit = x < d.x + DESK_W && x + CHAR_W > d.x && y < d.y + DESK_H && y + CHAR_H > d.y
          assert.ok(!hit, `직원 ${i} 경로 (${x},${y})가 책상 (${d.x},${d.y})과 겹침`)
        }
      }
    }
  }
})

test('편집자 — 다듬는 중이면 작업 중, 끝나면 다듬은 결과와 경고 수', () => {
  const working = { ...base, log: [{ key: 'gen', status: 'done' as const }, { key: 'polish', status: 'active' as const }, { key: 'check', status: 'pending' as const }] }
  assert.equal(desk(working, 'editor').status, 'working')
  assert.equal(desk(working, 'editor').say, '긴 문장 나누는 중')
  const done = {
    ...base,
    warnings: 1,
    log: [{ key: 'polish', status: 'done' as const, detail: '7문장 중 6개 다듬음' }, { key: 'check', status: 'done' as const }],
  }
  assert.equal(desk(done, 'editor').say, '7문장 중 6개 다듬음 · 경고 1건')
})
