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

test('pickRelated — 같은 키워드 제외, 키워드마다 최신 1개, 겹침 순·동점이면 같은 카테고리, 겹침 0 제외', () => {
  assert.deepEqual(pickRelated('저체온증 대처법', '건강·생활정보', past), ['저체온증 증상, 이럴 때 병원 가요'])
  assert.deepEqual(pickRelated('김장', null, past), [])
  // 카테고리만 같아서는 고르지 않는다
  assert.deepEqual(pickRelated('동상', '건강·생활정보', past), [])
})

test('pickRelated — "성분"·"방법" 같은 흔한 말만 겹치는 글은 고르지 않는다(똑딱이핫팩 실사례)', () => {
  const posts: PastArticle[] = [
    { keyword: '검정콩황색콩차이', title: '검정콩 vs 황색콩, 사포닌·항산화 성분 함량 차이', category: '건강·생활정보', created_at: '2026-11-06' },
    { keyword: '마황', title: '한방감기약 마황 성분, 진해제와 함께 복용하면 안 되는 이유', category: '건강·생활정보', created_at: '2026-11-10' },
    { keyword: '핫팩버리는법', title: '다 쓴 핫팩 버리는 방법', category: '생활·교통', created_at: '2026-12-01' },
  ]
  assert.deepEqual(pickRelated('똑딱이핫팩', '건강·생활정보', posts), ['다 쓴 핫팩 버리는 방법'])
  assert.deepEqual(pickRelated('핫팩성분', '건강·생활정보', posts.slice(0, 2)), [])
})

test('pickRelated — 어린이·노인 같은 대상만 겹치는 글은 고르지 않는다(고불소치약 실사례)', () => {
  const posts: PastArticle[] = [
    { keyword: '마운자로이상사례', title: '마운자로 이상사례 1261건, 임신부·어린이 처방 우려', category: '건강·생활정보', created_at: '2026-11-01' },
    { keyword: '어린이독감무료접종', title: '어린이 독감 무료접종 10월 21일부터 시작', category: '건강·생활정보', created_at: '2026-10-15' },
    { keyword: '치약유통기한', title: '치약 유통기한 지나면 써도 될까', category: '건강·생활정보', created_at: '2026-12-01' },
  ]
  assert.deepEqual(pickRelated('어린이고불소치약', '건강·생활정보', posts), ['치약 유통기한 지나면 써도 될까'])
  assert.deepEqual(pickRelated('어린이고불소치약', '건강·생활정보', posts.slice(0, 2)), [])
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
