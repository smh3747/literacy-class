// step693: 점수 대기 글 한 번에 채점·학생 대기 안내·다른 AI 확인·채점 실패 가르기 회귀 게이트 (읽기 전용 — lib는 import만)
//
// ▶ lib/pendingBatch.js · lib/aiProbe.js · lib/gradeDefer.js(POLL_ 문구) · lib/opsReport.js(splitGradeFailures) 수정 시 커밋 전 실행:
//     node scripts/gate-pending-batch.js
//   고정하는 것: 학급 60초 4건 상한(나중 채점과 같은 값), 오래 기다린 글부터, 구글 거절이 이어지면 멈춤과 그 문구,
//   그사이 채점된 글 건너뛰기, 학생 안내 문구, 확인 질문의 5분 제한·본문 미전송, 채점 서버(ai.js)·프롬프트 미접촉.

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

;(async () => {
  const root = path.join(__dirname, '..')
  const imp = (rel) => import(pathToFileURL(path.join(root, rel)).href)
  const src = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
  const pb = await imp('lib/pendingBatch.js')
  const gd = await imp('lib/gradeDefer.js')
  const pr = await imp('lib/aiProbe.js')
  const ops = await imp('lib/opsReport.js')

  const results = []
  const rec = (name, pass, detail = '') => results.push({ name, pass, detail })

  // ── 학급 상한 ──
  rec('상한 값이 나중 채점과 같다(4건·60초)', pb.BATCH_CLASS_CAP === gd.CLASS_CAP && pb.BATCH_CLASS_WINDOW_MS === gd.CLASS_CAP_WINDOW_MS && gd.CLASS_CAP === 4 && gd.CLASS_CAP_WINDOW_MS === 60000)
  rec('3건까지는 바로 시작', pb.nextStartDelay([0, 1000, 2000], 3000) === 0)
  rec('4건이 찼으면 가장 오래된 것이 60초 지날 때까지', pb.nextStartDelay([0, 1000, 2000, 3000], 4000) === 56000, String(pb.nextStartDelay([0, 1000, 2000, 3000], 4000)))
  rec('60초 지난 시작은 세지 않는다', pb.nextStartDelay([0, 1000, 2000, 3000], 61000) === 0)
  rec('5건이면 뒤에서 4번째 기준', pb.nextStartDelay([0, 10000, 20000, 30000, 40000], 41000) === 29000, String(pb.nextStartDelay([0, 10000, 20000, 30000, 40000], 41000)))

  // ── 실패 종류 ──
  rec('혼잡 표식은 busy', pb.failKindOf({ error: 'x', code: 'AI_CONGESTED' }) === 'busy')
  rec('503 문구는 busy', pb.failKindOf({ error: '[GoogleGenerativeAI Error]: [503 Service Unavailable] high demand' }) === 'busy')
  rec('시간 초과 안내는 busy', pb.failKindOf({ error: 'AI가 응답하지 않습니다. 잠시 후 다시 시도해주세요.' }) === 'busy')
  rec('하루 한도는 daily', pb.failKindOf({ error: 'AI 일일 한도에 도달했어요' }) === 'daily' && pb.failKindOf({ error: 'quota PerDay exceeded 429' }) === 'daily')
  rec('그 밖은 other', pb.failKindOf({ error: '평가기준이 없는 주제' }) === 'other' && pb.failKindOf({ error: '글 내용 없음' }) === 'other')

  // ── 실행기 ──
  const mk = (id, created, classId = 'A') => ({ sub: { id, created_at: created }, topic: {}, classId })
  const fakeClock = () => { let t = 0; return { now: () => t, sleep: async (ms) => { t += ms }, tick: (ms) => { t += ms } } }
  {
    const c = fakeClock(); const order = []
    const r = await pb.runPendingBatch([mk('b', '2026-12-08T03:02:00Z'), mk('a', '2026-12-08T03:01:00Z'), mk('c', '2026-12-08T03:03:00Z')], {
      now: c.now, sleep: c.sleep, claim: async () => true, regrade: async (it) => { order.push(it.sub.id); c.tick(5000); return { success: true } },
    })
    rec('오래 기다린 글부터 채점', order.join('') === 'abc', order.join(''))
    rec('모두 되면 done, 3편 채점', r.state === 'done' && r.graded === 3 && r.left === 0 && r.total === 3)
    rec('끝 문구', pb.progressText(r) === '3편 중 3편 채점했어요.', pb.progressText(r))
  }
  {
    const c = fakeClock(); let calls = 0
    const r = await pb.runPendingBatch([1, 2, 3, 4, 5].map(i => mk('s' + i, `2026-12-08T03:0${i}:00Z`)), {
      now: c.now, sleep: c.sleep, claim: async () => true, regrade: async () => { calls++; c.tick(30000); return { success: false, error: 'x', code: 'AI_CONGESTED' } },
    })
    rec('구글 거절이 2번 이어지면 멈춘다(나머지는 부르지 않는다)', r.state === 'busy' && calls === pb.BATCH_STOP_AFTER && calls === 2 && r.graded === 0 && r.left === 5, `calls=${calls}`)
    rec('멈춤 문구', pb.progressText(r) === '5편 중 0편 채점했어요. 구글 AI가 아직 바빠요. 잠시 뒤 다시 눌러 주세요.', pb.progressText(r))
    rec('멈춤 문구 상수', pb.BATCH_BUSY_MESSAGE === '구글 AI가 아직 바빠요. 잠시 뒤 다시 눌러 주세요.')
  }
  {
    const c = fakeClock(); const seq = [false, true, false, true]; let i = 0
    const r = await pb.runPendingBatch([1, 2, 3, 4].map(k => mk('s' + k, `2026-12-08T03:0${k}:00Z`)), {
      now: c.now, sleep: c.sleep, claim: async () => true, regrade: async () => { c.tick(5000); return seq[i++] ? { success: true } : { success: false, error: '503' } },
    })
    rec('거절이 한 번씩 끼면 멈추지 않고, 남은 글이 있으면 안내한다', r.state === 'busy' && r.graded === 2 && r.left === 2, JSON.stringify(r))
  }
  {
    const c = fakeClock(); let calls = 0
    const r = await pb.runPendingBatch([mk('a', '1'), mk('b', '2'), mk('c', '3')], {
      now: c.now, sleep: c.sleep, claim: async (it) => it.sub.id !== 'b', regrade: async (it) => { calls++; return it.sub.id === 'c' ? { success: false, error: '평가기준이 없는 주제' } : { success: true } },
    })
    rec('그사이 채점된 글은 건너뛰고(재채점 없음), 다른 이유로 안 된 글은 그 글만 넘어간다', r.state === 'done' && calls === 2 && r.graded === 1 && r.already === 1 && r.skipped === 1 && r.left === 0, JSON.stringify(r))
    rec('끝 문구에 두 수를 적는다', pb.progressText(r) === '3편 중 1편 채점했어요. (그사이 점수가 나온 글 1편, 채점하지 못한 글 1편)', pb.progressText(r))
  }
  {
    const c = fakeClock(); const starts = []
    const r = await pb.runPendingBatch([1, 2, 3, 4, 5, 6].map(k => mk('s' + k, `2026-12-08T03:0${k}:00Z`)), {
      now: c.now, sleep: c.sleep, claim: async () => true, regrade: async () => { starts.push(c.now()); c.tick(2000); return { success: true } },
    })
    const in60 = (t) => starts.filter(x => x > t - 60000 && x <= t).length
    rec('한 반에서 60초 안에 4건을 넘겨 시작하지 않는다', r.graded === 6 && starts.every(t => in60(t) <= 4) && starts[4] >= 60000, starts.join(','))
  }
  {
    const c = fakeClock(); const starts = []
    await pb.runPendingBatch([1, 2, 3, 4, 5, 6].map(k => mk('s' + k, `2026-12-08T03:0${k}:00Z`, k % 2 ? 'A' : 'B')), {
      now: c.now, sleep: c.sleep, claim: async () => true, regrade: async () => { starts.push(c.now()); c.tick(2000); return { success: true } },
    })
    rec('상한은 반마다 따로 센다(두 반 3건씩은 쉬지 않는다)', starts[5] < 60000, starts.join(','))
  }
  {
    const c = fakeClock(); let calls = 0
    const r = await pb.runPendingBatch([mk('a', '1'), mk('b', '2')], { now: c.now, sleep: c.sleep, claim: async () => true, regrade: async () => { calls++; return { success: false, error: '일일 한도 도달' } } })
    rec('하루 한도면 바로 멈춘다', r.state === 'daily' && calls === 1 && pb.progressText(r).endsWith(pb.BATCH_DAILY_MESSAGE))
  }
  {
    const c = fakeClock()
    const r = await pb.runPendingBatch([mk('a', '1'), mk('b', '2')], { now: c.now, sleep: c.sleep, claim: async () => true, regrade: async (it) => (it.sub.id === 'a' ? { success: false, already: true } : { success: true }) })
    rec('서버가 "이미 채점됨"이라고 답한 글은 그사이 점수가 나온 글로 센다', r.state === 'done' && r.graded === 1 && r.already === 1 && r.left === 0, JSON.stringify(r))
  }

  // ── 학생 대기 안내 ──
  rec('멈춘 뒤 안내 문구', gd.POLL_STOPPED_TEXT === '아직 점수가 나오지 않았어요. 이 주제를 다시 열면 이어서 채점해요. 급하면 선생님께 말해 주세요.')
  rec('묻는 동안 안내 문구(종전 그대로)', gd.POLL_WAIT_TEXT === '이 화면을 켜 두면 점수가 나오는 대로 보여 드려요.')
  const badge = src('components/GradePendingBadge.js')
  rec('배지: 최대 횟수를 다 쓰면 멈춘 안내로 바꾼다', /else setGaveUp\(true\)/.test(badge) && /gaveUp \? POLL_STOPPED_TEXT : POLL_WAIT_TEXT/.test(badge) && !/켜 두면 점수가/.test(badge))
  rec('배지: 횟수·간격은 그대로(30회·20초·30초)', gd.POLL_MAX_TRIES === 30 && gd.POLL_FIRST_MS === 20000 && gd.POLL_INTERVAL_MS === 30000)

  // ── 다른 AI 확인 ──
  rec('5분 제한', pr.PROBE_EVERY_MS === 300000 && pr.shouldProbe(0, 1000) === true && pr.shouldProbe(1000, 1000 + 299999) === false && pr.shouldProbe(1000, 1000 + 300000) === true)
  rec('경로 값은 글 먼저 저장(deferred)', pr.PROBE_PATH === 'deferred')
  const probeSrv = src('lib/aiProbe.server.js')
  rec('확인 질문은 고정 문장만 보낸다(본문·학생 정보 없음)', /text: PROBE_QUESTION/.test(probeSrv) && !/essay|essay_text|realname|username/.test(probeSrv))
  rec('확인 기록에 열쇠·모델 이름·응답을 넣지 않는다', /insert\(\{\s*class_id: classId, ok: r\.ok, ms: r\.ms, status: r\.status,\s*reason:/.test(probeSrv))
  rec('표가 없으면 구글을 부르기 전에 끝난다', probeSrv.indexOf("skipped: 'no_table'") > 0 && probeSrv.indexOf("skipped: 'no_table'") < probeSrv.indexOf('await askOnce('))
  const att = src('pages/api/grading-attempt.js')
  rec('부르는 곳은 제출 기록 API 한 곳, 기다리지 않는다', /path === PROBE_PATH/.test(att) && /waitUntil\(p\)/.test(att) && !/await runAiProbe/.test(att))
  const ai = src('pages/api/ai.js')
  rec('채점 서버(ai.js)는 확인 장치·한 번에 채점을 모른다', !/aiProbe|pendingBatch|ai_probes/.test(ai))

  // ── 경보: 자동 재시도 실패 때도 검사 ──
  const bf = src('pages/api/grade-backfill.js')
  rec('나중 채점 실패 때 경보 검사를 응답과 따로 부른다', /runOpsAlertCheck\(admin\)/.test(bf) && /waitUntil\(p\)/.test(bf) && !/await runOpsAlertCheck/.test(bf))
  rec('경보 30분 제한은 그대로', ops.ALERT_COOLDOWN_MS === 30 * 60000)

  // ── 한 번에 채점: 기존 재평가 경로 ──
  const comp = src('components/PendingGradeBatch.js')
  // step696: 채점은 서버 경로(pages/api/grade-pending.js)로 한다. 권한·열쇠·저장 검사는 scripts/gate-grade-internal.js
  rec('컴포넌트는 서버 경로를 부르고 프롬프트를 모른다', comp.includes("fetch('/api/grade-pending'") && !comp.includes('prompts.server'))
  rec('학급 상한에 걸리면 쉬었다가 같은 글을 다시 부탁한다', comp.includes("data.reason === 'class_cap' && i < BATCH_CAP_RETRIES") && pb.BATCH_CAP_RETRY_MS === 15000 && pb.BATCH_CAP_RETRIES === 6)
  rec('시험 반은 관리자 목록에서 뺀다', /TEST_CLASS_ID/.test(comp))
  const rg = src('lib/regrade.js')
  rec('재평가 도우미: classId가 있을 때만 넘긴다', /const aiOpts = opts\.classId \? \{ classId: opts\.classId \} : \{\}/.test(rg) && /callAI\('regrade', \{[\s\S]*?\}, aiOpts\)/.test(rg))
  const tsub = src('pages/teacher/submissions.js')
  rec('교사 화면: 엿보기·열쇠 없음이면 버튼을 그리지 않는다', (tsub.match(/<PendingGradeBatch /g) || []).length === 2 && (tsub.match(/disabled=\{isImpersonating \|\| !hasApiKey/g) || []).length === 2)
  rec('교사 화면: 글마다 [이 글 다시 평가]가 조건 없이 있다(대기 글에도 보인다)', /regradeOne\(s, displayStudentName\(selectedStudent\.profile\)\)\}\s*\n\s*disabled=\{regrading === s\.id \|\| bulkRegrading\}/.test(tsub))
  const card = src('components/OpsReportCard.js')
  rec('관리자 카드: 대기 글 줄 아래 [지금 채점하기]', /<PendingGradeBatch compact label="지금 채점하기"/.test(card) && /id: 'pendingNow'/.test(src('lib/opsReport.js')))

  // ── 채점 실패 가르기 ──
  const T = (s) => `2026-12-08T03:${s}Z`
  const attempts = [
    { user_id: 'u1', started_at: T('00:00'), last_try_at: T('00:00'), finished_at: T('00:40') },
    { user_id: 'u2', started_at: T('10:00'), last_try_at: T('10:00'), finished_at: null },
  ]
  const defs = [{ user_id: 'u1', created_at: T('00:38') }]
  const kinds = ops.splitGradeFailures([
    { user_id: 'u1', created_at: T('00:37') },   // 누름 안
    { user_id: 'u1', created_at: T('00:44') },   // 결과 받은 뒤 5초 안
    { user_id: 'u1', created_at: T('02:00') },   // 받아 둔 글의 다시 시도
    { user_id: 'u2', created_at: T('11:30') },   // 결과 못 받은 시도 안
    { user_id: 'u2', created_at: T('20:00') },   // 받아 둔 글 없음
    { user_id: null, created_at: T('02:00') },   // 누구 것인지 모름
    { user_id: 'u9', created_at: T('02:00') },   // 시도 기록 없던 때
  ], attempts, defs)
  rec('가르기: 누름 안·직후는 눌렀을 때, 받아 둔 글이 있고 누름 밖이면 다시 시도', kinds.join(',') === 'press,press,auto,press,press,press,press', kinds.join(','))
  const allText = src('lib/opsReport.js')
  rec('보고 줄 이름 두 개', allText.includes("row('학생이 눌렀을 때 실패'") && allText.includes("row('서버가 대신 다시 시도하다 실패'"))
  rec('다른 AI 줄 문구', allText.includes("row('구글이 바빴던 때 다른 AI는', `${cnt(s.probe.n)}번 중 ${cnt(s.probe.ok)}번 됐어요`"))

  // ── 학생 화면 문구 ──
  const stu = src('pages/student/index.js')
  rec('변화 검사 문구: 바로 앞에 낸 글', (stu.match(/바로 앞에 낸 글이랑 거의 똑같아요/g) || []).length === 2 && !/처음 글이랑/.test(stu))
  rec('변화 검사 기준은 그대로(90%·7%, 85%·10%)', /requireChange && sim >= 0\.9 && lenDiff < longer\.length \* 0\.07/.test(stu) && /sim >= 0\.85 && lenDiff < longer\.length \* 0\.1\)/.test(stu))
  rec('교정 0건 안내(미뤄짐·건너뜀과 구분)', /맞춤법 틀린 곳을 찾지 못했어요/.test(stu) && /strict_status !== 'pending' && currentSub\?\.strict_status !== 'skipped'/.test(stu))

  let fail = 0
  for (const r of results) { if (!r.pass) fail++; console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${!r.pass && r.detail ? '  → ' + r.detail : ''}`) }
  console.log(`\n${results.length - fail}/${results.length} PASS`)
  process.exit(fail ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
