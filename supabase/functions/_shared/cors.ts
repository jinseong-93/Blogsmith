// 브라우저에서 Edge Function을 직접 호출하기 위한 CORS 헬퍼.
// MVP는 개인용이라 모든 오리진 허용. 배포 도메인 고정 시 ALLOW_ORIGIN을 좁힌다.
// ponytail: 와일드카드 오리진 — Vercel 도메인 확정되면 환경변수로 제한.

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// OPTIONS 프리플라이트면 응답을 돌려주고, 아니면 null.
export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return null;
}
