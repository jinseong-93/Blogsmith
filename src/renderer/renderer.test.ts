// 규칙 엔진 self-check. 실행: npm test  (node --test, 타입은 Node가 스트립)
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToHtml, renderToPlain } from './index.ts'

const SAMPLE = `## 코스피, 오늘 다시 뚫었다

## 🔍 결론부터

코스피는 9월 8일 전 거래일 대비 0.71% 오른 7045.79로 출발했어요.
장중에는 7095.68까지 올랐어요.
지난달 18일 이후 15거래일 만의 탈환이에요.

## 원인은 세 가지예요

**첫째, 반도체 훈풍이에요.** 삼성전자가 강세를 보였어요.
기관은 홀로 1745억원을 순매수했어요.
외국인은 738억원을 순매도했어요.

## 요약

오늘 흐름, 반도체 대형주와 함께 확인해보세요.`

test('## → 소제목(p+span, 네이버가 h1~h6을 정규화해서 h태그 대신 씀), ** → b', () => {
  const html = renderToHtml(SAMPLE)
  assert.match(
    html,
    /<p style="[^"]+"><span style="[^"]+">코스피, 오늘 다시 뚫었다<\/span><\/p>/,
  )
  assert.match(html, /<b>첫째, 반도체 훈풍이에요\.<\/b>/)
  assert.ok(!html.includes('##') && !html.includes('**'))
  assert.ok(!html.includes('<h1') && !html.includes('<h3'))
})

test('본문엔 색·형광펜 강조가 없다 — 색은 소제목 1색만 (스펙 §6)', () => {
  const html = renderToHtml(SAMPLE)
  assert.ok(!html.includes('background-color'))
  assert.ok(!html.includes('<span style="color'))
  assert.ok(!html.includes('<mark'))
  for (const span of html.match(/<span style="font-weight:400[^"]*">/g) ?? []) {
    assert.ok(!span.includes('color'), `본문 span에 색: ${span}`)
  }
})

test('블록 사이는 빈 문단 스페이서로 띄운다 (네이버가 margin을 무시해서 — 실측 확인)', () => {
  const html = renderToHtml(SAMPLE)
  const spacers = (html.match(/<p>&nbsp;<\/p>/g) ?? []).length
  assert.ok(spacers > 0)
  // 헤딩(## ) 앞은 스페이서 2개 사이에 구분선 — 이 샘플에서 3곳(🔍 결론부터/원인은.../요약 앞).
  assert.match(html, /<p>&nbsp;<\/p>\n<hr>\n<p>&nbsp;<\/p>\n<p style="margin:0"><span style="font-size:23px/)
})

test('소제목 앞에 <hr> — 글 맨 앞 제목엔 없음 (스펙 §5)', () => {
  const html = renderToHtml(SAMPLE)
  assert.ok(html.startsWith('<p style="margin:0"><span style="font-size:23px'))
  assert.equal((html.match(/<hr>/g) ?? []).length, 3)
})

test('헤딩 바로 다음 문단은 스페이서 없이 붙는다 (그 섹션 첫 문단)', () => {
  const html = renderToHtml(SAMPLE)
  const idx = html.indexOf('원인은 세 가지예요')
  const afterHeadingTag = html.indexOf('</p>', idx) + '</p>'.length
  const rest = html.slice(afterHeadingTag).replace(/^\n/, '')
  assert.ok(
    rest.startsWith('<p style="margin:0"><span style="font-weight:400'),
    `헤딩 다음에 스페이서가 남아있음: ${rest.slice(0, 40)}`,
  )
})

test('문단은 span으로 감싸고 font-weight:400을 명시한다 (네이버가 <p> 맨텍스트에 기본 굵기를 씌우는 문제 방지)', () => {
  const html = renderToHtml(SAMPLE)
  assert.match(html, /<p style="margin:0"><span style="font-weight:400;/)
})

test('리스트 항목도 span+font-weight:400으로 감싼다', () => {
  const html = renderToHtml('- 항목 하나')
  assert.match(html, /<li style="padding-bottom:8px"><span style="font-weight:400;[^"]*">항목 하나<\/span><\/li>/)
})

test('번호 리스트 — 항목 사이 빈 줄이 있어도 하나의 <ol>로 합친다 (네이버 "1. 1. 1." 버그 방지)', () => {
  const html = renderToHtml('1. 하나\n\n2. 둘\n\n3. 셋')
  assert.equal((html.match(/<ol>/g) ?? []).length, 1)
  assert.equal((html.match(/<li/g) ?? []).length, 3)
  assert.match(html, /<li[^>]*>[\s\S]*?하나[\s\S]*?<\/li><li[^>]*>[\s\S]*?둘/)
})

test('번호 리스트 — 빈 줄 뒤가 리스트가 아니면 거기서 끊는다', () => {
  const html = renderToHtml('1. 하나\n\n## 다음 섹션\n\n문단이에요.')
  assert.equal((html.match(/<li/g) ?? []).length, 1)
  assert.match(html, /다음 섹션/)
})

test('결정론 — 같은 원고는 같은 HTML', () => {
  assert.equal(renderToHtml(SAMPLE), renderToHtml(SAMPLE))
})

test('표 → table', () => {
  const md = '| 품목 | 가격 |\n|---|---|\n| 애호박 | 2380원 |'
  const html = renderToHtml(md)
  assert.match(html, /<table style=/)
  assert.match(html, /<th style="[^"]+">품목<\/th>/)
  assert.match(html, /<td style="[^"]+">2380원<\/td>/)
})

// 인용 블록 = border-left 있는 <p><span> (blockquote 태그 안 씀 — 네이버가 자기 인용구 위젯으로
// 바꿔치기해 가운데 정렬+장식 따옴표가 붙는 걸 실측 확인, 2026-09-18).
const QUOTE_RE = /<p style="[^"]*border-left[^"]*"><span[^>]*>/g

test('🔍 결론부터 — 제목은 박스 밖 소제목, 본문만 인용 블록 (스펙 §3.2)', () => {
  const html = renderToHtml(SAMPLE)
  assert.match(
    html,
    /<span style="font-size:23px[^"]*">🔍 결론부터<\/span><\/p>\n<p style="[^"]*border-left[^"]*"><span[^>]*>코스피는 [^<]+<br>장중에는 [^<]+<br>지난달 [^<]+<\/span><\/p>/,
  )
  assert.equal((html.match(QUOTE_RE) ?? []).length, 1)
})

test('결론부터 — 빈 줄로 나뉜 문장은 박스 안에서도 빈 줄로 띄운다(한 문단 안 줄바꿈은 <br> 한 번)', () => {
  const html = renderToHtml('## 🔍 결론부터\n\n피해액이 **1조원**을 넘었어요.\n\n손 의원 분석이에요.\n\n## 본문\n\n내용.')
  assert.match(html, /1조원<\/b>을 넘었어요\.<br><br>손 의원 분석이에요\.<\/span>/)
  assert.equal((html.match(QUOTE_RE) ?? []).length, 1)
})

test('인용은 결론부터 포함 전체 2곳까지 — 초과분은 일반 문단 (스펙 §3.1)', () => {
  const md = '## 🔍 결론부터\n\n핵심 답\n\n## 본문\n\n문단 하나\n\n> 인용 A\n\n문단 둘\n\n> 인용 B'
  const html = renderToHtml(md)
  assert.equal((html.match(QUOTE_RE) ?? []).length, 2)
  assert.match(html, /<p style="[^"]*border-left[^"]*"><span[^>]*>인용 A<\/span><\/p>/)
  assert.match(html, /<span style="font-weight:400[^"]*">인용 B<\/span>/)
})

test('인용 연속 금지 — 사이에 소제목만 있어도 뒤쪽은 일반 문단 (스펙 §3.1)', () => {
  const html = renderToHtml('## 🔍 결론부터\n\n핵심 답\n\n## 반응\n\n> 바로 인용')
  assert.equal((html.match(QUOTE_RE) ?? []).length, 1)
  assert.match(html, /<span style="font-weight:400[^"]*">바로 인용<\/span>/)
})

test('볼드는 섹션당 3개까지 — 초과분은 마커만 벗긴다, 새 섹션에서 리셋 (스펙 §5)', () => {
  const md = '## 가\n\n**1** **2**\n\n- **3**\n- **4**\n\n## 나\n\n**5**'
  const html = renderToHtml(md)
  assert.equal((html.match(/<b>/g) ?? []).length, 4)
  assert.ok(html.includes('<b>3</b>') && !html.includes('<b>4</b>') && html.includes('<b>5</b>'))
  assert.ok(!html.includes('**'))
})

test('근거 추적 태그 제거 — html·plain 양쪽 (스펙 §5)', () => {
  const md = '상승했어요 (참고1). 보도예요[출처2: 동아일보 2026-09-08] [주 출처] (주 출처) [참고 3]\n\n출처: 동아일보 외'
  for (const out of [renderToHtml(md), renderToPlain(md)]) {
    assert.ok(!/참고|주 출처|출처2/.test(out), out)
    assert.ok(out.includes('상승했어요. 보도예요'))
    assert.ok(out.includes('출처: 동아일보 외'))
  }
})

test('renderToPlain — 마커 제거', () => {
  assert.equal(
    renderToPlain('## 제목\n\n**굵게** 텍스트\n> 인용'),
    '제목\n\n굵게 텍스트\n인용',
  )
})

test('이미지 자리표시자 — 단독 줄만 인정, 눈에 띄는 박스로, 라벨 구분 (카드 이미지 스펙 §4)', () => {
  const md = '[이미지: 썸네일]\n## 제목\n\n도입.\n\n## 🔍 결론부터\n\n핵심 답.\n\n[이미지: 데이터카드]\n\n## 본문\n\n내용.'
  const html = renderToHtml(md)
  assert.match(html, /📷 여기에 대표 이미지\(썸네일\)를 붙여넣으세요/)
  assert.match(html, /📷 여기에 데이터 카드 이미지를 붙여넣으세요/)
  // 박스는 눈에 띄는 색·굵기 — 본문 span(font-weight:400)과 구분된다.
  assert.match(html, /font-weight:700;color:#1a73c2;background-color:#eef5fc[^"]*">📷/)
})

test('이미지 자리표시자 — 다른 텍스트와 한 줄에 섞이면 그냥 문단 취급', () => {
  const html = renderToHtml('앞 문장 [이미지: 썸네일] 뒷 문장')
  assert.ok(!html.includes('📷'))
  assert.match(html, /<span style="font-weight:400[^"]*">앞 문장 \[이미지: 썸네일\] 뒷 문장<\/span>/)
})

test('renderToPlain은 이미지 자리표시자 줄을 그대로 남긴다 (평문 붙여넣기에서도 위치가 보이게)', () => {
  const plain = renderToPlain('[이미지: 썸네일]\n## 제목\n\n본문.')
  assert.ok(plain.startsWith('[이미지: 썸네일]'))
})

test('"Note:" 메모 줄은 통째로 삭제 — html·plain 양쪽 (콘텐츠 스펙 v0.6 3.6)', () => {
  const md = '본문이에요.\n\n출처: 동아일보 외\nNote: 참고 매체로 하이도민, 비즈니스포스트 인용'
  for (const out of [renderToHtml(md), renderToPlain(md)]) {
    assert.ok(!out.includes('Note') && !out.includes('하이도민'), out)
    assert.ok(out.includes('출처: 동아일보 외'))
  }
  assert.equal(renderToPlain(md), '본문이에요.\n\n출처: 동아일보 외')
})

test('결론부터 중간의 이미지 자리표시자는 결론 인용 박스 뒤로 — 박스가 쪼개지지 않고 본문 인용도 유지', () => {
  const md =
    '## 🔍 결론부터\n\n20대 취업자가 줄었어요.\n\n[이미지: 데이터카드]\n\n외환위기 이후 최대 폭이에요.\n\n## 반응\n\n문단이에요.\n\n> 교수 발언'
  const html = renderToHtml(md)
  assert.equal((html.match(QUOTE_RE) ?? []).length, 2)
  assert.match(html, /<p style="[^"]*border-left[^"]*"><span[^>]*>20대 취업자가 줄었어요\.<br><br>외환위기 이후 최대 폭이에요\.<\/span><\/p>/)
  assert.ok(html.indexOf('📷') > html.indexOf('외환위기'), '자리표시자가 결론 인용 박스 뒤에 있어야 함')
  assert.ok(html.indexOf('📷') < html.indexOf('반응'), '자리표시자는 다음 소제목보다 앞')
  assert.match(html, /<p style="[^"]*border-left[^"]*"><span[^>]*>교수 발언<\/span><\/p>/)
})

test('연속된 태그 줄은 한 줄로 합친다 — 소제목(##)은 태그로 보지 않음', () => {
  const md = '## 요약\n\n마무리예요.\n\n출처: 매일경제 외\n\n#현대자동차 #마이홈차저\n#EV충전구독료 #충전기설치비무료'
  assert.ok(renderToPlain(md).endsWith('#현대자동차 #마이홈차저 #EV충전구독료 #충전기설치비무료'), renderToPlain(md))
  assert.ok(renderToHtml(md).includes('#마이홈차저 #EV충전구독료'))
  assert.equal(renderToPlain('#가 #나\n## 소제목\n#다'), '#가 #나\n소제목\n#다')
})
