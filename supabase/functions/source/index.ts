// 이슈 소싱 엔드포인트 — 동아일보 최신 뉴스 RSS를 훑어 정보형 블로그 키워드 5개 + 근거 기사 URL + 의도 유형을 뽑는다.
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { checkSearchLimit } from "../_shared/access.ts";
import {
  DEFAULT_INTENT,
  INTENT_GUIDE,
  isIntentType,
} from "../_shared/prompts.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 2200;
// 동아일보 전체 최신기사 RSS — 개별 기사 URL이 깔끔하고(.../article/all/...), 피드에 AI 사용 제한 문구 없음.
// 참고 기사 검색은 별도 `related` 함수(web_search) 담당. 여기선 discovery만.
const FEED = "https://rss.donga.com/total.xml";
const FEED_TIMEOUT_MS = 10_000;
const MAX_ITEMS = 45;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// 스펙: 정보형-글-뼈대-프롬프트-정의.md v0.3 §2(주제·키워드 선정 원칙).
const SYSTEM = `너는 한국어 정보형 블로그 '아하'의 키워드 리서처다.
아래 "오늘의 뉴스 목록"에서, 검색 유입이 나올 만한 정보형 키워드 5개를 고른다.

[유입 공식 — 이걸로 판단한다]
검색되는 키워드 = 실생활 이해관계(돈·자격·일정·화제) + 구체 대상 + 의문·행동어(신청방법 / 얼마 / 언제 / 며칠 / 뜻 / 누구)
사람들은 개념이 아니라 '자기 일'을 검색한다. 돈이 걸리거나(지원금·환급), 날짜가 급하거나(마감·지급일), 갑자기 튀어나온 말·사람(뜻·누구)일 때 검색창을 연다.

[등급 — 각 키워드에 매긴다]
- A: 돈·혜택 절차형(신청방법·자격·지급일) 또는 급상승 이슈·인물(뜻·누구·프로필). 유입 큼.
- B: 생활 방법·비교(하는 법·차이·후기). 중간.
- C: 제도·정책 구조·배경 설명. 유입 작음(자산글).

[경쟁도 — 좁힐수록 개인 블로그가 상위에 뜬다]
- 광의 단일어("기준금리", "추석 연휴", "코스피 7000")는 언론사·공식사이트가 상위를 독점하므로 피한다.
- "누가·언제·얼마·어디"를 붙인 구체 조합("2026 추석 대체공휴일 며칠", "○○지원금 20만원 대상")을 우선한다.
- 헤드라인 주제를 그대로 쓰지 말고, 사람들이 검색창에 칠 법한 구체적 표현으로 다듬는다.

[고르는 규칙]
- 목록에 실제로 있는 기사만 근거로 삼는다. 목록 밖 내용·URL을 지어내지 마라.
- A등급을 우선 배치한다(배열 앞쪽). C등급은 매력적이어도 원픽(1번)으로 밀지 않는다.
- 5개가 전부 C면, A로 풀 수 있는 주제를 목록에서 다시 찾는다.
- 자극적 사건·연예 가십 제외. 실사 사진 없이 글로 설명 가능한 주제 우선.
- 5개는 서로 다른 주제로.
- 검색량 수치를 지어내지 마라. "돈·일정·화제가 걸렸는가"로만 판단한다.

[의도 유형] 각 키워드를 아래 6종 중 하나로 분류한다. 애매하면 explain.
${INTENT_GUIDE}

[출력 규칙]
- JSON 배열 하나만 출력. 사과·설명·머리말 금지.
- 각 항목: {"keyword": "검색창에 칠 법한 구체 키워드", "grade": "A|B|C", "url": "목록에 있는 그 기사 URL 그대로", "why": "이 등급인 이유 — 왜 검색되는가/안 되는가 한 줄", "intent_type": "위 6종 슬러그 중 하나"}
- url은 목록에 나온 URL을 글자 그대로 복사한다. A등급 항목을 배열 앞쪽에 둔다.`;

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");

type FeedItem = { title: string; url: string; summary: string };

// RSS <item> 정규식 파싱. RSS는 규칙적이라 파서 없이 충분하다.
// ponytail: 정규식 파싱 — 피드 구조가 깨지면 여기부터 본다.
function parseFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/g) ?? [];
  for (const b of blocks) {
    const pick = (tag: string) => {
      const m = b.match(
        new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`),
      );
      return m ? m[1].trim() : "";
    };
    const url = pick("link").replace(/\?.*$/, "");
    const title = pick("title");
    if (!/^https?:\/\//.test(url) || !title) continue;
    const summary = pick("description")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z]+;/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    items.push({ title, url, summary });
  }
  return items.slice(0, MAX_ITEMS);
}

function parseItems(text: string, allowedUrls: Set<string>) {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  const rank: Record<string, number> = { A: 0, B: 1, C: 2 };
  return raw
    .filter(
      (x): x is {
        keyword: string;
        url: string;
        why?: string;
        intent_type?: string;
        grade?: string;
      } =>
        !!x &&
        typeof x.keyword === "string" &&
        typeof x.url === "string" &&
        allowedUrls.has(x.url),
    )
    .map((x) => ({
      keyword: x.keyword,
      grade: x.grade === "A" || x.grade === "B" || x.grade === "C" ? x.grade : "B",
      url: x.url,
      why: String(x.why ?? ""),
      intent_type: isIntentType(x.intent_type) ? x.intent_type : DEFAULT_INTENT,
    }))
    .sort((a, b) => rank[a.grade] - rank[b.grade]) // A등급 먼저
    .slice(0, 5);
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders(req), "Content-Type": "application/json" },
    });
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const limited = await checkSearchLimit(auth.userId, req);
  if (limited) return limited;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!apiKey) return json({ error: "ANTHROPIC_API_KEY not set" }, 500);

  let topic = "";
  try {
    topic = String((await req.json()).topic ?? "").trim();
  } catch {
    // body 없어도 됨
  }
  if (topic.includes("�")) topic = "";

  // 1) RSS 가져와서 파싱
  let feed: FeedItem[];
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS);
    const res = await fetch(FEED, {
      headers: { "user-agent": UA },
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return json({ error: `feed ${res.status}` }, 502);
    feed = parseFeed(await res.text());
  } catch (e) {
    return json({ error: "feed fetch failed", detail: String(e) }, 502);
  }
  if (feed.length === 0) return json({ error: "feed empty" }, 502);

  // 2) 뉴스 목록 → 키워드 5개 (툴 없는 단일 호출)
  const list = feed
    .map((it, i) => `${i + 1}. ${it.title}\n   ${it.summary}\n   ${it.url}`)
    .join("\n");
  const userText =
    (topic ? `분야 우선순위: ${topic}\n\n` : "") + `오늘의 뉴스 목록:\n${list}`;

  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages: [{ role: "user", content: userText }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const items = parseItems(text, new Set(feed.map((f) => f.url)));
    if (!items || items.length === 0) {
      return json({ error: "no items parsed", raw: text }, 502);
    }
    return json({
      items,
      source_feed: FEED,
      considered: feed.length,
      model: msg.model,
      usage: msg.usage,
    });
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      return json(
        { error: "anthropic error", status: e.status, message: e.message },
        502,
      );
    }
    return json({ error: String(e) }, 500);
  }
});
