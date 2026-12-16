// 내부링크 추천 — 예전에 쓴 원고 중 이번 글과 비슷한 글 1~2개를 골라 원고 끝(출처 줄 앞)에 "같이 보면 좋은 글"로 넣는다.
// 앱은 발행 주소를 모르므로 제목만 넣고, 링크는 발행할 때 사람이 붙인다(콘텐츠 스펙 v0.25).

export type PastArticle = { keyword: string; title: string; category: string | null; created_at: string }

export const RELATED_COUNT = 2
export const RELATED_HEAD = '**같이 보면 좋은 글**'

// 띄어쓰기 무시한 글자 2-gram. "저체온증 증상"과 "저체온증대처법"이 겹치게.
function bigrams(s: string): Set<string> {
  const t = s.replace(/[^가-힣a-zA-Z0-9]/g, '')
  const out = new Set<string>()
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2))
  return out
}

function overlap(a: Set<string>, b: Set<string>): number {
  let n = 0
  for (const x of a) if (b.has(x)) n++
  return n
}

// "새로 추천: 이름"은 이름만 비교한다.
function categoryName(c: string | null): string {
  return (c ?? '').replace(/^새로 추천:\s*/, '').trim()
}

// 점수 = 키워드·제목 2-gram 겹침 + 같은 카테고리면 2점. 0점은 고르지 않는다. 같은 키워드(재생성분)는 빼고, 키워드마다 최신 1개만.
export function pickRelated(
  keyword: string,
  title: string,
  category: string | null,
  past: PastArticle[],
): string[] {
  const me = bigrams(`${keyword}${title}`)
  const cat = categoryName(category)
  const norm = (k: string) => k.replace(/\s/g, '')
  const seen = new Set([norm(keyword)])
  const latest = [...past]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .filter((a) => !seen.has(norm(a.keyword)) && (seen.add(norm(a.keyword)), true))
  return latest
    .map((a, i) => ({
      title: a.title,
      i,
      score: overlap(me, bigrams(`${a.keyword}${a.title}`)) + (cat && categoryName(a.category) === cat ? 2 : 0),
    }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score || x.i - y.i)
    .slice(0, RELATED_COUNT)
    .map((x) => x.title)
}

// "출처:" 줄 바로 앞에 넣는다(출처 줄 뒤는 태그·카테고리 자리). 출처 줄이 없으면 맨 끝. 고른 글이 없으면 그대로.
export function insertRelated(article: string, titles: string[]): string {
  if (titles.length === 0) return article
  const block = [RELATED_HEAD, ...titles.map((t) => `👉 ${t}`)].join('\n\n')
  const lines = article.split('\n')
  const at = lines.findIndex((l) => /^\s*출처\s*[:：]/.test(l))
  if (at === -1) return `${article.trimEnd()}\n\n${block}`
  return [...lines.slice(0, at), block, '', ...lines.slice(at)].join('\n')
}
