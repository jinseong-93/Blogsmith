// 브라우저에서 Edge Function을 직접 호출하기 위한 CORS 헬퍼.
// 허용 오리진 — 운영 도메인 + 로컬 개발(포트 무관, npm run dev가 포트를 계속 바꿔서). 그 외 오리진은
// 프리플라이트에서 막힌다. 실제 보안 경계는 이게 아니라 requireUser/requireWriter의 JWT 검증이지만
// (Bearer 토큰은 어차피 동일 출처 정책 때문에 다른 사이트 JS가 못 읽는다), 위생 차원에서 좁혀둔다.
const PROD_ORIGIN = "https://blogsmith-amber.vercel.app";

function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  return origin === PROD_ORIGIN || /^http:\/\/localhost:\d+$/.test(origin);
}

// 요청마다 호출 — Origin 헤더를 반사(reflect)해야 운영 도메인과 로컬 개발 둘 다 통과시킬 수 있다
// (Access-Control-Allow-Origin은 값 하나만 담을 수 있어 고정 문자열로는 둘 다 못 허용한다).
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": isAllowedOrigin(origin) ? origin : PROD_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

// OPTIONS 프리플라이트면 응답을 돌려주고, 아니면 null.
export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  return null;
}
