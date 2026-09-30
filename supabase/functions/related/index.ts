// 참고 기사 검색 엔드포인트 — 키워드를 web_search로 검색해 같은 주제의 뉴스 기사 URL을 최대 2개 반환한다.
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 800;

const SYSTEM = `너는 뉴스 리서처다. 주어진 키워드를 web_search로 검색해, 그 주제를 다룬 한국어 언론사 기사 URL을 최대 2개 찾는다.

[규칙]
- web_search는 1회만 사용한다. 검색 후 바로 결론을 낸다.
- 언론사 기사 또는 정부·공공기관 공식 페이지만.
  개인 블로그·카페·지식인·위키·SNS·유튜브·요약 사이트는 제외한다
  (tistory.com / blog.naver.com / cafe.naver.com / in.naver.com / brunch.co.kr / namu.wiki / velog / medium 등).
- 가급적 최근(2주 이내) 기사를 우선한다.
- 검색 결과에 실제로 나온 URL만. 지어내지 마라.
- 적절한 기사가 1개뿐이면 1개, 없으면 빈 배열.

[출력] 다른 말 없이 JSON 문자열 배열만. 예: ["https://...","https://..."]`;

// 개인 블로그·카페·지식인·위키 도메인 — 모델이 놓쳐도 코드에서 거른다.
const BLOCKED_HOSTS = [
  "tistory.com",
  "blog.naver.com",
  "cafe.naver.com",
  "in.naver.com",
  "blog.daum.net",
  "cafe.daum.net",
  "brunch.co.kr",
  "namu.wiki",
  "wikipedia.org",
  "velog.io",
  "medium.com",
  "youtube.com",
  "youtu.be",
];

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");

function parseUrls(text: string): string[] {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === "string" && /^https?:\/\//.test(x))
    .filter((u) => {
      try {
        const host = new URL(u).hostname.replace(/^www\./, "");
        return !BLOCKED_HOSTS.some((b) => host === b || host.endsWith(`.${b}`));
      } catch {
        return false;
      }
    })
    .slice(0, 2);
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
  const denied = await requireWriter(auth.userId, req);
  if (denied) return denied;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!apiKey) return json({ error: "ANTHROPIC_API_KEY not set" }, 500);

  let keyword = "";
  try {
    keyword = String((await req.json()).keyword ?? "").trim();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  if (!keyword) return json({ error: "keyword is required" }, 400);

  const client = new Anthropic({ apiKey });
  // Haiku 4.5는 web_search_20260209(dynamic filtering) 미지원 → 기본 변형 사용. 검색 1회로 비용 최소화.
  const tools = [
    { type: "web_search_20250305", name: "web_search", max_uses: 1 },
  ] as unknown as Anthropic.Tool[];

  try {
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: `키워드: ${keyword}` },
    ];
    let response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages,
      tools,
    });
    logUsage("related", response);
    let guard = 0;
    while (response.stop_reason === "pause_turn" && guard++ < 3) {
      messages.push({ role: "assistant", content: response.content });
      response = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM,
        messages,
        tools,
      });
      logUsage("related", response); // pause_turn 이어받기 호출도 따로 과금된다
    }

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    return json({
      refs: parseUrls(text),
      model: response.model,
      usage: response.usage,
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
