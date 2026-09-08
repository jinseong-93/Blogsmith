// URL 본문 추출 엔드포인트 — 주소를 받아 서버가 fetch 후 기사 본문만 평문으로 반환 (LLM 프롬프트용 RAG 입력)
import { extract } from "@extractus/article-extractor";
import { CORS_HEADERS, preflight } from "../_shared/cors.ts";

const FETCH_TIMEOUT_MS = 12_000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

// sanitize된 추출 HTML → 평문. article-extractor가 script/style은 이미 제거하므로 태그 제거 + 기본 엔티티만.
// ponytail: 정규식 태그 제거 + 엔티티 6종. 표/코드 구조 보존이 필요하면 linkedom 도입.
function htmlToText(html: string): string {
  return html
    .replace(/<\/(p|div|h[1-6]|li|br|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let url: string;
  try {
    url = new URL(String((await req.json()).url)).href;
  } catch {
    return json({ error: "invalid url" }, 400);
  }
  if (!/^https?:$/.test(new URL(url).protocol)) {
    return json({ error: "invalid url" }, 400);
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    // ponytail: 본문 크기 상한 없음 — 개인용. 악성/거대 페이지 대비하려면 content-length 체크 추가.
    // ponytail: res.text()는 UTF-8 고정 — EUC-KR 등 레거시 인코딩 한국 사이트는 깨짐. 2026년엔 드물어 보류.
    const article = await extract(
      url,
      {},
      { headers: { "user-agent": UA }, signal: ctrl.signal },
    );
    if (!article?.content) return json({ error: "extraction failed" }, 422);

    const text = htmlToText(article.content);
    return json({
      url,
      title: article.title ?? null,
      text,
      length: text.length,
      byline: article.author ?? null,
      published: article.published ?? null,
    });
  } catch (e) {
    const failed = e instanceof Error && e.name === "AbortError";
    return json(
      { error: failed ? "fetch timeout" : "extraction failed" },
      failed ? 504 : 422,
    );
  } finally {
    clearTimeout(timer);
  }
});
