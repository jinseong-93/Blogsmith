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

// 카드에만 있고 본문엔 없는 숫자 — 카드가 본문에 없는 수치를 지어내지 않았는지 확인 (카드 이미지 스펙 §3.6).
// "11" vs "11만원"처럼 표기가 갈릴 수 있어 숫자 토큰만 뽑아 부분 포함 여부로 느슨하게 비교한다.
function numberTokens(s: string | undefined): string[] {
  return s?.match(/\d[\d,.]*/g) ?? []
}

function dataCardTexts(data: Cards['data']): (string | undefined)[] {
  if (!data) return []
  if (data.type === 'bignumber') return [data.hero, data.heroLabel, ...data.subs]
  if (data.type === 'change') return [data.before.amount, data.after.amount, data.diff]
  return data.rows.flatMap((r) => [r.amount, r.count, r.value?.toString()])
}

export function findMissingCardNumbers(article: string, cards: Cards | null): string[] {
  if (!cards) return []
  const values = [cards.thumb.amount, ...dataCardTexts(cards.data)]
  const tokens = [...new Set(values.flatMap(numberTokens))]
  return tokens.filter((t) => !article.includes(t))
}
