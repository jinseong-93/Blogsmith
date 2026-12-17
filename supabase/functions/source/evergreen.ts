// 에버그린 추천 — 시드 단어 → 검색광고 연관 키워드·월간 검색수 → 구간 필터·발행 키워드 제외 → 블로그 경쟁도 → 출처 URL 첨부.
// LLM은 후보 심사 1회(Haiku — 브랜드·차종·업체·지역 키워드 빼기, 2026-11-12)뿐. 응답 모양은 뉴스 추천(source)과 같아서 화면은
// 카드 이후 흐름을 그대로 쓴다. context-notes.md 2026-10-26.
import type Anthropic from "@anthropic-ai/sdk"; // 타입만 — node --test에서 SDK 없이 순수 함수를 테스트하려고
import { logUsage } from "../_shared/usage.ts";
import { DEFAULT_INTENT } from "../_shared/prompts.ts";
import {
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
// 출장·렌탈·렌트·중고 — 업체·상품을 찾는 검색(대전출장배터리교체·한국타이어렌탈, 2026-11-12 실화면).
const COMMERCIAL = /\d+(kg|g|ml|l|포기|개입|개|박스|봉|팩)|추천|세트|대용량|키트|가격|최저가|구매|판매|쇼핑|할인|브랜드|순위|출장|렌탈|렌트|중고/;

// 정보형 — 시드를 뺀 나머지에 질문형 단어가 붙은 키워드(윈터타이어교체시기·타이어규격보는법·가습기청소).
// 걸러 내지는 않고 먼저 볼 뿐이다: 김장재료처럼 정보어 없는 정보형도 많다(context-notes 2026-10-26). 브랜드·차종·업체명은
// 목록으로 못 거르니, 경쟁이 적다는 이유로 그런 키워드가 앞에 서는 걸 순서로 막는다(자동차 시드 실화면, 2026-11-12).
// ponytail: 단어 목록 휴리스틱 — 빠지는 정보어가 보이면 여기에 추가.
const INFO = /방법|법$|시기|주기|기간|차이|뜻|의미|기준|종류|원인|증상|이유|보충|보관|세척|청소|조회|신청|발급|계산|조건|서류|환급|수명|확인/;
export function isInfoKeyword(keyword: string, seeds: string[]): boolean {
  const rest = seeds.map(norm).filter(Boolean).reduce((k, t) => k.split(t).join(""), norm(keyword));
  return INFO.test(rest);
}
// 정보형을 앞으로(안정 정렬 — 같은 무리 안의 기존 순서는 그대로).
export function infoFirst<T extends { keyword: string }>(list: T[], seeds: string[]): T[] {
  return [...list.filter((c) => isInfoKeyword(c.keyword, seeds)), ...list.filter((c) => !isInfoKeyword(c.keyword, seeds))];
}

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

// 후보 심사 — 브랜드·차종·업체·지역 키워드는 단어 목록으로 못 거른다(이름이 끝이 없다). 사람이 카드마다 하던 판단을 Haiku 1회로.
// 실패하면 심사 없이 정보형 먼저 순서(infoFirst)로 계속 간다.
const FILTER_MODEL = "claude-haiku-4-5";
const FILTER_MAX_TOKENS = 600; // 300이면 설명을 늘어놓다 한도에 걸린 일이 있었다(온풍기, 2026-12-17)
export const FILTER_COUNT = 40; // 심사에 보낼 후보 수(정보형 먼저, 검색수 큰 순)
export const FILTER_SYSTEM = `너는 한국어 정보형 블로그의 키워드 심사자다. 번호가 붙은 검색 키워드 목록을 받아, 정보형 글 한 편으로 답할 수 있는 키워드의 번호만 고른다.

[남긴다] 누구에게나 해당하는 일반적인 질문이나 주제 — 방법·시기·주기·기준·차이·뜻·종류·원인·증상·보관·절차(신청·발급·조회).
예: 윈터타이어교체시기, 타이어규격보는법, 하이패스카드발급, 자동차냉각수보충, 가습기청소, 김장재료

[뺀다]
- 브랜드·제조사·업체·매장·프랜차이즈 이름이 든 것. 예: 킥스엔진오일, 공임나라배터리교체, 타이어ABC, 한국타이어등급
- 특정 차종·모델·제품 번호가 든 것. 예: K5브레이크패드, 벤츠냉각수, AGM95배터리, 21700배터리
- 지역명이 든 것, 수리·설치·출장 업체를 찾는 것. 예: 청주자동차배터리교체
- 상품을 사거나 빌리려는 것, 특정 상품의 값을 묻는 것
- 제품 이름만 있고 무엇을 묻는지가 없는 것(검색하는 사람은 살 제품을 찾는 중이다). 예: USB손난로, 충전식손난로, 전기장판
  같은 제품이라도 사용법·충전·세척·보관·주의사항을 묻는 것은 남긴다. 예: USB손난로충전방법, 전기장판세탁
- 뜻을 알 수 없는 것. 애매하면 뺀다

[출력] 다른 말 없이 남길 번호의 JSON 배열만. 예: [1,4,7]. 남길 게 없으면 []`;

// LLM 출력 → 남길 후보의 0부터 세는 위치. 범위 밖·중복·숫자 아님은 버린다. 배열을 못 읽으면 null(심사 실패로 취급).
// 설명 속 "[남긴다]" 같은 괄호를 배열로 잘못 읽지 않게, 읽히는 배열 중 마지막 것을 쓴다(답은 맨 끝에 온다).
export function parseKept(text: string, count: number): number[] | null {
  const found = text.match(/\[[^[\]]*\]/g) ?? [];
  for (let i = found.length - 1; i >= 0; i--) {
    let raw: unknown;
    try {
      raw = JSON.parse(found[i]);
    } catch {
      continue;
    }
    if (!Array.isArray(raw)) continue;
    const idx = raw.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= count).map((x) => x - 1);
    return [...new Set(idx)];
  }
  return null;
}

// 응답이 출력 한도에 걸렸거나 배열을 못 읽으면 한 번 더 묻는다. 두 번 다 안 되면 원문을 로그에 남기고 실패(호출한 쪽이 심사 없이 진행).
export async function filterCandidates(client: Anthropic, pool: RelatedKeyword[], seeds: string[]) {
  const usage = { input_tokens: 0, output_tokens: 0 };
  let text = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const msg = await client.messages.create({
      model: FILTER_MODEL,
      max_tokens: FILTER_MAX_TOKENS,
      system: FILTER_SYSTEM,
      messages: [{ role: "user", content: `시드: ${seeds.join(", ")}\n\n${pool.map((c, i) => `${i + 1}. ${c.keyword}`).join("\n")}` }],
    });
    logUsage("source.evergreen", msg);
    usage.input_tokens += msg.usage.input_tokens;
    usage.output_tokens += msg.usage.output_tokens;
    text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const kept = msg.stop_reason === "max_tokens" ? null : parseKept(text, pool.length);
    if (kept) return { kept: kept.map((i) => pool[i]), model: msg.model, usage };
  }
  console.log(JSON.stringify({ event: "evergreen_filter_bad_reply", seeds, text: text.slice(0, 800) }));
  throw new Error("filter parse failed");
}

// 에버그린 등급 — 뉴스용 경쟁 구간(500·5,000, naver.ts)은 짧은 키워드에서 거의 전부 C라 구분을 못 했다(2026-11-12 실화면
// 카드 약 40장 중 B 1장). 검색수는 이미 구간으로 걸렀으니 남은 변수는 경쟁 — 에버그린만의 구간으로 "쓸지 말지"를 등급에 담는다.
// ponytail: 출발값. 사람이 쓸 만하다고 고른 정보형 카드가 2만~4만 건(윈터타이어교체시기 2.0만·선불하이패스카드 2.3만·
// 타이어규격보는법 4.0만), 건너뛴 게 10만 건 이상이었다. 이 블로그가 실제로 어느 건수까지 노출되는지는 발행 조회수로 다시 잡는다.
const EVERGREEN_LOW = 30000; // 이하 A
// 2026-12-16 측정(scripts/measure-competition.mjs, 발행 29편): 34일 +10 이상 11편 중 10편이 7만 이하(중앙값 2.3만),
// 10만 넘는 건강 글(달걀 22만·소아 응급실 26만·마운자로 부작용 13만)은 +3~8. 그래서 C 경계를 10만 → 7만.
const EVERGREEN_HIGH = 70000; // 초과 C
export function gradeOf(total: number): "A" | "B" | "C" {
  return total <= EVERGREEN_LOW ? "A" : total <= EVERGREEN_HIGH ? "B" : "C";
}
const GRADE_LABEL = { A: "해볼 만함", B: "경쟁 많음", C: "경쟁 너무 많음" } as const;
const GRADE_RANK = { A: 0, B: 1, C: 2 } as const;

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

export async function evergreen(seeds: string[], userId: string, client?: Anthropic) {
  const [related, published] = await Promise.all([fetchRelatedKeywords(seeds), publishedKeywords(userId)]);
  const pool = infoFirst(pickCandidates(related, published, seeds), seeds);
  let picked = pool.slice(0, MEASURE_COUNT);
  let model = "naver-searchad";
  let usage = { input_tokens: 0, output_tokens: 0 };
  let screened = false;
  if (client && pool.length) {
    try {
      const f = await filterCandidates(client, pool.slice(0, FILTER_COUNT), seeds);
      picked = f.kept.slice(0, MEASURE_COUNT);
      model = f.model;
      usage = { input_tokens: f.usage.input_tokens, output_tokens: f.usage.output_tokens };
      screened = true;
    } catch (e) {
      console.log(JSON.stringify({ event: "evergreen_filter_failed", error: String(e) }));
    }
  }

  const totals = await Promise.all(picked.map((c) => searchBlogTotal(c.keyword).catch(() => undefined)));
  const byRatio = picked
    .map((c, i) => ({ ...c, competition: totals[i] }))
    .filter((c): c is RelatedKeyword & { competition: number } => c.competition != null)
    // 등급 먼저(A → C), 같은 등급 안에서는 검색수 ÷ 경쟁. 화면은 위에서부터 고르면 된다.
    .sort(
      (a, b) =>
        GRADE_RANK[gradeOf(a.competition)] - GRADE_RANK[gradeOf(b.competition)] ||
        b.volume / (b.competition + 1) - a.volume / (a.competition + 1),
    );
  // 심사를 통과한 후보끼리는 검색수 ÷ 경쟁 순 그대로. 심사를 못 했으면 정보형 먼저.
  const measured = (screened ? byRatio : infoFirst(byRatio, seeds)).slice(0, SOURCE_COUNT);

  const urls = await Promise.all(measured.map((c) => findSourceUrl(c.keyword).catch(() => undefined)));
  const items = measured
    .map((c, i) => ({
      keyword: c.keyword,
      grade: gradeOf(c.competition),
      url: urls[i] ?? "",
      why: `월 검색 ${c.volume.toLocaleString()}회 · 경쟁 글 ${c.competition.toLocaleString()}건(${GRADE_LABEL[gradeOf(c.competition)]})`,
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
      in_band: pool.length,
      screened: screened ? picked.length : null,
      candidates: measured.map((c, i) => ({ keyword: c.keyword, volume: c.volume, competition: c.competition, source: !!urls[i] })),
    }),
  );
  return { items, related: related.length, model, usage };
}
