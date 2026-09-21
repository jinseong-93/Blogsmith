// 원고 생성 엔드포인트 — 공통 프롬프트 + 의도 유형 블록 조립 후 Anthropic 호출. 품질 게이트.
import Anthropic from "@anthropic-ai/sdk";
import {
  buildSystemPrompt,
  buildUserPrompt,
  DEFAULT_INTENT,
  INTENT_BLOCKS,
  isIntentType,
} from "../_shared/prompts.ts";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { splitCards } from "../_shared/cards.ts";
import { extractCategory } from "../_shared/category.ts";

const MODEL = "claude-sonnet-5";
const MAX_TOKENS = 8000;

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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const keyword = String(body.keyword ?? "").trim();
  const title = String(body.title ?? "").trim();
  const sourceText = String(body.source_text ?? "").trim();
  const intent = isIntentType(body.intent_type)
    ? body.intent_type
    : DEFAULT_INTENT;

  if (!keyword || !title || !sourceText) {
    return json({ error: "keyword, title, source_text are required" }, 400);
  }

  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: buildSystemPrompt(intent),
      messages: [
        {
          role: "user",
          content: buildUserPrompt({ keyword, title, intent, sourceText }),
        },
      ],
    });
    const raw = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    const { article: withCategory, cards } = splitCards(raw);
    const { article, category } = extractCategory(withCategory);
    return json({
      article,
      cards,
      category,
      intent_type: intent,
      intent_label: INTENT_BLOCKS[intent].label,
      model: msg.model,
      usage: msg.usage,
      stop_reason: msg.stop_reason,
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
