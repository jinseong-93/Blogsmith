// 최종 추천 카테고리 섞기 — 2차 재선정 순서를 지키되 한 카테고리가 최종 5개를 독점하지 않게 한다(소싱 스펙 v0.11).

// 카테고리 판정 키 — "새로 추천"이면 기존 카테고리 대안(category_fallback)으로 센다. 둘 다 없으면 제한하지 않는다.
function categoryKey(c: { category?: string; category_fallback?: string }): string | undefined {
  if (c.category?.startsWith("새로 추천:")) return c.category_fallback;
  return c.category;
}

// 순서대로 고르면서 같은 카테고리는 perCategory개까지만. 그래도 count를 못 채우면 건너뛴 것을 순서대로 채운다
// (후보가 한 분야뿐인 날에도 5개는 나온다).
export function mixByCategory<T extends { category?: string; category_fallback?: string }>(
  items: T[],
  count: number,
  perCategory: number,
): T[] {
  const picked: T[] = [];
  const skipped: T[] = [];
  const used = new Map<string, number>();
  for (const it of items) {
    if (picked.length >= count) break;
    const key = categoryKey(it);
    const n = key ? (used.get(key) ?? 0) : 0;
    if (key && n >= perCategory) {
      skipped.push(it);
      continue;
    }
    if (key) used.set(key, n + 1);
    picked.push(it);
  }
  return [...picked, ...skipped].slice(0, count);
}
