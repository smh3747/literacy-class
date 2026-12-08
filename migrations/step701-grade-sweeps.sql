-- step701: 서버가 알아서 채점한 회차 기록 + "전체 1분에 1회" 자리 잡기
-- Supabase SQL Editor에서 수동 실행. 여러 번 실행해도 안전하다.
-- minute(분 단위 시각 글자, 예 '2026-12-09T03:12')가 기본 키라서 같은 분에 두 서버가 시작해도 한쪽만 통과한다.
-- 편수만 적는다(글·학생·학급 정보 없음). 이 표가 없으면 자동 채점은 아무것도 하지 않는다.
-- RLS를 켜고 정책을 두지 않는다. 서버(서비스 롤)만 읽고 쓴다.

create table if not exists grade_sweeps (
  minute text primary key,
  trigger text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  state text,
  waiting int,
  graded int,
  graded_test int,
  already int,
  skipped int,
  left_count int
);
alter table grade_sweeps enable row level security;
create index if not exists grade_sweeps_started_at_idx on grade_sweeps (started_at);
