// polish.ts self-check — 다듬을 문장 찾기·안전 판정·끼워 넣기. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { acceptPolish, applyPolish, polishTargets, rawSegment } from './polish.ts'

const LONG = '질병관리청에 따르면 10월 마지막 주 인플루엔자 의사환자는 외래환자 1,000명당 22.8명으로 전주보다 18.8% 늘었어요.'

test('rawSegment — 볼드 기호가 끼어 있어도 원고 속 실제 구간을 찾는다', () => {
  const article = `도입.\n\n질병관리청에 따르면 **22.8명**으로 늘었어요.`
  assert.equal(rawSegment(article, '질병관리청에 따르면 22.8명으로 늘었어요.'), '질병관리청에 따르면 **22.8명**으로 늘었어요.')
  assert.equal(rawSegment(article, '없는 문장이에요.'), null)
})

test('polishTargets — 긴 문장만, 원고 구간 그대로', () => {
  const article = `## 지금 상황\n\n${LONG}\n\n짧은 문장이에요.`
  assert.deepEqual(polishTargets(article), [LONG])
})

test('acceptPolish — 숫자·볼드 그대로, 문장마다 45자 이하, 내용이 크게 줄지 않을 때만', () => {
  const ok = '질병관리청이 10월 마지막 주 독감 환자를 집계했어요. 인플루엔자 의사환자는 외래환자 1,000명당 22.8명이에요. 전주보다 18.8% 늘었어요.'
  assert.ok(acceptPolish(LONG, ok))
  assert.ok(!acceptPolish(LONG, ok.replace('18.8%', '19%'))) // 숫자 바뀜
  assert.ok(!acceptPolish(LONG, '의사환자가 1,000명당 22.8명, 10월 마지막 주, 18.8% 늘었어요.')) // 너무 줄어듦
  assert.ok(!acceptPolish(LONG, LONG)) // 안 바뀜
  assert.ok(!acceptPolish('**22.8명**으로 늘었어요.', '22.8명으로 늘었어요.')) // 볼드 사라짐
})

test('applyPolish — 통과한 것만 바꾸고 개수를 센다', () => {
  const article = `${LONG}\n\n다른 문장.`
  const good = '질병관리청이 10월 마지막 주 독감 환자를 집계했어요. 인플루엔자 의사환자는 외래환자 1,000명당 22.8명이에요. 전주보다 18.8% 늘었어요.'
  assert.deepEqual(applyPolish(article, [LONG], [good]), { article: `${good}\n\n다른 문장.`, fixed: 1 })
  assert.deepEqual(applyPolish(article, [LONG], ['엉뚱한 1문장.']), { article, fixed: 0 })
})
