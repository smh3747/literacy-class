-- step707: 제출 시도의 고유 번호(submit_key) — 같은 시도는 한 번만 저장되게 한다.
-- 2026-12-15 Supabase SQL Editor에서 적용 완료(칸 생성, 채워진 행 0). 다시 실행해도 안전하다.
-- 옛 길(학생 화면이 직접 저장)은 이 칸을 쓰지 않는다. 새 길(pages/api/submit-essay.js)로 낸 글에만 값이 들어가므로
-- "새 길로 낸 글"의 표식으로도 쓴다.

alter table submissions add column if not exists submit_key uuid;
create unique index if not exists submissions_submit_key_uniq on submissions (submit_key) where submit_key is not null;

-- 확인
-- select column_name, data_type, is_nullable from information_schema.columns where table_name = 'submissions' and column_name = 'submit_key';
-- select indexname, indexdef from pg_indexes where tablename = 'submissions' and indexname = 'submissions_submit_key_uniq';
-- select count(*) as filled from submissions where submit_key is not null;
