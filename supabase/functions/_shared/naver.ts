// NAVER API HUB 클라이언트 — 블로그 검색(경쟁도)·검색어트렌드(관심도 방향)·뉴스/웹문서 검색(출처) + 검색광고 키워드도구(월간 검색수).
// 시크릿: NCP_CLIENT_ID / NCP_CLIENT_SECRET, NAVER_AD_API_KEY / NAVER_AD_SECRET / NAVER_AD_CUSTOMER_ID (supabase secrets set).
import { AI_BANNED_HOSTS, BLOCKED_HOSTS, hostMatches } from "./hosts.ts";

const BASE = "https://naverapihub.apigw.ntruss.com";

// Deno.env는 함수 안에서만 읽는다 — access.ts와 같은 이유(모듈 스코프에서 읽으면 node --test가 깨짐).
function ncpHeaders(): Record<string, string> {
  const id = Deno.env.get("NCP_CLIENT_ID");
  const secret = Deno.env.get("NCP_CLIENT_SECRET");
  if (!id || !secret) throw new Error("NCP_CLIENT_ID/NCP_CLIENT_SECRET not set");
  return { "X-NCP-APIGW-API-KEY-ID": id, "X-NCP-APIGW-API-KEY": secret };
}

// 블로그 검색 총 결과 수 — 이 키워드로 이미 나와 있는 블로그 글 수(경쟁도 proxy). 본문은 안 본다(display=1).
export async function searchBlogTotal(keyword: string): Promise<number> {
  const url = `${BASE}/search/v1/blog?query=${encodeURIComponent(keyword)}&display=1`;
  const res = await fetch(url, { headers: ncpHeaders() });
  if (!res.ok) throw new Error(`blog search ${res.status}`);
  const data = await res.json();
  return typeof data.total === "number" ? data.total : 0;
}

export type TrendDirection = "up" | "down" | "flat";
type TrendPoint = { period: string; ratio: number };

// 최근 절반 평균 vs 이전 절반 평균 — 15% 넘게 차이나면 상승/하락, 아니면 평이.
// ponytail: 단순 평균 비교. 계절성·이상치 보정 없음 — 오판 잦아지면 이동평균으로 교체.
export function classifyTrend(data: TrendPoint[]): TrendDirection {
  if (data.length < 5) return "flat"; // 데이터 너무 적으면 노이즈로 오판하기 쉬워 flat 처리
  const mid = Math.floor(data.length / 2);
  const avg = (xs: TrendPoint[]) => xs.reduce((s, x) => s + x.ratio, 0) / xs.length;
  const early = avg(data.slice(0, mid));
  const recent = avg(data.slice(mid));
  if (early === 0) return recent > 0 ? "up" : "flat";
  const diff = (recent - early) / early;
  if (diff > 0.15) return "up";
  if (diff < -0.15) return "down";
  return "flat";
}

// 트렌드 방향 + "바닥". 바닥 = 추세가 상승이 아닌데 블로그 글 수(total)도 극소 = 아무도 안 찾는 주제.
// 트렌드 API는 자기-상대값이라 절대 수요를 모르므로, 이미 구한 블로그 total을 수요 대리지표로 교차한다.
export type TrendSignal = TrendDirection | "floor";

// ponytail: 출발값. 추천 당시 실측값을 저장해 둔 게 없어 source 함수 로그로 분포를 보고 조정한다.
export const FLOOR_THRESHOLD = 100;

// 상승은 바닥 판정 안 함 — 당일 발표 신규 이슈는 total이 적은 게 정상(과교정 방지).
// 추세·total 중 하나라도 조회 실패면 판정 안 함 — 데이터 없음을 수요 없음으로 몰지 않는다.
export function applyFloor(
  trend: TrendDirection | undefined,
  competition: number | undefined,
): TrendSignal | undefined {
  if (trend === undefined || trend === "up" || competition === undefined) return trend;
  return competition < FLOOR_THRESHOLD ? "floor" : trend;
}

// 경쟁 구간 — 2차 LLM이 후보끼리 상대 비교로 "포화"를 판정해 같은 건수도 날마다 다르게 읽던 걸 막는다.
// ponytail: 출발값(2026-09-28). source_enriched 로그의 total 분포와 실제 노출 결과를 보고 조정한다.
const COMPETITION_LOW = 500;
const COMPETITION_HIGH = 5000;

export function competitionLevel(total: number): "낮음" | "보통" | "높음" {
  return total < COMPETITION_LOW ? "낮음" : total <= COMPETITION_HIGH ? "보통" : "높음";
}

const TREND_DAYS = 30;
const GROUP_LIMIT = 5; // 검색어트렌드 API 한 요청당 keywordGroups 최대 개수
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// 후보 키워드별 트렌드 방향. 그룹 5개 제한 때문에 청크로 나눠 여러 번 호출하는데,
// ratio는 "한 요청 안에서만" 정규화(최댓값=100)되므로 청크 간 절대 비교는 안 된다.
// 그래서 여기선 키워드 자기 시계열 안에서의 상승/하락만 본다(청크가 몇 개든 무관 — context-notes.md 참고).
export async function fetchTrendDirections(
  keywords: string[],
): Promise<Record<string, TrendDirection>> {
  const end = new Date();
  const start = new Date(end.getTime() - TREND_DAYS * 24 * 60 * 60 * 1000);
  const out: Record<string, TrendDirection> = {};

  for (let i = 0; i < keywords.length; i += GROUP_LIMIT) {
    const chunk = keywords.slice(i, i + GROUP_LIMIT);
    const res = await fetch(`${BASE}/search-trend/v1/search`, {
      method: "POST",
      headers: { ...ncpHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: isoDate(start),
        endDate: isoDate(end),
        timeUnit: "date",
        keywordGroups: chunk.map((k) => ({ groupName: k, keywords: [k] })),
      }),
    });
    if (!res.ok) continue; // 청크 하나 실패해도 나머지는 계속 — 실패한 키워드는 결과에 안 들어감
    const data = await res.json();
    for (const r of data.results ?? []) {
      out[r.title] = classifyTrend(r.data ?? []);
    }
  }
  return out;
}

// 출처 URL 하나 — 뉴스 검색(AI 금지 언론사 제외) → 없으면 웹문서 검색(블로그·카페도 제외). 둘 다 없으면 undefined.
// 에버그린 키워드엔 근거 기사가 없어서, 카드 이후 흐름(extract → generate)을 뉴스 추천과 같게 하려고 붙인다.
// 홍보·이벤트 기사는 건너뛴다(2026-12-16) — "똑딱이핫팩" 첫 뉴스가 팝업스토어 사전예약 특전 기사라 제목·원고가 이벤트 글이 됐다.
// 검색 결과의 제목·요약만 본다(본문은 안 연다). 목록에 없는 표현의 홍보 기사는 못 거른다.
const PROMO = /팝업|이벤트|증정|사은품|사전\s?예약|프로모션|기획전|할인|특가|출시|론칭|런칭|콜라보|협업|굿즈|오픈 기념|매장 오픈/;
// 키워드에 든 말("통신비할인"의 할인)은 홍보 신호로 치지 않는다 — 안 그러면 결과가 전부 걸러진다.
export function isPromo(text: string, keyword = ""): boolean {
  let t = text.replace(/<[^>]+>/g, "");
  for (const w of keyword.split(/\s+/).filter(Boolean)) t = t.split(w).join(" ");
  return PROMO.test(t);
}

// 홍보 아닌 뉴스 → 홍보 아닌 웹문서 → (둘 다 없으면) 예전처럼 첫 뉴스·웹문서. 카드에서 출처가 사라지는 것보단 낫다.
export async function findSourceUrl(keyword: string): Promise<string | undefined> {
  const q = encodeURIComponent(keyword);
  const news = (await searchLinks(`${BASE}/search/v1/news?query=${q}&display=10`, "originallink"))
    .filter((it) => !hostMatches(it.url, AI_BANNED_HOSTS));
  const clean = news.find((it) => !isPromo(it.text, keyword));
  if (clean) return clean.url;
  const web = (await searchLinks(`${BASE}/search/v1/webkr?query=${q}&display=10`, "link"))
    .filter((it) => !hostMatches(it.url, [...AI_BANNED_HOSTS, ...BLOCKED_HOSTS]));
  return (web.find((it) => !isPromo(it.text, keyword)) ?? news[0] ?? web[0])?.url;
}

async function searchLinks(url: string, field: "link" | "originallink"): Promise<{ url: string; text: string }[]> {
  const res = await fetch(url, { headers: ncpHeaders() });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.items ?? [])
    .map((it: Record<string, string>) => ({ url: it[field] || it.link, text: `${it.title ?? ""} ${it.description ?? ""}` }))
    .filter((it: { url: string }) => Boolean(it.url));
}

// ── 검색광고 키워드도구 ──────────────────────────────────────────────
// 실측(2026-10-26): 공백 있는 키워드는 400, 검색수 적으면 "< 10" 문자열, 롱테일 힌트는 연관어 없이 자기 자신만,
// 연속 호출하면 200인데 빈 목록이 올 때가 있음(재호출하면 정상). context-notes.md 2026-10-26.
const AD_BASE = "https://api.searchad.naver.com";
const AD_HINT_LIMIT = 5; // hintKeywords 한 요청 최대 개수

export type RelatedKeyword = { keyword: string; volume: number };

// "< 10"(검색수 적음) → 0. 숫자면 그대로.
export function adVolume(v: unknown): number {
  return typeof v === "number" ? v : 0;
}

async function adHeaders(uri: string): Promise<Record<string, string>> {
  const key = Deno.env.get("NAVER_AD_API_KEY");
  const secret = Deno.env.get("NAVER_AD_SECRET");
  const customer = Deno.env.get("NAVER_AD_CUSTOMER_ID");
  if (!key || !secret || !customer) throw new Error("NAVER_AD_* not set");
  const ts = String(Date.now());
  // 서명 = base64(HMAC-SHA256(secret, "{ts}.GET.{uri}")) — naver/searchad-apidoc signaturehelper.py
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(`${ts}.GET.${uri}`)));
  return {
    "X-Timestamp": ts,
    "X-API-KEY": key,
    "X-Customer": customer,
    "X-Signature": btoa(String.fromCharCode(...sig)),
  };
}

// 시드(최대 5개)의 연관 키워드 + 월간 검색수(PC+모바일). 빈 목록이면 1초 쉬고 한 번 더.
export async function fetchRelatedKeywords(seeds: string[]): Promise<RelatedKeyword[]> {
  const hints = seeds.map((s) => s.replace(/\s+/g, "")).filter(Boolean).slice(0, AD_HINT_LIMIT);
  const uri = "/keywordstool";
  const url = `${AD_BASE}${uri}?hintKeywords=${encodeURIComponent(hints.join(","))}&showDetail=1`;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1000));
    const res = await fetch(url, { headers: await adHeaders(uri) });
    if (!res.ok) throw new Error(`keywordstool ${res.status}`);
    const list = (await res.json()).keywordList ?? [];
    if (list.length) {
      return list.map((k: Record<string, unknown>) => ({
        keyword: String(k.relKeyword),
        volume: adVolume(k.monthlyPcQcCnt) + adVolume(k.monthlyMobileQcCnt),
      }));
    }
  }
  return [];
}
