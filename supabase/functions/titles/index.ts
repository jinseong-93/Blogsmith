// 제목 추천 엔드포인트 — 키워드 + 출처 본문으로 네이버 검색 노출에 유리한 정보형 제목 3개를 만든다.
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";
import { buildTitlesSystem } from "./prompt.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 500;
const SOURCE_CHARS = 2000; // 제목엔 앞부분이면 충분


const apiKey = Deno.env.get("ANTHROPIC_API_KEY");

function parseTitles(text: string): string[] | null {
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
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, 3);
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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  const keyword = String(body.keyword ?? "").trim();
  const sourceText = String(body.source_text ?? "").trim();
  if (!keyword || !sourceText) {
    return json({ error: "keyword, source_text are required" }, 400);
  }

  const userText = `키워드: ${keyword}\n\n출처 본문(앞부분):\n${sourceText.slice(0, SOURCE_CHARS)}`;

  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: buildTitlesSystem(body.evergreen === true),
      messages: [{ role: "user", content: userText }],
    });
    logUsage("titles", msg);
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const titles = parseTitles(text);
    if (!titles || titles.length === 0) {
      return json({ error: "no titles parsed", raw: text }, 502);
    }
    return json({ titles, model: msg.model, usage: msg.usage });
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
