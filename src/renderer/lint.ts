// 생성 원고 검수 — 본문에 남은 언론사명 감지 (콘텐츠 스펙 v0.6 3.6 · 10장 lint). 문장 구조에 박혀 있어 자동 치환 없이 경고만.

// 이번 생성에 쓴 출처 매체명 중 본문에 등장한 것. 맨 아래 "출처:" 줄은 허용 위치라 뺀다.
export function findMediaInBody(article: string, media: string[]): string[] {
  const body = article
    .split('\n')
    .filter((l) => !/^\s*출처\s*[:：]/.test(l))
    .join('\n')
  return [...new Set(media)].filter((m) => m && body.includes(m))
}
