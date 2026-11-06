// 원고 생성 응답에서 카드 이미지 JSON을 분리한다. 카드-이미지-자동화-스펙.md §2(계약)·§6(생성 규칙).
// 순수 함수 — generate 함수와 테스트가 같이 쓴다.

export type CardRow = {
  name: string;
  count?: string;
  amount?: string;
  unit?: string;
  value?: number;
};

// change 카드의 전·후 한 칸.
export type CardValue = { label: string; amount: string; unit?: string };

// compare 카드의 한 행 — 항목 하나에 대한 A·B 값(짧은 글, 숫자가 아니어도 된다).
export type CompareRow = { item: string; left: string; right: string };

type CardBase = { title: string; subtitle?: string; note?: string; source?: string };

// type별 데이터 카드(2026-09-29 3종화, 2026-11-06 compare 추가). ranking = 항목 비교 막대, bignumber = 핵심 수치 하나,
// change = 전→후, compare = A vs B 항목별 차이(상시 검색형 구별 글). type 없는 예전 저장분은 ranking으로 읽는다.
export type CardData = CardBase & (
  | { type: "ranking"; rows: CardRow[] }
  | { type: "bignumber"; hero: string; unit?: string; heroLabel?: string; subs: string[] }
  | { type: "change"; before: CardValue; after: CardValue; diff?: string }
  | { type: "compare"; left: string; right: string; rows: CompareRow[] }
);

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

function normalizeValue(v: unknown): CardValue | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const amount = str(o.amount);
  return amount ? { label: String(o.label ?? ""), amount, unit: str(o.unit) } : null;
}

// type별 필수 필드가 없거나 모르는 type(timeline 등)이면 null — 반쪽 카드보다 안 그리는 게 낫다.
function normalizeData(d: unknown): CardData | null {
  if (!d || typeof d !== "object") return null;
  const obj = d as Record<string, unknown>;
  const base: CardBase = {
    title: String(obj.title ?? ""),
    subtitle: str(obj.subtitle),
    note: str(obj.note),
    source: str(obj.source),
  };
  const type = obj.type ?? "ranking"; // LLM이 type을 빼먹고 rows만 주면 예전 계약대로 ranking

  if (type === "bignumber") {
    const hero = str(obj.hero);
    if (!hero) return null;
    const subs = Array.isArray(obj.subs) ? obj.subs.map(str).filter((s): s is string => !!s) : [];
    return {
      ...base,
      type,
      hero,
      unit: str(obj.unit),
      heroLabel: str(obj.heroLabel),
      subs: subs.slice(0, 3),
    };
  }

  if (type === "change") {
    const before = normalizeValue(obj.before);
    const after = normalizeValue(obj.after);
    if (!before || !after) return null;
    return { ...base, type, before, after, diff: str(obj.diff) };
  }

  if (type === "compare") {
    const left = str(obj.left);
    const right = str(obj.right);
    const rows = (Array.isArray(obj.rows) ? obj.rows : [])
      .map((r) => {
        const row = (r ?? {}) as Record<string, unknown>;
        const item = str(row.item);
        const l = str(row.left);
        const rt = str(row.right);
        return item && l && rt ? { item, left: l, right: rt } : null;
      })
      .filter((r): r is CompareRow => !!r);
    if (!left || !right || rows.length < 2) return null; // 한 줄짜리 비교는 표가 아니다
    return { ...base, type, left, right, rows: rows.slice(0, 5) };
  }

  if (type !== "ranking") return null;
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
  return { ...base, type, rows };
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
  const data = normalizeData(obj.data);
  // LLM이 data.title을 비우는 경우가 있다(2026-09-29 bignumber) — 제목 없는 카드 대신 썸네일 제목을 한 줄로 쓴다.
  if (data && !data.title.trim()) data.title = title.replace(/\s*\n\s*/g, " ");
  return {
    thumb: {
      category: String(thumb.category ?? ""),
      title,
      amount: str(thumb.amount),
      sub: str(thumb.sub),
      caption: str(thumb.caption),
    },
    data,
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
