// NAVER API HUB 클라이언트 — 블로그 검색(경쟁도)·검색어트렌드(관심도 방향). source 함수의 키워드 재선정용.
// 시크릿: NCP_CLIENT_ID / NCP_CLIENT_SECRET (supabase secrets set). 둘 다 없으면 호출부에서 잡아 폴백한다.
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
export const COMPETITION_LOW = 500;
export const COMPETITION_HIGH = 5000;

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
