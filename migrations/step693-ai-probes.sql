-- step693: 다른 AI 확인 기록 — 구글 AI가 바빠서 글을 먼저 받아 둘 때, 다른 AI에 한 줄 질문 1개를 보내 됐는지만 적는다.
-- 배경: 12/8 11:55~13:13 구글 AI가 78분 넘게 거절·멈춤. "메인이 막힐 때 다른 AI는 되는가"를 모르면 "조언 먼저" 계획을 판단할 수 없다.
-- 적용: Supabase SQL Editor에서 수동 실행. 멱등(여러 번 실행해도 안전).
-- 적용 전: 코드는 이 표가 없으면 확인 질문을 보내지 않고 조용히 건너뛴다(채점·제출과 무관). 운영 보고의 그 줄만 나오지 않는다.
-- 개인정보: 글 본문·실명·학생 id·열쇠·모델 이름·응답 내용을 저장하지 않는다. 학급 id와 성공 여부·걸린 시간만.
-- 쓰기·읽기: 서비스 롤 전용(lib/aiProbe.server.js, lib/opsReport.server.js). RLS를 켜고 정책을 두지 않아 브라우저에서는 읽기·쓰기가 모두 막힌다.
-- 빈도: 전체 5분에 1회 이하.

create table if not exists ai_probes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- 방금 글을 먼저 받아 둔 학생의 학급(classes.id). 그 학급 열쇠로 물었다.
  class_id uuid,
  -- 다른 AI가 답했는가.
  ok boolean not null,
  -- 걸린 시간(ms). 시간 초과는 약 20000.
  ms integer,
  -- 응답 상태 번호(200·429·503 등). 시간 초과·연결 실패는 null.
  status integer,
  -- 그 글이 보류된 이유('busy503' | 'limit' | 'timeout'). 모르면 null.
  reason text
);

create index if not exists idx_ai_probes_created on ai_probes (created_at desc);

alter table ai_probes enable row level security;

-- 검증 1: select count(*) from ai_probes;  → 0
-- 검증 2: select relrowsecurity from pg_class where relname = 'ai_probes';  → true
-- 검증 3: select count(*) from pg_policies where tablename = 'ai_probes';  → 0
