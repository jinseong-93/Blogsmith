// office.ts self-check — 진행 상태 → 책상 상태·말풍선. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { officeDesks, type OfficeInput } from './office.ts'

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
  assert.equal(desk(i, 'editor').say, '서식 입힘 · 붙여넣기 전 경고 2건')
  assert.equal(desk(i, 'writer').say, '원고 완료 · 40.0초')
  assert.equal(desk(i, 'archivist').status, 'error')
})
