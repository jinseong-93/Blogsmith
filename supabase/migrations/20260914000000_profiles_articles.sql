-- 카카오 로그인 사용자 프로필(닉네임) + 생성 원고 저장. RLS로 본인 행만 접근한다.

-- ── profiles ─────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 클라이언트는 닉네임만 바꿀 수 있다. 행 생성은 아래 트리거 전용.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (nickname) on public.profiles to authenticated;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 가입 시 프로필 생성. 카카오 닉네임은 supabase/auth kakao provider가 raw_user_meta_data.name 에 넣는다.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'name'), 20), ''), '사용자')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── articles ─────────────────────────────────────────────────────────────
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  keyword text not null,
  title text not null,
  body text not null,                        -- 생성 원고 원문(구조화 텍스트, ## / ** 포함)
  intent_type text not null,                 -- prompts.ts INTENT_BLOCKS 슬러그
  source_urls text[] not null default '{}',  -- [주 출처, 참고...] — 추출 성공한 것만
  model text not null,
  input_tokens integer not null,
  output_tokens integer not null,
  cost_usd numeric(10, 6) not null,          -- 생성 시점 단가표 기준 추정치(박제)
  created_at timestamptz not null default now()
);

create index articles_user_created_idx on public.articles (user_id, created_at desc);

alter table public.articles enable row level security;

create policy "articles_select_own" on public.articles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "articles_insert_own" on public.articles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- 수정·삭제는 요청 범위 밖 — 권한 자체를 주지 않는다.
revoke update, delete on public.articles from anon, authenticated;
