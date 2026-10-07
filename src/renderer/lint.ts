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
