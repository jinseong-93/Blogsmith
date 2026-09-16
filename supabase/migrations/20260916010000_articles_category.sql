-- 생성 시 함께 추천되는 네이버 블로그 카테고리(지원금·혜택 등) 저장. nullable — 기존 행 영향 없음.
alter table public.articles add column category text;
