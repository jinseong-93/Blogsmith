-- 원고 삭제 — 본인 행만 (웹사이트 디자인 적용 G, 2026-09-16 사용자 결정). 카드는 같은 행의 jsonb
-- 컬럼이라 원고 삭제 시 같이 지워진다 — 별도 정리 불필요.
grant delete on public.articles to authenticated;

create policy "articles_delete_own" on public.articles
  for delete to authenticated
  using ((select auth.uid()) = user_id);
