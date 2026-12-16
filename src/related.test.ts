// 내부링크 추천 self-check. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { insertRelated, pickRelated, type PastArticle } from './related.ts'

const past: PastArticle[] = [
  { keyword: '동파예방', title: '수도 동파 예방법, 영하 10도면 이렇게', category: '건강·생활정보', created_at: '2026-12-01' },
  { keyword: '저체온증', title: '저체온증 증상, 이럴 때 병원 가요', category: '건강·생활정보', created_at: '2026-11-20' },
  { keyword: '저체온증', title: '저체온증 증상 (예전 버전)', category: '건강·생활정보', created_at: '2026-11-01' },
  { keyword: '청년도약계좌', title: '청년도약계좌 신청 방법', category: '지원금·혜택', created_at: '2026-12-05' },
  { keyword: '저체온증대처법', title: '저체온증 대처법', category: '건강·생활정보', created_at: '2026-12-10' },
]

test('pickRelated — 같은 키워드 제외, 키워드마다 최신 1개, 겹침+카테고리 순, 0점 제외', () => {
  assert.deepEqual(pickRelated('저체온증 대처법', '저체온증 대처법 정리', '건강·생활정보', past), [
    '저체온증 증상, 이럴 때 병원 가요',
    '수도 동파 예방법, 영하 10도면 이렇게',
  ])
  assert.deepEqual(pickRelated('김장', '김장 재료', null, past), [])
  assert.deepEqual(pickRelated('김장', '김장 재료', '새로 추천: 지원금·혜택', past), ['청년도약계좌 신청 방법'])
})

test('insertRelated — 출처 줄 앞, 없으면 끝, 고른 글 없으면 그대로', () => {
  const a = '본문이에요.\n\n출처: 연합뉴스 외\n#태그'
  assert.equal(
    insertRelated(a, ['글A', '글B']),
    '본문이에요.\n\n**같이 보면 좋은 글**\n\n👉 글A\n\n👉 글B\n\n출처: 연합뉴스 외\n#태그',
  )
  assert.equal(insertRelated('본문이에요.\n', ['글A']), '본문이에요.\n\n**같이 보면 좋은 글**\n\n👉 글A')
  assert.equal(insertRelated(a, []), a)
})
