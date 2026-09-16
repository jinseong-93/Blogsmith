// 로그인 사용자 확인 — Authorization Bearer의 Supabase 사용자 JWT를 프로젝트 JWKS(ES256)로 검증. anon/publishable 키만으로는 통과 못 한다.
// 게이트웨이 verify_jwt는 publishable 키도 통과시켜서(실측) 함수 안에서 한 번 더 막는다. Anthropic 비용·fetch 릴레이 보호.
import { createRemoteJWKSet, jwtVerify } from "jose";
import { corsHeaders } from "./cors.ts";

const ISSUER = `${Deno.env.get("SUPABASE_URL")}/auth/v1`;
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));

// 로그인 사용자면 { userId }, 아니면 401 Response. 호출부는 `auth instanceof Response`로 분기한다
// (userId가 접근 제어 — `_shared/access.ts` requireWriter·checkSearchLimit — 에 필요해졌다, 2026-09-16).
export async function requireUser(req: Request): Promise<Response | { userId: string }> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWKS, {
        issuer: ISSUER,
        audience: "authenticated",
      });
      if (payload.role === "authenticated" && payload.sub) {
        return { userId: payload.sub };
      }
    } catch {
      // 서명·만료·발급자 불일치 — 아래 401로
    }
  }
  return new Response(JSON.stringify({ error: "login required" }), {
    status: 401,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}
