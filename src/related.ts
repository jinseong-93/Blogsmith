// 내부링크 추천 — 예전에 쓴 원고 중 이번 글과 비슷한 글 1~2개를 골라 원고 끝(출처 줄 앞)에 "같이 보면 좋은 글"로 넣는다.
// 앱은 발행 주소를 모르므로 제목만 넣고, 링크는 발행할 때 사람이 붙인다(콘텐츠 스펙 v0.25).

export type PastArticle = { keyword: string; title: string; category: string | null; created_at: string }

export const RELATED_COUNT = 2
export const RELATED_HEAD = '**같이 보면 좋은 글**'

// 어느 주제에나 붙는 말 — 이게 겹쳐서 핫팩 글에 검정콩·마황 "성분" 글이 붙었다(2026-12-16). 비교 전에 지운다. 긴 말부터.
const GENERIC = [
  '주의사항', '부작용', '총정리', '하는법', '보는법', '먹는법', '보관법', '사용법',
  '성분', '방법', '차이', '효과', '효능', '증상', '원인', '이유', '정리', '신청', '대상', '기간', '기준', '조건',
  '시기', '주의', '보관', '사용', '가격', '비용', '종류', '추천', '후기', '언제', '얼마',
  // 대상을 가리키는 말 — "어린이"가 겹쳐 고불소치약 글에 마운자로 글이 붙었다(2026-12-18). 아이·아기는 아이스팩·아기띠처럼
  // 다른 말 속에 들어 있어 넣지 않았다.
  '어린이', '영유아', '유아', '노인', '어르신', '임신부', '임산부', '청년', '직장인', '학생', '초등', '성인',
]

// 띄어쓰기·숫자·기호와 GENERIC을 지운 글자 2-gram. "저체온증 증상"과 "저체온증대처법"이 겹치게.
function bigrams(s: string): Set<string> {
  let t = s.replace(/[^가-힣a-zA-Z]/g, '')
  for (const w of GENERIC) t = t.split(w).join('|')
  const out = new Set<string>()
  for (let i = 0; i < t.length - 1; i++) if (!t.slice(i, i + 2).includes('|')) out.add(t.slice(i, i + 2))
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

// 이번 키워드(주제어)의 글자 2-gram이 예전 글 키워드·제목에 얼마나 겹치나. 제목은 이번 쪽에선 안 본다 — 제목엔 조사·흔한 말이 많다.
// 겹침 0이면 고르지 않는다(엉뚱한 글보다 없는 게 낫다). 같은 카테고리는 동점일 때 순서만 정한다.
// 같은 키워드(재생성분)는 빼고, 키워드마다 최신 1개만.
export function pickRelated(
  keyword: string,
  category: string | null,
  past: PastArticle[],
): string[] {
  const me = bigrams(keyword)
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
      score: overlap(me, bigrams(`${a.keyword}${a.title}`)),
      sameCat: cat !== '' && categoryName(a.category) === cat ? 1 : 0,
    }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score || y.sameCat - x.sameCat || x.i - y.i)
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
