// 이슈 소싱 엔드포인트 — 동아일보 최신 뉴스 RSS를 훑어 정보형 블로그 키워드 5개 + 근거 기사 URL + 의도 유형을 뽑는다.
import Anthropic from "@anthropic-ai/sdk";
import { CORS_HEADERS, preflight } from "../_shared/cors.ts";
import {
  DEFAULT_INTENT,
  INTENT_GUIDE,
  isIntentType,
} from "../_shared/prompts.ts";

const MODEL = "claude-sonnet-5";
const MAX_TOKENS = 2200;
// 동아일보 전체 최신기사 RSS — 개별 기사 URL이 깔끔하고(.../article/all/...), 피드에 AI 사용 제한 문구 없음.
// 참고 기사 검색은 별도 `related` 함수(web_search) 담당. 여기선 discovery만.
const FEED = "https://rss.donga.com/total.xml";
const FEED_TIMEOUT_MS = 10_000;
const MAX_ITEMS = 45;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const SYSTEM = `너는 한국어 정보형 블로그의 키워드 리서처다.
아래 "오늘의 뉴스 목록"에서 정보형 블로그로 쓰기 좋은 키워드 5개를 고른다.

[고르는 기준]
- 목록에 실제로 있는 기사만 근거로 삼는다. 목록 밖 내용·URL을 지어내지 마라.
- 정보형(뜻·이유·방법·비교 등)으로 풀 수 있는 주제. 자극적 사건·연예 가십보다 경제·정책·생활정보·IT·과학·트렌드를 우선한다.
- 실사 사진 없이 글로 설명 가능한 주제 우선.
- 검색량·경쟁도는 추측하지 마라. "지금 뉴스에서 다뤄지는가"만 본다.
- 5개는 서로 다른 주제로. 같은 사건의 변형 키워드로 채우지 마라.

[의도 유형] 각 키워드를 아래 6종 중 하나로 분류한다. 애매하면 explain.
${INTENT_GUIDE}

[출력 규칙]
- JSON 배열 하나만 출력. 사과·설명·머리말 금지.
- 각 항목: {"keyword": "블로그 키워드 2~4어절", "url": "목록에 있는 그 기사 URL 그대로", "why": "왜 지금 이 키워드인지 한 줄", "intent_type": "위 6종 슬러그 중 하나"}
- url은 목록에 나온 URL을 글자 그대로 복사한다.`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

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
  return raw
    .filter(
      (x): x is { keyword: string; url: string; why?: string; intent_type?: string } =>
        !!x &&
        typeof x.keyword === "string" &&
        typeof x.url === "string" &&
        allowedUrls.has(x.url),
    )
    .map((x) => ({
      keyword: x.keyword,
      url: x.url,
      why: String(x.why ?? ""),
      intent_type: isIntentType(x.intent_type) ? x.intent_type : DEFAULT_INTENT,
    }))
    .slice(0, 5);
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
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
