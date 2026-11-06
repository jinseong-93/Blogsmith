// 에버그린 추천 — 시드 단어 → 검색광고 연관 키워드·월간 검색수 → 구간 필터·발행 키워드 제외 → 블로그 경쟁도 → 출처 URL 첨부.
// LLM 없음. 응답 모양은 뉴스 추천(source)과 같아서 화면은 카드 이후 흐름을 그대로 쓴다. context-notes.md 2026-10-26.
import { DEFAULT_INTENT } from "../_shared/prompts.ts";
import {
  competitionLevel,
  fetchRelatedKeywords,
  findSourceUrl,
  type RelatedKeyword,
  searchBlogTotal,
} from "../_shared/naver.ts";

// ponytail: 출발값 — 성공작(케첩 1,740·우편물 1,470·소아응급실 6,710)을 보고 잡음. 너무 크면 강한 사이트가 차지하고
// 너무 작으면 수요가 없다. evergreen_enriched 로그와 발행 조회수를 보고 조정.
export const VOLUME_MIN = 300;
export const VOLUME_MAX = 5000;
const MEASURE_COUNT = 20; // 블로그 total을 잴 후보 수(검색수 큰 순)
const SOURCE_COUNT = 8; // 출처를 찾아볼 후보 수(비율 좋은 순) — 출처 없는 건 빠지니 최종보다 넉넉하게
const FINAL_COUNT = 5;

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

// 쇼핑형 — 키워드도구는 광고용이라 연관어가 "같이 장보는 상품" 위주다(케첩 → 먹태깡·풀무원두유, 2026-10-26 실화면).
// 무게·수량 단위나 구매 의도 단어가 붙으면 정보형 글과 검색 의도가 다르다.
// ponytail: 단어 목록 휴리스틱 — 새는 쇼핑어가 보이면 여기에 추가.
// 가격 — 경동보일러가격처럼 상품 비교 의도(2026-10-27 실화면). 가격비교도 여기 걸린다.
const COMMERCIAL = /\d+(kg|g|ml|l|포기|개입|개|박스|봉|팩)|추천|세트|대용량|키트|가격|최저가|구매|판매|쇼핑|할인|브랜드|순위/;

// 시드를 포함 + 쇼핑형 아님 + 검색수 구간 안 + 이미 쓴 키워드와 겹치지 않는 것만, 검색수 큰 순.
// 시드 미포함은 주제 이탈(안동마가루·먹태깡). 겹침 = 공백 제거 후 서로 포함 — 같은 키워드로 두 번 쓰면 내 글끼리 순위를 나눠 먹는다.
export function pickCandidates(related: RelatedKeyword[], published: string[], seeds: string[]): RelatedKeyword[] {
  const done = published.map(norm).filter(Boolean);
  const topics = seeds.map(norm).filter(Boolean);
  return related
    .filter((r) => r.volume >= VOLUME_MIN && r.volume <= VOLUME_MAX)
    .filter((r) => {
      const k = norm(r.keyword);
      return topics.some((t) => k.includes(t)) && !COMMERCIAL.test(k) && !done.some((d) => d.includes(k) || k.includes(d));
    })
    .sort((a, b) => b.volume - a.volume);
}

// 검색수는 이미 구간으로 걸렀으니 남은 변수는 경쟁 — 기존 경쟁 구간을 그대로 등급으로.
export function gradeOf(total: number): "A" | "B" | "C" {
  const level = competitionLevel(total);
  return level === "낮음" ? "A" : level === "보통" ? "B" : "C";
}

// 사용자가 발행한 원고 키워드(최신순) — RLS를 우회하므로 user_id로 직접 거른다(access.ts와 같은 service role 패턴).
// 발행 원고 키워드·작성 시각(최신순). 뉴스 추천은 시각으로 최근 7일만 거르고(dedup.ts), 에버그린·시드는 키워드만 쓴다.
export async function publishedArticles(userId: string): Promise<{ keyword: string; created_at: string }[]> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(`${url}/rest/v1/articles?user_id=eq.${userId}&select=keyword,created_at&order=created_at.desc`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
  });
  if (!res.ok) return [];
  return (await res.json()) as { keyword: string; created_at: string }[];
}

export async function publishedKeywords(userId: string): Promise<string[]> {
  return (await publishedArticles(userId)).map((r) => r.keyword);
}

export async function evergreen(seeds: string[], userId: string) {
  const [related, published] = await Promise.all([fetchRelatedKeywords(seeds), publishedKeywords(userId)]);
  const picked = pickCandidates(related, published, seeds).slice(0, MEASURE_COUNT);

  const totals = await Promise.all(picked.map((c) => searchBlogTotal(c.keyword).catch(() => undefined)));
  const measured = picked
    .map((c, i) => ({ ...c, competition: totals[i] }))
    .filter((c): c is RelatedKeyword & { competition: number } => c.competition != null)
    .sort((a, b) => b.volume / (b.competition + 1) - a.volume / (a.competition + 1))
    .slice(0, SOURCE_COUNT);

  const urls = await Promise.all(measured.map((c) => findSourceUrl(c.keyword).catch(() => undefined)));
  const items = measured
    .map((c, i) => ({
      keyword: c.keyword,
      grade: gradeOf(c.competition),
      url: urls[i] ?? "",
      why: `월 검색 ${c.volume.toLocaleString()}회 · 경쟁 글 ${c.competition.toLocaleString()}건(${competitionLevel(c.competition)})`,
      intent_type: DEFAULT_INTENT,
      competition: c.competition,
      volume: c.volume,
    }))
    .filter((it) => it.url) // 출처 없으면 원고를 못 쓴다 — LLM 지식만으로 쓰면 숫자를 지어낼 위험
    .slice(0, FINAL_COUNT);

  // 구간·등급 튜닝용 — 추천 당시 실측값은 여기 말고는 남지 않는다(Supabase 함수 로그).
  console.log(
    JSON.stringify({
      event: "evergreen_enriched",
      seeds,
      related: related.length,
      in_band: picked.length,
      candidates: measured.map((c, i) => ({ keyword: c.keyword, volume: c.volume, competition: c.competition, source: !!urls[i] })),
    }),
  );
  return { items, related: related.length };
}
