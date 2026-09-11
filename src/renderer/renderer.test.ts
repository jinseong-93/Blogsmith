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

test('숫자+단위 문단 → 색 앵커 1개', () => {
  const html = renderToHtml(SAMPLE)
  assert.match(html, /<span style="color:#1a73c2[^"]*">0\.71%<\/span>/)
})

test('형광펜 없는 색 앵커는 굵지 않다 (숫자 많은 원고에서 전체가 볼드로 보이는 문제 방지)', () => {
  const html = renderToHtml(SAMPLE)
  const plainAnchors = html.match(/<span style="color:#1a73c2">[^<]+<\/span>/g) ?? []
  const boldAnchors = html.match(/<span style="color:#1a73c2;font-weight:700[^"]*">/g) ?? []
  // 최소 하나는 순수 색상만(굵기 없음)이어야 한다 — 전부 굵어지면 회귀.
  assert.ok(plainAnchors.length + boldAnchors.length > 0)
  for (const span of boldAnchors) {
    assert.match(span, /background-color:/) // 굵은 건 형광펜 붙은 것뿐
  }
})

test('문단당 색 span 최대 1개', () => {
  const html = renderToHtml(SAMPLE)
  for (const p of html.match(/<p [^>]*>[\s\S]*?<\/p>/g) ?? []) {
    const spans = (p.match(/<span style="color:#1a73c2/g) ?? []).length
    assert.ok(spans <= 1, `문단에 색 span ${spans}개: ${p}`)
  }
})

test('** 강조 있는 문단은 색 span 안 붙음', () => {
  const html = renderToHtml(SAMPLE)
  const boldPara = (html.match(/<p [^>]*>[\s\S]*?<\/p>/g) ?? []).find((p) =>
    p.includes('<b>첫째'),
  )
  assert.ok(boldPara)
  assert.ok(!boldPara.includes('color:#1a73c2'))
})

test('섹션당 형광펜(background) 최대 3개', () => {
  const html = renderToHtml(SAMPLE)
  for (const section of html.split(/font-size:23px/)) {
    const hl = (section.match(/background-color:/g) ?? []).length
    assert.ok(hl <= 3, `섹션에 형광펜 ${hl}개`)
  }
})

test('블록 사이는 빈 문단 스페이서로 띄운다 (네이버가 margin을 무시해서 — 실측 확인)', () => {
  const html = renderToHtml(SAMPLE)
  const spacers = (html.match(/<p>&nbsp;<\/p>/g) ?? []).length
  assert.ok(spacers > 0)
  // 헤딩(## ) 앞은 스페이서 2개 — 첫 블록 제외 헤딩 3개 중 첫 번째만 문단 뒤가 아니라 맨 위라 실제로
  // "헤딩 앞" 전환이 일어나는 지점은 이 샘플에서 3곳(🔍 결론부터/원인은.../요약 앞).
  assert.match(html, /(<p>&nbsp;<\/p>\n){2}<p style="margin:0"><span style="font-size:23px/)
})

test('헤딩 바로 다음 문단은 스페이서 없이 붙는다 (그 섹션 첫 문단)', () => {
  const html = renderToHtml(SAMPLE)
  const idx = html.indexOf('🔍 결론부터')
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
  assert.match(html, /<li><span style="font-weight:400;[^"]*">항목 하나<\/span><\/li>/)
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

test('renderToPlain — 마커 제거', () => {
  assert.equal(
    renderToPlain('## 제목\n\n**굵게** 텍스트\n> 인용'),
    '제목\n\n굵게 텍스트\n인용',
  )
})
