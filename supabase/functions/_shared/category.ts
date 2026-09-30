// 카테고리 추천 — 원고 밖 내부 메모. "[카테고리] ..." 단독 줄을 원고에서 떼어낸다(splitCards가
// 카드 JSON을 뗀 뒤 남은 텍스트에 이 줄이 아직 섞여 있다 — generate가 순서대로 두 번 호출).
const CATEGORY_LINE = /^\[카테고리\]\s*(.+?)\s*$/m;

export function extractCategory(text: string): { article: string; category: string | null } {
  const m = text.match(CATEGORY_LINE);
  if (!m) return { article: text.trim(), category: null };
  const category = m[1].trim();
  const article = text.replace(CATEGORY_LINE, "").replace(/\n{3,}/g, "\n\n").trim();
  // 형식 예시의 자리표시자("{위 목록 중 하나}")를 그대로 베낀 값은 버린다(2026-09-30 예시 중립화)
  return { article, category: category && !/[{}]/.test(category) ? category : null };
}
