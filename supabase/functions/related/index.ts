// 참고 기사 검색 엔드포인트 — 키워드를 web_search로 검색해 같은 주제의 기사·공공기관 안내 URL을 최대 2개 반환한다(프롬프트는 prompt.ts).
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";
import { BLOCKED_HOSTS, hostMatches } from "../_shared/hosts.ts";
import { buildRelatedSystem } from "./prompt.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 800;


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
    .filter((u) => !hostMatches(u, BLOCKED_HOSTS))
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
  let evergreen = false;
  try {
    const body = await req.json();
    keyword = String(body.keyword ?? "").trim();
    evergreen = body.evergreen === true;
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  if (!keyword) return json({ error: "keyword is required" }, 400);
  const system = buildRelatedSystem(keyword, evergreen);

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
      system,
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
        system,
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
