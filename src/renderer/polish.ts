// 문장 다듬기 — 긴 문장·쉼표 결론 경고 문장을 원고에서 찾아 polish 함수에 보내고, 결과가 안전할 때만 원고에 끼워 넣는다.
// 안전 = 숫자 그대로 · 볼드 기호 수 그대로 · 문장마다 60자 이하 · 내용이 크게 줄지 않음. 아니면 원래 문장을 둔다.
import { findCommaJoinedConclusion, findLongSentences, LONG_SENTENCE } from './lint.ts'

const MAX_TARGETS = 15

const plain = (s: string) => s.replace(/\*\*/g, '')
const numbers = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((t) => t.replace(/[.,]+$/, '')).sort().join('|')
const bolds = (s: string) => (s.match(/\*\*/g) ?? []).length
const escape = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// lint는 볼드 기호·목록 번호를 뺀 문장을 준다 — 원고 안의 실제 구간(볼드 포함)을 찾는다. 못 찾으면 null.
export function rawSegment(article: string, sentence: string): string | null {
  const pattern = [...sentence].map(escape).join('(?:\\*\\*)?')
  const m = article.match(new RegExp(`(?:\\*\\*)?${pattern}(?:\\*\\*)?`))
  if (!m) return null
  const seg = m[0]
  // 앞뒤로 딸려 온 짝 없는 ** 는 떼어 낸다(볼드 구간을 반쪽만 바꾸지 않게)
  return bolds(seg) % 2 === 0 ? seg : seg.startsWith('**') ? seg.slice(2) : seg.slice(0, -2)
}

// 다듬을 문장 — 긴 문장 + 쉼표로 이은 결론(대비 제외), 원고에서 실제 구간을 찾은 것만, 중복 없이 최대 15개.
export function polishTargets(article: string): string[] {
  const found = [...findLongSentences(article), ...findCommaJoinedConclusion(article)]
    .map((s) => rawSegment(article, s))
    .filter((s): s is string => !!s)
  return [...new Set(found)].slice(0, MAX_TARGETS)
}

export function acceptPolish(original: string, rewritten: string): boolean {
  const r = rewritten.trim()
  if (!r || r === original) return false
  if (numbers(r) !== numbers(original) || bolds(r) !== bolds(original)) return false
  if (plain(r).replace(/\s/g, '').length < plain(original).replace(/\s/g, '').length * 0.8) return false
  return plain(r)
    .split(/(?<=[.?!])\s+/)
    .every((s) => s.length <= LONG_SENTENCE)
}

// 받아들인 것만 원고에 반영. fixed = 실제로 바꾼 문장 수.
export function applyPolish(article: string, targets: string[], rewrites: string[]): { article: string; fixed: number } {
  let out = article
  let fixed = 0
  targets.forEach((t, i) => {
    const r = rewrites[i]
    if (typeof r === 'string' && acceptPolish(t, r) && out.includes(t)) {
      out = out.replace(t, r.trim())
      fixed++
    }
  })
  return { article: out, fixed }
}
