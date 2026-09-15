// 원고 생성 응답에서 카드 이미지 JSON을 분리한다. 카드-이미지-자동화-스펙.md §2(계약)·§6(생성 규칙).
// 순수 함수 — generate 함수와 테스트가 같이 쓴다.

export type CardRow = {
  name: string;
  count?: string;
  amount?: string;
  unit?: string;
  value?: number;
};

export type CardData = {
  title: string;
  subtitle?: string;
  rows: CardRow[];
  note?: string;
  source?: string;
};

export type CardThumb = {
  category: string;
  title: string;
  amount?: string;
  sub?: string;
  caption?: string;
};

export type Cards = {
  thumb: CardThumb;
  data: CardData | null;
};

const FENCE_START = "```json";
const FENCE_END = "```";
// 원고 안에 남을 수 있는 자리표시자 — data 없으면 데이터카드 줄만 지운다(썸네일 줄은 항상 남긴다).
const DATA_CARD_LINE = /^\[이미지: 데이터카드\]\n?/m;

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined;
}

function normalizeData(d: unknown): CardData | null {
  if (!d || typeof d !== "object") return null;
  const obj = d as Record<string, unknown>;
  const rawRows = Array.isArray(obj.rows) ? obj.rows : [];
  if (rawRows.length === 0) return null;
  const rows: CardRow[] = rawRows.slice(0, 5).map((r) => {
    const row = (r ?? {}) as Record<string, unknown>;
    return {
      name: String(row.name ?? ""),
      count: str(row.count),
      amount: str(row.amount),
      unit: str(row.unit),
      value: typeof row.value === "number" ? row.value : undefined,
    };
  });
  return {
    title: String(obj.title ?? ""),
    subtitle: str(obj.subtitle),
    rows,
    note: str(obj.note),
    source: str(obj.source),
  };
}

function parseCards(jsonText: string): Cards | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  const thumb = (obj.thumb ?? {}) as Record<string, unknown>;
  const title = str(thumb.title);
  if (!title) return null; // thumb.title 최소 검증(스펙 §3.4 생성 함수 최소 검증과 동일)
  return {
    thumb: {
      category: String(thumb.category ?? ""),
      title,
      amount: str(thumb.amount),
      sub: str(thumb.sub),
      caption: str(thumb.caption),
    },
    data: normalizeData(obj.data),
  };
}

// generate 응답 원문 → { article(카드 JSON 뗀 순수 원고), cards }.
// 파싱 실패·블록 없음 → cards:null, 원고는 최대한 그대로 살린다.
// 데이터카드가 없으면(블록 없음 포함) 데이터카드 자리표시자도 지운다 — 붙여넣을 카드가 없는 자리를 남기지 않는다.
export function splitCards(raw: string): { article: string; cards: Cards | null } {
  const startIdx = raw.lastIndexOf(FENCE_START);
  let before = raw;
  let cards: Cards | null = null;
  if (startIdx !== -1) {
    before = raw.slice(0, startIdx).trimEnd();
    const afterStart = raw.slice(startIdx + FENCE_START.length);
    const endIdx = afterStart.indexOf(FENCE_END);
    cards = parseCards(endIdx === -1 ? afterStart : afterStart.slice(0, endIdx));
  }

  const article = cards?.data
    ? before
    : before.replace(DATA_CARD_LINE, "");
  return { article: article.trim(), cards };
}
