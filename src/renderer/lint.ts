// 생성 원고 검수 — 본문에 남은 언론사명 감지 (콘텐츠 스펙 v0.6 3.6 · 10장 lint). 문장 구조에 박혀 있어 자동 치환 없이 경고만.
import type { Cards } from '../db.ts'

// 줄 전체가 `#단어` 나열인 태그 줄. 소제목 `## `은 `#` 뒤가 `#`·공백이라 해당하지 않는다.
const TAG_LINE = /^\s*(?:#[^\s#]+\s*)+$/

// 이번 생성에 쓴 출처 매체명 중 본문에 등장한 것. 맨 아래 "출처:" 줄은 허용 위치라 뺀다.
export function findMediaInBody(article: string, media: string[]): string[] {
  const body = article
    .split('\n')
    .filter((l) => !/^\s*출처\s*[:：]/.test(l))
    .filter((l) => !TAG_LINE.test(l)) // v0.8 태그 줄 — 출처 줄처럼 본문이 아니다
    .join('\n')
  return [...new Set(media)].filter((m) => m && body.includes(m))
}

// 볼드(**…**)가 하나도 없는 섹션의 소제목 — 프롬프트 "섹션당 볼드 최소 1개"를 LLM이 가끔 어겨서 코드로 확인한다.
// 첫 소제목 앞(도입)은 섹션이 아니라 제외. 마지막 섹션은 출처·태그 줄까지 포함하지만 거기엔 볼드가 없어 영향 없다.
export function findSectionsWithoutBold(article: string): string[] {
  return article
    .split(/^##\s+/m)
    .slice(1)
    .map((s) => {
      const nl = s.indexOf('\n')
      return nl === -1 ? { head: s.trim(), body: '' } : { head: s.slice(0, nl).trim(), body: s.slice(nl) }
    })
    .filter((s) => !/\*\*[^*\n]+\*\*/.test(s.body))
    .map((s) => s.head)
}

// 본문 소제목 3개 상한(프롬프트 v0.21) — 결론부터·FAQ와 맨 끝 요약(이름이 "요약"·"이렇게 정리해요" 등 제각각이라 위치로 뺀다)은 세지 않는다.
export const MAX_BODY_SECTIONS = 3
export function findExtraBodySections(article: string): string[] {
  const heads = [...article.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim()).slice(0, -1)
  const body = heads.filter((h) => !h.includes('결론부터') && !/FAQ|자주 묻는/.test(h))
  return body.length > MAX_BODY_SECTIONS ? body : []
}

// 문장 길이 검수 — 프롬프트 "한 문장 45자 이하"(v0.24, 전엔 60자)를 LLM이 가끔 어겨서 코드로 센다.
// 소제목·태그 줄(#), 표(|), 이미지 자리표시자, 출처 줄은 문장이 아니라 뺀다. 볼드 기호·목록 번호는 길이에서 제외.
export const LONG_SENTENCE = 45
const NOT_PROSE = /^\s*(#|\||\[이미지|출처\s*[:：]|👉)/ // 👉 = 같이 보면 좋은 글(예전 글 제목, src/related.ts)

function proseSentences(text: string): string[] {
  return text
    .split('\n')
    .filter((l) => l.trim() && !NOT_PROSE.test(l))
    .flatMap((l) =>
      l
        .replace(/\*\*/g, '')
        .replace(/^\s*(\d+\.|[-*])\s+/, '')
        .trim()
        .split(/(?<=[.?!])\s+/),
    )
}

export function findLongSentences(article: string): string[] {
  return proseSentences(article).filter((s) => s.length > LONG_SENTENCE)
}

// 상대 날짜 — "오늘 밤·이번 주·올해"는 글이 몇 달 뒤 읽힐 때 틀린 말이 된다(프롬프트 v0.24). 본문 문장에서만 찾는다.
const RELATIVE_DATE = /오늘|어제|내일(?!배움)|모레|이번\s?주|지난\s?주|다음\s?주|이번\s?달|지난\s?달|다음\s?달|올해|작년|내년|금주|금일/g
export function findRelativeDates(article: string): string[] {
  return [...new Set(proseSentences(article).flatMap((s) => s.match(RELATIVE_DATE) ?? []))]
}

// 🔍 결론부터에서 연결어미+쉼표로 두 사실을 이은 문장("~했고, ~했답니다") — 숫자 콤마(75,792)는 뒤에 공백이 없어 안 걸린다.
// 대비("독감은 ~ 오고, 감기는 ~")는 뺀다 — 쉼표 앞뒤 첫 어절이 둘 다 은/는이면 A vs B 구별 결론의 자연스러운 형태(2026-11-06).
const COMMA_JOIN = /(고|며|는데|지만|면서),\s/
function isContrast(s: string): boolean {
  const m = s.match(COMMA_JOIN)
  if (!m || m.index === undefined) return false
  const head = (t: string) => t.trim().split(/\s+/)[0] ?? ''
  return /[은는]$/.test(head(s.slice(0, m.index))) && /[은는]$/.test(head(s.slice(m.index + m[0].length)))
}

export function findCommaJoinedConclusion(article: string): string[] {
  const sec = article.split(/^##\s+/m).find((s) => s.split('\n')[0].includes('결론부터'))
  if (!sec) return []
  return proseSentences(sec.slice(sec.indexOf('\n') + 1)).filter((s) => COMMA_JOIN.test(s) && !isContrast(s))
}

// 전문 용어 — 영문 대문자 약어(DPPH·FRAP·AAE 등)가 본문·표·카드에 3종 이상이면 경고(프롬프트 v0.23, 2026-11-06).
// "설명했는지"는 코드로 못 가려서 종류 수로만 본다. 독자가 아는 약어는 뺀다. 소제목·태그·출처 줄은 보지 않는다.
export const MAX_ACRONYMS = 3
const KNOWN_ACRONYMS = new Set([
  'FAQ', 'AI', 'IT', 'TV', 'PC', 'SNS', 'KTX', 'SRT', 'ATM', 'USB', 'LED', 'CCTV', 'GPS', 'QR', 'URL', 'ID', 'PDF',
  'LH', 'SH', 'KB', 'NH', 'IBK', 'KT', 'SK', 'LG', 'CJ', 'GS', 'KBS', 'MBC', 'SBS', 'MRI', 'CT', 'ADHD', 'EV', 'OTT',
])
const NOT_TEXT = /^\s*(#|\[이미지|출처\s*[:：])/

export function findAcronyms(article: string, cards: Cards | null): string[] {
  const d = cards?.data
  const cardTexts = !d
    ? []
    : [
        d.title,
        ...(d.type === 'compare'
          ? d.rows.flatMap((r) => [r.item, r.left, r.right])
          : d.type === 'bignumber' || d.type === 'change'
            ? []
            : d.rows.map((r) => r.name)),
      ]
  const text = [
    ...article.split('\n').filter((l) => !NOT_TEXT.test(l) && !TAG_LINE.test(l)),
    ...cardTexts,
  ].join('\n')
  const found = [...new Set(text.match(/\b[A-Z][A-Z0-9]+\b/g) ?? [])].filter((t) => !KNOWN_ACRONYMS.has(t) && !/^\d/.test(t))
  return found.length >= MAX_ACRONYMS ? found : []
}

// 카드 숫자 대조 (카드 이미지 스펙 §3.6) — 두 층(2026-09-30).
// 핵심 수치(썸네일 amount·hero·전후 값·막대)는 본문에도 있어야 한다: 카드와 본문의 결론이 어긋나면 안 된다.
// 보조 문구(제목·부제·노트·보충 줄·라벨)는 본문 또는 출처에 있으면 된다: 출처에도 없으면 지어낸 숫자로 의심.
// "11" vs "11만원"처럼 표기가 갈릴 수 있어 숫자 토큰만 뽑아 부분 포함 여부로 느슨하게 비교한다.
function numberTokens(s: string | undefined): string[] {
  // 문장 끝 마침표·쉼표가 붙은 토큰("50,340.")은 떼고 비교한다
  return (s?.match(/\d[\d,.]*/g) ?? []).map((t) => t.replace(/[.,]+$/, ''))
}

function coreTexts(cards: Cards): (string | undefined)[] {
  const d = cards.data
  const data = !d
    ? []
    : d.type === 'bignumber'
      ? [d.hero]
      : d.type === 'change'
        ? [d.before.amount, d.after.amount]
        : d.type === 'compare'
          ? [] // 셀은 짧은 글이라 핵심 수치가 아니다 — 셀 속 숫자는 보조 문구 층(supportTexts)에서 본다
          : d.rows.flatMap((r) => [r.amount, r.count]) // value는 막대 길이용이라 화면에 안 나온다(콤마 없는 1226이 "1,226"과 어긋나 오탐)
  return [cards.thumb.amount, ...data]
}

function supportTexts(cards: Cards): (string | undefined)[] {
  const d = cards.data
  const data = !d
    ? []
    : [
        d.title,
        d.subtitle,
        d.note,
        ...(d.type === 'bignumber'
          ? [d.heroLabel, ...d.subs]
          : d.type === 'change'
            ? [d.before.label, d.after.label, d.diff]
            : d.type === 'compare'
              ? [d.left, d.right, ...d.rows.flatMap((r) => [r.item, r.left, r.right])]
              : d.rows.map((r) => r.name)),
      ]
  return [cards.thumb.title, cards.thumb.sub, ...data]
}

const missingIn = (texts: (string | undefined)[], ...haystacks: string[]) =>
  [...new Set(texts.flatMap(numberTokens))].filter((t) => !haystacks.some((h) => h.includes(t)))

// bignumber 카드가 썸네일 핵심 수치를 그대로 반복하는지(카드 두 장이 같은 숫자 — 2026-10-07 실측 7편 전부).
// ranking·change 속 한 칸은 비교·변화 맥락을 더하므로 검사하지 않는다. 콤마 유무는 같은 숫자로 본다.
export function findRepeatedThumbNumbers(cards: Cards | null): string[] {
  if (cards?.data?.type !== 'bignumber') return []
  const plain = (s: string | undefined) => numberTokens(s).map((t) => t.replace(/,/g, ''))
  const thumb = plain(cards.thumb.amount)
  return [...new Set(plain(cards.data.hero))].filter((t) => thumb.includes(t))
}

// 본문에 없는 핵심 수치.
export function findMissingCardNumbers(article: string, cards: Cards | null): string[] {
  return cards ? missingIn(coreTexts(cards), article) : []
}

// 본문에도 출처에도 없는 보조 문구 숫자. sources = 생성에 넣은 출처 본문(작성 직후에만 있다).
export function findUnsupportedCardNumbers(article: string, sources: string, cards: Cards | null): string[] {
  return cards ? missingIn(supportTexts(cards), article, sources) : []
}
