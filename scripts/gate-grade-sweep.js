// step701: 점수 대기 글 서버 자동 채점 회귀 게이트 (읽기 전용 — lib는 import만, 네트워크·DB 접근 없음)
//
// ▶ lib/gradeSweep.js · lib/gradeSweep.server.js · lib/gradeSweepKick.server.js · lib/congestionDayNotice.server.js
//   · pages/api/grade-sweep.js · pages/api/cron-grade-sweep.js · vercel.json · 깨우는 3곳 수정 시 커밋 전 실행:
//     node scripts/gate-grade-sweep.js
//   고정하는 것: 순서(오래된 글 먼저, 하루 넘은 글은 뒤로), 240초 예산, 전체 1분 1회 열쇠, 구글 거절 2번이면 멈춤,
//   하루 한도에 걸린 반만 빼기, 담임 알림 규칙과 문구, 깨우는 곳 3곳과 크론 배선, 표 SQL, 채점 서버·프롬프트 미접촉.
//   (가짜 DB·가짜 구글로 회차를 실제로 돌리는 검사는 scripts/gate-grade-internal.js ⑥에 있다.)

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

;(async () => {
  const root = path.join(__dirname, '..')
  const imp = (rel) => import(pathToFileURL(path.join(root, rel)).href)
  const src = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
  const code = (rel) => src(rel).replace(/^\s*\/\/.*$/gm, '')   // 주석을 뺀 코드
  const sw = await imp('lib/gradeSweep.js')
  const pb = await imp('lib/pendingBatch.js')
  const gd = await imp('lib/gradeDefer.js')

  const results = []
  const rec = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail: String(detail) })
  const H = 3600000
  const NOW = Date.parse('2026-12-09T03:00:00Z')
  const mk = (id, agoMs, classId = 'A', isTest = false) => ({ sub: { id, created_at: new Date(NOW - agoMs).toISOString() }, classId, isTest })
  const clock = () => { let t = NOW; return { now: () => t, sleep: async (ms) => { t += ms }, tick: (ms) => { t += ms } } }

  // ── 값 ──
  rec('한 회차 240초, 경로 한도 300초 안', sw.SWEEP_BUDGET_MS === 240000 && /maxDuration: 300/.test(src('pages/api/grade-sweep.js')) && /maxDuration: 300/.test(src('pages/api/cron-grade-sweep.js')))
  rec('깨우기는 인스턴스마다 1분 1회, 10초만 기다린다', sw.SWEEP_KICK_EVERY_MS === 60000 && sw.SWEEP_KICK_WAIT_MS === 10000)
  rec('하루 넘으면 뒤로·담임 알림, 알림은 7일에 1회', sw.SWEEP_STUCK_MS === 24 * H && sw.SWEEP_STUCK_NOTICE_EVERY_MS === 7 * 24 * H)
  rec('학급 상한·멈춤은 버튼·자동 채점과 같은 값(60초 4건, 거절 2번)', pb.BATCH_CLASS_CAP === gd.CLASS_CAP && pb.BATCH_CLASS_WINDOW_MS === gd.CLASS_CAP_WINDOW_MS && pb.BATCH_STOP_AFTER === 2)
  rec('깨운 곳 이름은 정해진 5가지', JSON.stringify(sw.SWEEP_TRIGGERS) === JSON.stringify(['backfill', 'attempt', 'version', 'cron', 'manual']))

  // ── 전체 1분 1회 열쇠 ──
  rec('같은 분은 같은 열쇠, 다음 분은 다른 열쇠', sw.minuteKey(Date.parse('2026-12-09T03:12:01Z')) === '2026-12-09T03:12' && sw.minuteKey(Date.parse('2026-12-09T03:12:59Z')) === '2026-12-09T03:12' && sw.minuteKey(Date.parse('2026-12-09T03:13:00Z')) === '2026-12-09T03:13')

  // ── 순서 ──
  {
    const o = sw.sweepOrder([mk('new', 1 * H), mk('old', 5 * H), mk('stuck2', 30 * H), mk('stuck1', 50 * H), mk('mid', 3 * H)], NOW).map(i => i.sub.id)
    rec('하루 안 된 글을 오래된 것부터, 하루 넘은 글은 그 뒤에 오래된 것부터', o.join(',') === 'old,mid,new,stuck1,stuck2', o.join(','))
    rec('빈 목록·빈 값도 받는다', sw.sweepOrder([], NOW).length === 0 && sw.sweepOrder(null, NOW).length === 0)
  }

  // ── 본체의 답 읽기 ──
  rec('채점됨 → 성공', sw.sweepResultOf({ status: 'done', raced: false }).success === true)
  rec('그사이 다른 곳이 채점(raced)·이미 끝난 상태·다른 곳이 잡고 있음 → 건너뜀(already)', sw.sweepResultOf({ status: 'done', raced: true }).already === true && sw.sweepResultOf({ status: 'done' }).success === true && sw.sweepResultOf({ status: 'pending', reason: 'claimed' }).already === true && sw.sweepResultOf({ status: 'graded' }).already === true)
  rec('구글 실패는 오류 글과 혼잡 표식을 그대로 넘긴다', (() => { const r = sw.sweepResultOf({ status: 'pending', reason: 'ai_failed', error: 'x', code: 'AI_CONGESTED' }); return r.success === false && r.code === 'AI_CONGESTED' && pb.failKindOf(r) === 'busy' })())
  rec('학급 상한·평가기준 없음·반 없음·오류는 이번 회차에서 넘긴다(혼잡으로 세지 않는다)', ['class_cap', 'no_rubrics', 'no_class', 'error'].every(k => { const r = sw.sweepResultOf({ status: 'pending', reason: k }); return r.success === false && !r.already && pb.failKindOf(r) === 'other' }) && pb.failKindOf(sw.sweepResultOf(null)) === 'other')

  // ── 실행기 ──
  {
    const c = clock(); const seen = []
    const r = await sw.runSweepCore([mk('b', 1 * H), mk('a', 2 * H), mk('t', 3 * H, 'T', true)], { now: c.now, sleep: c.sleep, gradeOne: async (it) => { seen.push(it.sub.id); c.tick(8000); return { status: 'done', raced: false } } })
    rec('오래된 글부터 다 채점하고, 시험 반은 따로 센다', r.state === 'done' && r.graded === 2 && r.gradedTest === 1 && r.left === 0 && seen.join(',') === 't,a,b', JSON.stringify(r) + seen.join(','))
  }
  {
    const c = clock(); let n = 0
    const items = Array.from({ length: 40 }, (_, i) => mk('s' + i, (50 - i) * 60000, 'C' + (i % 10)))
    const r = await sw.runSweepCore(items, { now: c.now, sleep: c.sleep, gradeOne: async () => { n++; c.tick(10000); return { status: 'done', raced: false } } })
    rec('240초가 지나면 새 글을 시작하지 않고 남긴다', r.state === 'stopped' && n === 24 && r.graded === 24 && r.left === 16, JSON.stringify(r) + ' n=' + n)
  }
  {
    const c = clock(); let n = 0
    const r = await sw.runSweepCore([mk('a', 3 * H), mk('b', 2 * H), mk('c', 1 * H)], { now: c.now, sleep: c.sleep, gradeOne: async () => { n++; return { status: 'pending', reason: 'ai_failed', error: '[503 Service Unavailable] overloaded', code: 'AI_CONGESTED' } } })
    rec('구글 거절이 2번 이어지면 그 회차를 멈춘다(3번째 글은 부르지 않는다)', r.state === 'busy' && n === 2 && r.graded === 0 && r.left === 3, JSON.stringify(r) + ' n=' + n)
  }
  {
    const c = clock(); const seen = []
    const items = [mk('a1', 5 * H, 'A'), mk('b1', 4 * H, 'B'), mk('a2', 3 * H, 'A'), mk('b2', 2 * H, 'B')]
    const r = await sw.runSweepCore(items, { now: c.now, sleep: c.sleep, gradeOne: async (it) => { seen.push(it.sub.id); return it.classId === 'A' ? { status: 'pending', reason: 'ai_failed', error: 'AI 일일 한도에 도달했어요' } : { status: 'done', raced: false } } })
    rec('하루 한도에 걸린 반만 빼고 다른 반은 계속한다', r.graded === 2 && r.skipped === 2 && seen.join(',') === 'a1,b1,b2', JSON.stringify(r) + seen.join(','))
  }
  {
    const c = clock(); const starts = []
    const items = Array.from({ length: 6 }, (_, i) => mk('s' + i, (10 - i) * 60000, 'A'))
    const r = await sw.runSweepCore(items, { now: c.now, sleep: c.sleep, gradeOne: async () => { starts.push(c.now() - NOW); c.tick(5000); return { status: 'done', raced: false } } })
    rec('한 반에서 60초에 4편까지만 시작한다(5번째는 첫 시작 60초 뒤)', r.graded === 6 && starts[4] >= 60000 && starts[3] < 60000, starts.join(','))
  }
  {
    const c = clock()
    const r = await sw.runSweepCore([mk('a', 2 * H), mk('b', 1 * H)], { now: c.now, sleep: c.sleep, gradeOne: async (it) => { if (it.sub.id === 'a') throw new Error('db'); return { status: 'done', raced: true } } })
    rec('본체가 던져도 회차는 이어지고, 그사이 채점된 글은 세지 않는다', r.state === 'done' && r.graded === 0 && r.skipped === 1 && r.already === 1, JSON.stringify(r))
  }

  // ── 담임 알림 ──
  rec('대기 글 알림: 보낸 적 없으면 보냄, 7일 안이면 안 보냄, 7일 지나면 보냄', sw.stuckNoticeDue(null, NOW) && !sw.stuckNoticeDue(NOW - 6 * 24 * H, NOW) && sw.stuckNoticeDue(NOW - 7 * 24 * H, NOW))
  rec('대기 글 알림 문구', sw.STUCK_NOTICE_TITLE === '⏳ 점수를 아직 못 받은 글이 있어요' && sw.stuckNoticeBody(3) === '점수를 아직 못 받은 글이 3편 있어요. 학생 글 보기에서 [한 번에 채점하기]를 눌러 주세요.')
  {
    const since = Date.parse('2026-12-08T12:01:00+09:00'), until = Date.parse('2026-12-08T13:12:00+09:00'), at15 = Date.parse('2026-12-08T15:10:00+09:00')
    rec('혼잡 안내 문구(모두 채점됨)', sw.dayNoticeBody({ since, until, n: 7, left: 0, nowMs: at15 }) === '오늘 12:01부터 13:12까지 구글 AI 서버가 혼잡했어요. 우리 반 글 7편의 점수가 늦게 나왔고, 지금은 모두 채점됐어요. 학생 글은 하나도 없어지지 않았어요.', sw.dayNoticeBody({ since, until, n: 7, left: 0, nowMs: at15 }))
    rec('혼잡 안내 문구(남은 글 있음)', sw.dayNoticeBody({ since, until, n: 7, left: 2, nowMs: at15 }) === '오늘 12:01부터 13:12까지 구글 AI 서버가 혼잡했어요. 우리 반 글 7편 중 2편이 아직 점수를 기다리고 있어요. 학생 글 보기에서 [한 번에 채점하기]를 눌러 주세요. 학생 글은 하나도 없어지지 않았어요.')
    rec('다음 날 보내면 "어제"로 쓴다', sw.dayNoticeBody({ since, until, n: 1, left: 0, nowMs: at15 + 24 * H }).startsWith('어제 12:01부터 13:12까지'))
    rec('혼잡 안내는 반마다 하루 1통(20시간)', sw.DAY_NOTICE_EVERY_MS === 20 * H && sw.DAY_NOTICE_TITLE === '📮 구글 AI 서버가 혼잡했던 날이에요')
    const all = [sw.STUCK_NOTICE_TITLE, sw.stuckNoticeBody(1), sw.DAY_NOTICE_TITLE, sw.dayNoticeBody({ since, until, n: 1, left: 0, nowMs: at15 }), sw.dayNoticeBody({ since, until, n: 2, left: 1, nowMs: at15 })]
    rec('문구에 대시·모델 이름 없음, "~요"로 끝남', !all.some(t => /—|gemini|flash/i.test(t)) && all.every(t => /요\.?$/.test(t)))
  }

  // ── 배선 ──
  {
    const srv = code('lib/gradeSweep.server.js'), kick = code('lib/gradeSweepKick.server.js'), route = code('pages/api/grade-sweep.js'), cron = code('pages/api/cron-grade-sweep.js')
    const day = code('lib/congestionDayNotice.server.js'), core = code('lib/gradePending.server.js')
    rec('자동 채점은 버튼과 같은 본체를 부른다(채점 서버를 직접 부르지 않는다)', srv.includes('gradeWaitingSubmission(admin, fresh, item.classId') && !/aiHandler|internalSubject|prompts\.server/.test(srv))
    rec('대기 글이 없으면 자리를 잡기 전에 끝낸다', srv.indexOf("return { skipped: 'empty' }") > 0 && srv.indexOf("return { skipped: 'empty' }") < srv.indexOf("from('grade_sweeps').insert"))
    rec('기본 키 충돌이면 물러나고, 표가 없으면 무동작', srv.includes("lockErr.code === '23505'") && srv.includes("return { skipped: 'throttled' }") && srv.includes("return { skipped: 'no_table' }"))
    rec('회차 기록에는 편수만 적는다', (() => { const m = srv.match(/from\('grade_sweeps'\)\.update\(\{([\s\S]*?)\}\)/); return !!m && !/essay|user_id|class_id|topic/.test(m[1]) })())
    rec('시험 반 글을 빼지 않는다(편수만 따로)', srv.includes('isTest: isTestClass(classId)') && !/filter\([^)]*isTestClass/.test(srv.split('export async function sendStuckNotices')[0]))
    rec('회차는 던지지 않는다', /catch \(e\) \{[\s\S]*return \{ error: true \}/.test(srv))
    rec('경로: 비밀 값 확인이 먼저, 본문을 읽지 않는다', route.indexOf('req.headers.authorization !== `Bearer ${cronSecret}`') > 0 && route.indexOf('req.headers.authorization') < route.indexOf('runGradeSweep(') && !route.includes('req.body') && !route.includes('req.query'))
    rec('새벽 크론: 비밀 값 확인 → 회차 → 담임 알림', cron.includes('req.headers.authorization !== `Bearer ${cronSecret}`') && cron.indexOf("runGradeSweep(admin, { trigger: 'cron' })") < cron.indexOf('sendStuckNotices(admin)'))
    const vj = JSON.parse(src('vercel.json'))
    rec('vercel.json: 새벽 크론 04:00 KST 등록, 기존 크론 3개 그대로', vj.crons.length === 4 && vj.crons.some(c => c.path === '/api/cron-grade-sweep' && c.schedule === '0 19 * * *') && vj.crons.some(c => c.path === '/api/cron-trash-cleanup' && c.schedule === '0 18 * * *') && vj.crons.some(c => c.path === '/api/cron-admin-trash-cleanup' && c.schedule === '30 18 * * *') && vj.crons.some(c => c.path === '/api/cron-ops-report' && c.schedule === '0 6 * * *'))
    rec('깨우기: 운영 주소 환경 값만 쓰고 10초 뒤 손을 뗀다', kick.includes('process.env.VERCEL_PROJECT_PRODUCTION_URL') && kick.includes('ctrl.abort()') && kick.includes('SWEEP_KICK_WAIT_MS') && kick.includes('now - lastKickMs < SWEEP_KICK_EVERY_MS'))
    const bf = src('pages/api/grade-backfill.js'), ga = code('pages/api/grading-attempt.js'), ver = code('pages/api/version.js')
    rec('깨우는 곳 ①: 받아 둔 글 채점 성공 직후 1줄(저장된 때만)', bf.split('gradeSweepKick').length === 2 && /if \(saved && saved\.length\) \{ try \{ waitUntil\(import\('\.\.\/\.\.\/lib\/gradeSweepKick\.server'\)\.then\(m => m\.sweepKickPromise\('backfill'\)\)/.test(bf))
    rec('깨우는 곳 ②: 점수가 바로 나온 제출의 완료 기록(받아 둠·안전 필터 제외)', ga.includes("if (path && path !== PROBE_PATH && path !== 'safety_blocked') kickGradeSweep('attempt')"))
    rec('깨우는 곳 ③: 버전 확인(요청에서 아무것도 읽지 않는다)', ver.includes("kickGradeSweep('version')") && !/req\.(body|query|headers)/.test(ver) && ver.includes("res.status(200).json({ buildId: process.env.NEXT_PUBLIC_BUILD_ID || 'unknown' })"))
    rec('깨우는 곳은 3곳뿐', (() => { const hits = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.js$/.test(f.name) && /gradeSweepKick/.test(fs.readFileSync(p, 'utf8').replace(/^\s*\/\/.*$/gm, ''))) hits.push(path.relative(root, p).replace(/\\/g, '/')) } }; ['pages', 'components'].forEach(d => walk(path.join(root, d))); return hits.sort().join(',') === 'pages/api/grade-backfill.js,pages/api/grading-attempt.js,pages/api/version.js' })())
    rec('혼잡 안내: 풀린 혼잡만, 반마다 하루 1통, 시험 반 제외, 던지지 않는다', day.includes('if (!ep || ep.ongoing || ep.clearedAt == null) return') && day.includes('DAY_NOTICE_EVERY_MS') && day.includes('isTestClass(c)') && /catch \(e\) \{[\s\S]*return \{ error: true \}/.test(day))
    rec('혼잡 안내는 15시 운영 보고 크론이 보고를 만든 뒤 부른다', (() => { const c = code('pages/api/cron-ops-report.js'); return c.indexOf('buildAndSaveReport(') > 0 && c.indexOf('buildAndSaveReport(') < c.indexOf('sendCongestionDayNotices(admin)') })())
    rec('대기 글 알림: 시험 반 제외, 7일 1회 확인 뒤 보냄', srv.includes('!isTestClass(c)') && srv.includes('stuckNoticeDue(') && srv.includes("link: '/teacher/submissions'"))
    rec('본체: 재평가 표시·이전 점수 백업을 쓰지 않는다', !/re_graded_at|previous_total_score|previous_scores/.test(core))
    const sql = src('migrations/step701-grade-sweeps.sql')
    rec('SQL: minute 기본 키, RLS 켬, 정책 없음, 여러 번 실행해도 안전', /create table if not exists grade_sweeps/.test(sql) && /minute text primary key/.test(sql) && /enable row level security/.test(sql) && !/create policy/i.test(sql) && /create index if not exists/.test(sql))
    rec('SQL 컬럼이 코드가 쓰는 이름과 같다', ['trigger', 'started_at', 'finished_at', 'state', 'waiting', 'graded', 'graded_test', 'already', 'skipped', 'left_count'].every(c => new RegExp(`\\n\\s+${c} `).test(sql)) && ['finished_at', 'state', 'graded', 'graded_test', 'already', 'skipped', 'left_count'].every(c => srv.includes(c)))
    const ops = code('lib/opsReport.js'), opsSrv = code('lib/opsReport.server.js')
    rec('운영 보고: "서버가 알아서 채점한 글" 줄(운영 반 편수, 판정 색 없음)', ops.includes("row('서버가 알아서 채점한 글'") && ops.includes('sweepGraded') && opsSrv.includes("from('grade_sweeps').select('started_at, graded, skipped')") && !/sweepGraded[^\n]*flag:/.test(ops))
    rec('채점 서버·프롬프트·맞춤법 규칙은 이 장치를 모른다', !['pages/api/ai.js', 'lib/prompts.server.js', 'lib/koreanRules.js', 'lib/gradeRow.js'].some(f => /gradeSweep|grade-sweep/.test(src(f))))
  }

  let fail = 0
  for (const r of results) {
    if (!r.pass) fail++
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass || !r.detail ? '' : '  ← ' + r.detail}`)
  }
  console.log(`\n${results.length - fail}/${results.length} PASS`)
  if (fail > 0) process.exitCode = 1
})().catch(e => {
  console.error('게이트 실행 실패:', e)
  process.exitCode = 1
})
