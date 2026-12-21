// 문장 다듬기 엔드포인트 — 작성 화면이 보낸 경고 문장(긴 문장·쉼표 결론)을 짧게 나눠 돌려준다. 원고 전체는 받지 않는다.
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";
import { buildUser, MAX_CHARS, MAX_SENTENCES, parsePolished, SYSTEM } from "./prompt.ts";

// Haiku는 나누다 맞춤법을 틀렸다("가장 빨아요", 2026-12-21) — 원고 생성과 같은 모델로. 문장 15개 이내라 비용은 작다.
const MODEL = "claude-sonnet-5";
const MAX_TOKENS = 2000;

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");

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

  let sentences: string[] = [];
  try {
    const raw = (await req.json()).sentences;
    sentences = Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string" && !!s.trim()) : [];
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  if (sentences.length === 0) return json({ error: "sentences is required" }, 400);
  if (sentences.length > MAX_SENTENCES || sentences.some((s) => s.length > MAX_CHARS)) {
    return json({ error: "too many or too long sentences" }, 400);
  }

  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages: [{ role: "user", content: buildUser(sentences) }],
    });
    logUsage("polish", msg);
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    // 해석 실패면 빈 배열 — 작성 화면은 원래 문장을 그대로 둔다
    return json({ rewrites: parsePolished(text, sentences.length) ?? [], model: msg.model, usage: msg.usage });
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      return json({ error: "anthropic error", status: e.status, message: e.message }, 502);
    }
    return json({ error: String(e) }, 500);
  }
});
