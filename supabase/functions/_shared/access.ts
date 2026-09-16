// 접근 제어 — 원고 작성 계열(extract/titles/related/generate)은 can_write=true 계정만 통과,
// source(키워드 검색)는 전체 허용하되 미승인 계정은 하루 3회로 제한(KST 기준 날짜). 사용자 요청,
// 2026-09-16. SUPABASE_SERVICE_ROLE_KEY로 profiles를 직접 읽고 쓴다 — 클라이언트는 이 컬럼에
// 접근 권한이 없다(마이그레이션의 컬럼 grant로 차단). 새 계정을 허용하려면 Supabase 대시보드
// Table Editor에서 profiles.can_write을 true로 바꾸면 된다.
import { corsHeaders } from "./cors.ts";

const DAILY_SEARCH_LIMIT = 5;

type Profile = { can_write: boolean; search_count: number; search_date: string | null };

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

// Deno.env는 함수 안에서만 읽는다 — 모듈 스코프에서 읽으면 이 파일을 import하는 것만으로도
// (예: node --test의 순수 함수 테스트) `Deno`가 없는 런타임에서 즉시 에러가 난다.
function env(name: string): string {
  return Deno.env.get(name) ?? "";
}

async function getProfile(userId: string): Promise<Profile | undefined> {
  const res = await fetch(
    `${env("SUPABASE_URL")}/rest/v1/profiles?id=eq.${userId}&select=can_write,search_count,search_date`,
    {
      headers: {
        apikey: env("SUPABASE_SERVICE_ROLE_KEY"),
        authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
    },
  );
  if (!res.ok) return undefined;
  const rows = (await res.json()) as Profile[];
  return rows[0];
}

async function patchProfile(userId: string, patch: Record<string, unknown>): Promise<void> {
  await fetch(`${env("SUPABASE_URL")}/rest/v1/profiles?id=eq.${userId}`, {
    method: "PATCH",
    headers: {
      apikey: env("SUPABASE_SERVICE_ROLE_KEY"),
      authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`,
      "content-type": "application/json",
      prefer: "return=minimal",
    },
    body: JSON.stringify(patch),
  });
}

// KST(UTC+9) 기준 오늘 날짜 — "하루 3회"가 한국 시간 자정에 리셋되게. now는 테스트용 주입.
export function kstDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 오늘 검색 횟수 — 저장된 날짜가 오늘이 아니면(날짜가 바뀌었으면) 0으로 본다. 순수 함수, 테스트 대상.
export function todaysCount(profile: Profile | undefined, today: string): number {
  if (!profile || profile.search_date !== today) return 0;
  return profile.search_count;
}

// 원고 작성 계열(extract/titles/related/generate) — can_write 계정만 통과.
export async function requireWriter(userId: string, req: Request): Promise<Response | null> {
  const profile = await getProfile(userId);
  if (profile?.can_write) return null;
  return json(req, { error: "권한이 없어요. 원고 작성은 승인된 계정만 할 수 있어요." }, 403);
}

// 키워드 검색(source) — can_write 계정은 무제한, 아니면 하루 3회. 통과할 때 카운트를 올려 기록한다.
export async function checkSearchLimit(userId: string, req: Request): Promise<Response | null> {
  const profile = await getProfile(userId);
  if (profile?.can_write) return null;
  const today = kstDateString();
  const count = todaysCount(profile, today);
  if (count >= DAILY_SEARCH_LIMIT) {
    return json(
      req,
      { error: `오늘 키워드 검색 ${DAILY_SEARCH_LIMIT}회를 다 썼어요. 내일 다시 시도해 주세요.` },
      429,
    );
  }
  await patchProfile(userId, { search_count: count + 1, search_date: today });
  return null;
}
