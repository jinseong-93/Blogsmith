-- 접근 제어 — 원고 작성 계열(extract/titles/related/generate)은 can_write=true 계정만, source
-- (키워드 검색)는 전체 허용하되 미승인 계정은 하루 3회로 제한 (사용자 요청, 2026-09-16).
-- 클라이언트는 이 컬럼들을 못 건드린다 — SELECT는 되지만(본인 행), UPDATE 컬럼 grant를 안 줘서
-- 앱의 nickname 저장 경로로도 못 바꾼다. Edge Function이 SUPABASE_SERVICE_ROLE_KEY로만 갱신한다.
alter table public.profiles add column can_write boolean not null default false;
alter table public.profiles add column search_count integer not null default 0;
alter table public.profiles add column search_date date;

-- 지금 있는 계정(=배포 전 만든 본인 계정)은 그랜드파더링으로 전부 허용 처리.
update public.profiles set can_write = true;
