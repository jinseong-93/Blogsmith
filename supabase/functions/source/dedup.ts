// 발행 키워드 겹침 판정 — 뉴스 추천이 최근(7일) 쓴 주제를 다시 내지 않게, 오래전 주제는 표시만 하게(소싱 스펙 v0.12.2).
export const RECENT_DAYS = 7;
const MIN_OVERLAP = 2;

// 어디에나 붙는 단어 — 세면 거의 모든 건강·방법 글이 겹친다.
const COMMON = new Set([
  "증상", "방법", "차이", "비교", "정리", "총정리", "기준", "이유", "신청", "대상", "가격", "얼마", "언제", "뜻",
  "효과", "주의사항", "구별법", "구별", "원인", "예방법", "일반", "최신", "2026", "2027", "vs",
]);
const JOSA = /(과|와|의|은|는|이|가|을|를|에|로|으로)$/;

export function coreWords(keyword: string): string[] {
  const words = keyword
    .toLowerCase()
    .split(/[\s,·/]+/)
    .map((w) => (w.length > 2 ? w.replace(JOSA, "") : w))
    .filter((w) => w.length >= 2 && !COMMON.has(w));
  return [...new Set(words)];
}

export type Published = { keyword: string; created_at: string };
export type SeenBefore = { keyword: string; date: string };

// 핵심 단어가 MIN_OVERLAP개 이상 겹치는 발행 글 중 가장 최근 것.
export function findOverlap(keyword: string, published: Published[]): Published | undefined {
  const mine = coreWords(keyword);
  return published
    .filter((p) => coreWords(p.keyword).filter((w) => mine.includes(w)).length >= MIN_OVERLAP)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

// 최근 RECENT_DAYS일 안에 겹치는 글이 있으면 뺀다. 그보다 오래된 겹침은 남기고 seen_before로 알린다.
export function dedupByRecency<T extends { keyword: string }>(
  candidates: T[],
  published: Published[],
  now: Date,
): (T & { seen_before?: SeenBefore })[] {
  const cutoff = now.getTime() - RECENT_DAYS * 86_400_000;
  return candidates.flatMap((c) => {
    const hit = findOverlap(c.keyword, published);
    if (!hit) return [c];
    if (new Date(hit.created_at).getTime() >= cutoff) return [];
    return [{ ...c, seen_before: { keyword: hit.keyword, date: hit.created_at.slice(0, 10) } }];
  });
}

// 1차 LLM에 넘길 최근 발행 키워드(7일 안) — 같은 주제는 후보로 내지 말라는 힌트.
export function recentKeywords(published: Published[], now: Date): string[] {
  const cutoff = now.getTime() - RECENT_DAYS * 86_400_000;
  return published.filter((p) => new Date(p.created_at).getTime() >= cutoff).map((p) => p.keyword);
}
