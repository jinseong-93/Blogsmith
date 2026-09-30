// 제목 추천 엔드포인트 — 키워드 + 출처 본문으로 네이버 검색 노출에 유리한 정보형 제목 3개를 만든다.
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { requireWriter } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 500;
const SOURCE_CHARS = 2000; // 제목엔 앞부분이면 충분

const SYSTEM = `너는 네이버 블로그 정보형 글의 제목 카피라이터다.
키워드와 출처 본문을 받아, 네이버 검색 노출에 유리한 제목 3개를 만든다.

[제목 규칙]
- 제목 앞부분에 키워드(또는 그 핵심어)를 자연스럽게 넣는다.
- 공백 포함 32자 내외. 너무 길면 검색결과에서 잘린다.
- 낚시·과장·자극 표현 금지("충격", "경악", "이것만은" 등).
- 정보형 신호를 활용한다: 숫자, 연도, "방법", "이유", "차이", "뜻", "언제", "얼마", "며칠".
- 출처 본문에 있는 사실 범위 안에서만. 없는 수치·주장 지어내지 마라.
- 3개는 서로 다른 각도로 (예: 개념 설명형 / 이유·배경형 / 실용·방법형).

[제목은 뉴스 헤드라인이 아니라 검색어다]
- 기자 헤드라인체 금지. 부제·기관 비교·수식("G20 중 최대 상향폭", "~총정리")을 제목에 넣지 않는다.
- "사람이 이 주제를 검색할 때 뭐라고 칠까"로 쓴다. 실제 검색어(제품·지역·금액·날짜·언제/얼마/며칠/방법/뜻)를 앞쪽에 둔다.
- 검색되지 않는 수식어는 빼거나 뒤로 보낸다.
- 검색어 각도를 바꿔도 본문이 실제로 다루는 내용 안에서만 고른다(본문에 신고 방법이 없으면 "신고 방법" 제목 금지).
  나쁨: 한국 경제성장률 3.7%로 전망, G20 중 최대 상향폭
  좋음: 2026 한국 경제성장률 전망 3.7%, 무슨 의미일까
  나쁨: 추석 성수기 바가지요금 적발 기준 및 처벌 규정 총정리
  좋음: 추석 바가지요금 신고 방법, 어디에 하나

[출력] 다른 말 없이 JSON 문자열 배열만. 예: ["제목1","제목2","제목3"]`;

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
      system: SYSTEM,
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
