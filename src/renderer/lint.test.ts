// 원고 검수 self-check. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  findAcronyms,
  findCommaJoinedConclusion,
  findExtraBodySections,
  findLongSentences,
  findMediaInBody,
  findMissingCardNumbers,
  findSectionsWithoutBold,
  findRepeatedThumbNumbers,
  findUnsupportedCardNumbers,
  findRelativeDates,
} from './lint.ts'
import type { Cards } from '../db.ts'

test('본문 매체명 감지 — 하단 "출처:" 줄은 제외, 중복 제거', () => {
  const article =
    '비즈니스포스트 보도에 따르면 30대는 늘었어요.\n비즈니스포스트 기준이에요.\n\n출처: 동아일보 외'
  assert.deepEqual(findMediaInBody(article, ['동아일보', '비즈니스포스트', '비즈니스포스트']), [
    '비즈니스포스트',
  ])
})

test('매체명이 하단 줄에만 있으면 경고 없음', () => {
  assert.deepEqual(findMediaInBody('국가데이터처에 따르면 줄었어요.\n\n출처: 동아일보 외', ['동아일보']), [])
})

const cards: Cards = {
  thumb: { category: '이슈 분석', title: '제목', amount: '11만원' },
  data: {
    title: '비교',
    rows: [
      { name: 'A', amount: '2380원' },
      { name: 'B', count: '15', value: 15 },
    ],
  },
}

test('카드 숫자 대조 — 본문에 없으면 경고, 있으면 통과 (카드 이미지 스펙 §3.6)', () => {
  const body = '올해 11만원까지 늘었다. A는 2380원, B는 15건이었다.'
  assert.deepEqual(findMissingCardNumbers(body, cards), [])
  assert.deepEqual(findMissingCardNumbers('전혀 다른 본문.', cards), ['11', '2380', '15'])
})

test('카드 숫자 대조 — "11" vs "11만원" 같은 표기 차이는 부분 포함으로 통과', () => {
  // value=15는 문자열 "15"만 뽑아 대조 — 본문에 "15건"처럼 붙어 있어도 부분 포함으로 통과.
  assert.deepEqual(findMissingCardNumbers('11만원, 2380원, 15건 모두 본문에 있다.', cards), [])
})

test('카드 숫자 대조 — bignumber·change 카드의 핵심 수치도 본문과 대조', () => {
  const big: Cards = {
    thumb: { category: 'x', title: 't' },
    data: { type: 'bignumber', title: 'b', hero: '7.8', unit: '%', subs: ['25개 브랜드'] },
  }
  assert.deepEqual(findMissingCardNumbers('평균 7.8% 올라요.', big), []) // 보충 줄(25)은 핵심 수치가 아니다
  assert.deepEqual(findMissingCardNumbers('평균이 올라요.', big), ['7.8'])
  const change: Cards = {
    thumb: { category: 'x', title: 't' },
    data: {
      type: 'change',
      title: 'c',
      before: { label: '지금', amount: '9시' },
      after: { label: '내년 4월', amount: '9시 30분' },
    },
  }
  assert.deepEqual(findMissingCardNumbers('9시에서 9시 30분으로 늦춰요.', change), [])
  assert.deepEqual(findMissingCardNumbers('9시에 열어요.', change), ['30'])
})

test('보조 문구 숫자 — 본문이나 출처 어디든 있으면 통과, 둘 다 없으면 경고', () => {
  // 실손24 원고(2026-09-30): 노트의 "전체 105,643곳"은 본문엔 없고 출처에만 있었다.
  const cards: Cards = {
    thumb: { category: 'x', title: '실손 청구\n10월부터', sub: '앱 3곳' },
    data: {
      type: 'change',
      title: '연계율',
      before: { label: '9월 28일 기준', amount: '47.7' },
      after: { label: '연말 목표', amount: '80~90' },
      note: '참여 기관 50,340곳(전체 105,643곳 중).',
    },
  }
  const body = '10월 7일부터 앱 3곳에서 돼요. 9월 28일 기준 50,340곳이에요.'
  assert.deepEqual(findUnsupportedCardNumbers(body, '전체 105,643곳 가운데', cards), [])
  assert.deepEqual(findUnsupportedCardNumbers(body, '', cards), ['105,643'])
})

test('cards가 null이면 경고 없음', () => {
  assert.deepEqual(findMissingCardNumbers('아무 본문', null), [])
})

test('태그 줄(#단어 나열)의 매체명은 경고하지 않음 — 본문 문장은 그대로 검사', () => {
  const tagOnly = '국가데이터처에 따르면 줄었어요.\n\n출처: 동아일보 외\n#20대취업 #동아일보 #고용동향'
  assert.deepEqual(findMediaInBody(tagOnly, ['동아일보']), [])
  const inBody = '동아일보 보도에 따르면 줄었어요.\n\n출처: 동아일보 외\n#20대취업'
  assert.deepEqual(findMediaInBody(inBody, ['동아일보']), ['동아일보'])
})

test('볼드 없는 섹션 — 소제목 이름을 돌려준다, 도입(첫 소제목 앞)은 검사하지 않음', () => {
  const article = '도입이에요.\n\n## 🔍 결론부터\n\n**1조원**을 넘었어요.\n\n## 환급률은 왜 낮나\n\n26.3%예요.\n\n## 요약\n\n확인하세요.\n\n출처: 동아일보 외'
  assert.deepEqual(findSectionsWithoutBold(article), ['환급률은 왜 낮나', '요약'])
  assert.deepEqual(findSectionsWithoutBold('## 가\n\n**굵게**'), [])
})

test('막대 길이용 value는 검사하지 않는다 — 표시되는 amount만(테슬라 원고 1226 오탐)', () => {
  const c: Cards = {
    thumb: { category: 'x', title: 't' },
    data: { type: 'ranking', title: 'r', rows: [{ name: '현대차', amount: '1,226곳', value: 1226 }] },
  }
  assert.deepEqual(findMissingCardNumbers('현대차는 1,226곳이에요.', c), [])
})

test('썸네일 숫자 반복 — bignumber hero가 thumb.amount와 같으면 경고, 비교·변화 속 한 칸은 허용', () => {
  const big = (hero: string): Cards => ({
    thumb: { category: 'x', title: 't', amount: '월 73,500원' },
    data: { type: 'bignumber', title: 'b', hero, unit: '원', subs: [] },
  })
  assert.deepEqual(findRepeatedThumbNumbers(big('73500')), ['73500']) // 콤마 유무는 같은 숫자
  assert.deepEqual(findRepeatedThumbNumbers(big('153')), [])
  const change: Cards = {
    thumb: { category: 'x', title: 't', amount: '2.2%' },
    data: { type: 'change', title: 'c', before: { label: '지금', amount: '3.3' }, after: { label: '개정', amount: '2.2' } },
  }
  assert.deepEqual(findRepeatedThumbNumbers(change), [])
})

test('긴 문장 — 45자 초과만, 소제목·태그·표·출처·자리표시자는 제외, 볼드 기호는 길이에서 뺀다', () => {
  const long = '특별법 시행 이후 새롭게 보상 결정을 받은 사람은 특례 이의신청 대상이 아니라, 통지받은 날부터 90일 이내 일반 이의신청을 하면 돼요.'
  const article = [
    '[이미지: 썸네일]',
    '## 아주 길고 긴 소제목이지만 소제목은 문장이 아니라서 검사하지 않아요 정말로 길어도 괜찮아요 그렇죠',
    '**10월 23일**까지 보건소를 방문하세요.',
    long,
    '| 구분 | 아주 긴 표 칸이라도 표는 문장이 아니라서 검사하지 않는다 정말로 길어도 괜찮다 그렇다 |',
    '출처: 동아일보 외',
    '#코로나19백신 #피해보상특례이의신청 #질병관리청 #보건소방문신청 #이의신청23일마감 #백신부작용보상',
  ].join('\n\n')
  assert.deepEqual(findLongSentences(article), [long])
})

test('상대 날짜 — 본문 문장의 오늘·이번 주·올해만, 태그·소제목·내일배움카드는 제외', () => {
  const article = [
    '## 오늘 밤 한파',
    '**11월 7일**은 입동이에요.',
    '오늘 밤처럼 기온이 떨어지면 보일러를 켜 두세요.',
    '올해는 이번 주부터 추워졌어요.',
    '내일배움카드는 고용24에서 신청해요.',
    '#오늘날씨 #한파',
  ].join('\n\n')
  assert.deepEqual(findRelativeDates(article), ['오늘', '올해', '이번 주'])
})

test('결론 쉼표 연결 — 결론부터 섹션의 "~고, "만, 숫자 콤마와 다른 섹션은 무시', () => {
  const joined = '영화 측은 단순한 감기 기운이라고 설명했고, 근거는 없다고 해요.'
  const article = [
    '## 🔍 결론부터',
    joined,
    '신청 대상 75,792건 중 2,265건만 접수됐어요.',
    '## 배경',
    '감기는 코와 목에 오고, 폐렴은 폐에 와요.',
  ].join('\n\n')
  assert.deepEqual(findCommaJoinedConclusion(article), [joined])
  assert.deepEqual(findCommaJoinedConclusion('## 배경\n\n했고, 했어요.'), [])
})

test('본문 소제목 상한 — 결론부터·FAQ·맨 끝 요약은 빼고 3개 초과면 본문 소제목 전부를 돌려준다', () => {
  const art = (body: string[]) =>
    ['## 🔍 결론부터', ...body, '## FAQ', '## 이렇게 정리해요'].map((h) => `${h}\n\n문장이에요.`).join('\n\n')
  assert.deepEqual(findExtraBodySections(art(['## 가', '## 나', '## 다'])), [])
  assert.deepEqual(findExtraBodySections(art(['## 가', '## 나', '## 다', '## 라'])), ['가', '나', '다', '라'])
})

test('compare 카드 — 셀 숫자는 보조 문구 층(본문·출처에 있으면 통과), 핵심 수치 검사는 안 한다', () => {
  const cards: Cards = {
    thumb: { category: 'x', title: '독감 vs 감기' },
    data: {
      type: 'compare',
      title: '독감 vs 감기',
      left: '독감',
      right: '감기',
      rows: [
        { item: '열', left: '38도 이상 고열', right: '미열' },
        { item: '회복', left: '1~2주', right: '3~5일' },
      ],
    },
  }
  assert.deepEqual(findMissingCardNumbers('본문.', cards), [])
  assert.deepEqual(findUnsupportedCardNumbers('38도 이상 열, 1~2주.', '3~5일이면 낫는다.', cards), [])
  // "3"은 본문 "38"에 부분 포함돼 통과(기존 느슨한 비교 그대로) — 회복 기간 숫자만 걸린다
  assert.deepEqual(findUnsupportedCardNumbers('38도 이상 열.', '', cards), ['1', '2', '5'])
})

test('쉼표 결론 — 대비("A는 ~고, B는 ~")는 경고하지 않는다', () => {
  const art = (s: string) => `## 🔍 결론부터\n\n${s}\n\n## 다음\n\n본문.`
  assert.deepEqual(findCommaJoinedConclusion(art('독감은 오한·고열이 먼저 오고, 감기는 콧물이 먼저 나타나요.')), [])
  assert.equal(findCommaJoinedConclusion(art('환자가 2주 연속 늘었고, 입원도 2.6배예요.')).length, 1)
})

test('영문 약어 — 본문·표·카드에 3종 이상이면 목록, 흔한 약어·소제목·태그·출처는 빼고 센다', () => {
  const article = [
    '## FAQ',
    '총 페놀 함량은 평균 4.80mg GAE/g이에요.',
    '| DPPH 소거능(mg AAE/g) | 1.34 | 0.96 |',
    'ABTS 라디칼 소거능도 검정콩이 앞섰어요.',
    '출처: KBS 외',
    '#DPPH #검정콩',
  ].join('\n')
  assert.deepEqual(findAcronyms(article, null), ['GAE', 'DPPH', 'AAE', 'ABTS'])
  assert.deepEqual(findAcronyms('항산화력(DPPH 기준)이 높아요. SNS에서도 화제예요.', null), [])
  const cards: Cards = {
    thumb: { category: 'x', title: 't' },
    data: { type: 'compare', title: '성분 비교', left: '검정콩', right: '황색콩', rows: [{ item: 'DPPH', left: '1.34', right: '0.96' }, { item: 'FRAP', left: '3.66', right: '1.45' }] },
  }
  assert.deepEqual(findAcronyms('ABTS도 높아요.', cards), ['ABTS', 'DPPH', 'FRAP'])
})
