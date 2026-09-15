-- 카드 이미지 JSON(썸네일·데이터카드) 저장. nullable — 기존 행 영향 없음 (카드 이미지 스펙 I.4).
alter table public.articles add column cards jsonb;
