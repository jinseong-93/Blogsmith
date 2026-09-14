// Supabase 클라이언트 — 카카오 로그인 세션과 DB(profiles·articles) 접근. Edge Function 호출은 App의 callFn(raw fetch) 그대로.
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
