// step696: 서버 내부 채점(담임·관리자가 대기 글을 평소 방식으로 채점) 회귀 게이트
//
// ▶ pages/api/ai.js · pages/api/grade-pending.js 수정 시 커밋 전 실행:  node scripts/gate-grade-internal.js
//   채점 서버를 가짜 DB·가짜 구글로 실제로 돌려(scripts/gate-stubs/), 구글에 보내려던 글자를 가로채 견준다.
//   고정하는 것:
//     ① 같은 글을 옛 길(학생 토큰)과 새 길(서버 내부 표식)로 채점할 때 프롬프트·모델 설정·열쇠가 글자 단위로 같다(첫 글·수정본)
//     ② 요청 본문(req.body)으로는 표식을 켤 수 없다
//     ③ 표식 없는 옛 길의 프롬프트가 BASE 커밋의 ai.js와 같다(학생이 직접 제출하는 흐름 불변)
//     ④ 앞 글 찾기: 새 길은 그 글보다 먼저 낸 글만 본다
//     ⑤ 새 경로의 권한(담임·관리자), "대기 글만", 저장 필드
//   BASE: step696 직전 커밋. ai.js의 채점 재료를 의도적으로 바꾸는 커밋에서는 BASE를 그 직전 커밋으로 옮긴다.
//   (lib/prompts.server.js가 바뀌어도 BASE와 지금의 ai.js가 같은 lib를 읽으므로 이 게이트는 그대로 통과한다.)

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { execFileSync } = require('child_process')
const { register } = require('node:module')

const BASE = '835572a'
const root = path.join(__dirname, '..')
const tmpDir = path.join(root, '.gate-tmp')

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://gate.invalid'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service'
delete process.env.GRADE_DEFER_OFF
delete process.env.SYSTEM_GEMINI_API_KEY
const quiet = { log: console.log, warn: console.warn, error: console.error }
const mute = (on) => { console.log = on ? () => {} : quiet.log; console.warn = on ? () => {} : quiet.warn; console.error = on ? () => {} : quiet.error }

const RUBRICS = [{ name: '내용', score: 40, hint: '주제에 맞는 내용을 썼는가' }, { name: '구성', score: 30, hint: '처음·가운데·끝이 있는가' }, { name: '표현', score: 30, hint: '알맞은 낱말과 문장을 썼는가' }]
const ESSAY1 = '나는 주말에 가족과 함께 공원에 갔다. 날씨가 맑아서 기분이 좋았다. 동생과 자전거를 타고 놀았다. 다음에도 또 가고 싶다.'
const ESSAY2 = '나는 지난 주말에 가족과 함께 집 근처 공원에 갔다. 하늘이 맑고 바람이 시원해서 기분이 좋았다. 동생과 자전거를 타고 연못을 한 바퀴 돌았다. 연못에는 오리가 세 마리 있었다. 다음에는 친구도 데리고 가고 싶다.'
const ESSAY3 = '나는 지난 주말에 공원에 갔다. 오리를 보았다. 재미있었다. 끝.'
const FIRST = '우리 반에서 가장 기억에 남는 일은 운동회다. 나는 이어달리기 선수로 뛰었다. 넘어질 뻔했지만 끝까지 달렸다. 친구들이 응원해 줘서 힘이 났다.'
const scored = (o) => ({ scores: [30, 20, 20], total_score: 70, max_score: 100, corrections: [{ original: '갔다', correction: '갔습니다', reason: '예시' }], feedback_overall: '잘 썼어요.', feedback_good: '좋아요.', feedback_improve: '더 자세히 써 보세요.', improve_examples: [], grade_status: null, grade_reason: null, grade_tries: 0, grade_claimed_at: null, deleted_at: null, ...o })
const waiting = (o) => ({ scores: null, total_score: null, max_score: null, corrections: [], feedback_overall: null, feedback_good: null, feedback_improve: null, improve_examples: null, grade_status: 'pending', grade_reason: 'busy503', grade_tries: 0, grade_claimed_at: null, deleted_at: null, ...o })
const freshDb = (withLater) => ({
  profiles: [
    { id: 'stu1', role: 'student', class_id: 'C1' }, { id: 'stu2', role: 'student', class_id: 'C2' },
    { id: 'tea1', role: 'teacher', class_id: 'C1' }, { id: 'tea2', role: 'teacher', class_id: 'C2' }, { id: 'adm', role: 'admin', class_id: null },
  ],
  classes: [{ id: 'C1', teacher_id: 'tea1', grade: 5, api_key: null }, { id: 'C2', teacher_id: 'tea2', grade: 6, api_key: null }],
  class_secrets: [{ class_id: 'C1', api_key: 'KEY-C1' }, { class_id: 'C2', api_key: 'KEY-C2' }],
  topics: [{ id: 'T1', rubrics: RUBRICS }, { id: 'T2', rubrics: RUBRICS }],
  submissions: [
    scored({ id: 'S1', user_id: 'stu1', topic_id: 'T1', topic_title: '주말에 한 일', topic_description: '주말에 한 일을 써 보세요.', attempt: 1, essay_text: ESSAY1, created_at: '2026-12-08T03:00:00.000Z' }),
    waiting({ id: 'S2', user_id: 'stu1', topic_id: 'T1', topic_title: '주말에 한 일', topic_description: '주말에 한 일을 써 보세요.', attempt: 2, essay_text: ESSAY2, created_at: '2026-12-08T03:10:00.000Z' }),
    ...(withLater ? [scored({ id: 'S3', user_id: 'stu1', topic_id: 'T1', topic_title: '주말에 한 일', topic_description: '주말에 한 일을 써 보세요.', attempt: 3, essay_text: ESSAY3, total_score: 55, scores: [20, 15, 20], created_at: '2026-12-08T03:20:00.000Z' })] : []),
    waiting({ id: 'F1', user_id: 'stu1', topic_id: 'T2', topic_title: '기억에 남는 일', topic_description: '기억에 남는 일을 써 보세요.', attempt: 1, essay_text: FIRST, created_at: '2026-12-08T03:30:00.000Z' }),
  ],
  error_logs: [], notifications: [], correction_alerts: [], grading_attempts: [],
})
const ANSWER = { scores: [35, 25, 25], total: 85, overall: '글이 더 좋아졌어요.', good: '자세히 썼어요.', improve: '느낌을 더 써 보세요.', corrections: [], rubric_reasons: ['가', '나', '다'], improve_examples: [], score_drop_reason: '' }

;(async () => {
  register(pathToFileURL(path.join(__dirname, 'gate-stubs', 'loader.mjs')))
  const imp = (file) => import(pathToFileURL(file).href)
  const results = []
  const rec = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail: String(detail) })
  let baseOk = true
  try {
    fs.mkdirSync(path.join(tmpDir, 'api'), { recursive: true })
    fs.writeFileSync(path.join(tmpDir, 'api', 'ai-base.js'), execFileSync('git', ['show', `${BASE}:pages/api/ai.js`], { cwd: root, maxBuffer: 16 * 1024 * 1024 }))
  } catch (e) { baseOk = false }

  mute(true)
  const ai = (await imp(path.join(root, 'pages/api/ai.js'))).default
  const route = (await imp(path.join(root, 'pages/api/grade-pending.js'))).default
  const aiBase = baseOk ? (await imp(path.join(tmpDir, 'api', 'ai-base.js'))).default : null
  const peak = await imp(path.join(root, 'lib/peakWindow.js'))
  const thr = await imp(path.join(root, 'lib/apiThrottle.js'))
  mute(false)

  const reset = (withLater = false) => {
    globalThis.__gate = { db: freshDb(withLater), tokens: { 'tok-stu1': 'stu1', 'tok-stu2': 'stu2', 'tok-tea1': 'tea1', 'tok-tea2': 'tea2', 'tok-adm': 'adm' }, sent: [], writes: [], answer: JSON.parse(JSON.stringify(ANSWER)) }
    peak._reset(); thr._reset()
  }
  const mkRes = () => ({ code: 200, body: null, status(c) { this.code = c; return this }, json(o) { this.body = o; return this } })
  const call = async (handler, req) => { const res = mkRes(); mute(true); try { await handler(req, res) } finally { mute(false) } return { res, sent: globalThis.__gate.sent.slice(), writes: globalThis.__gate.writes.slice(), db: globalThis.__gate.db } }
  const rewriteBody = (extra = {}) => ({ type: 'rewriteGrading', payload: { topic: { title: '주말에 한 일', description: '주말에 한 일을 써 보세요.' }, rewriteEssay: ESSAY2, rubrics: RUBRICS, topicId: 'T1' }, ...extra })
  const firstBody = (extra = {}) => ({ type: 'grading', payload: { topic: { title: '기억에 남는 일', description: '기억에 남는 일을 써 보세요.' }, essay: FIRST, rubrics: RUBRICS }, ...extra })
  const sig = (sent) => JSON.stringify(sent.map(s => [s.apiKey, s.model, s.config, s.prompt]))
  const postRoute = (token, id) => ({ method: 'POST', body: { accessToken: token, submissionId: id } })

  // ── ① 옛 길 = 새 길(수정본) ──
  reset(); const oldRw = await call(ai, { method: 'POST', body: rewriteBody({ accessToken: 'tok-stu1' }) })
  reset(); const newRw = await call(route, postRoute('tok-adm', 'S2'))
  rec('수정본: 옛 길(학생 토큰)이 구글을 1번 부른다', oldRw.res.code === 200 && oldRw.sent.length === 1, `code=${oldRw.res.code} n=${oldRw.sent.length}`)
  rec('수정본: 프롬프트에 앞 글 본문이 들어 있다(견주는 채점)', oldRw.sent[0] && oldRw.sent[0].prompt.includes(ESSAY1) && oldRw.sent[0].prompt.includes(ESSAY2))
  rec('수정본: 새 길(관리자, 서버 경로)의 프롬프트·모델 설정·열쇠가 옛 길과 글자 단위로 같다', newRw.sent.length === 1 && sig(newRw.sent) === sig(oldRw.sent), `n=${newRw.sent.length} body=${JSON.stringify(newRw.res.body)}`)
  rec('수정본: 메인 모델 하나만 부른다', newRw.sent.every(s => s.model === 'gemini-3.1-flash-lite') && newRw.sent[0].apiKey === 'KEY-C1')
  { const s2 = newRw.db.submissions.find(s => s.id === 'S2')
    rec('수정본: 저장은 점수·끝남 표식, 재평가 표시는 붙지 않는다', newRw.res.body && newRw.res.body.status === 'done' && s2.grade_status === 'done' && s2.total_score === 85 && s2.grade_claimed_at === null && s2.re_graded_at === undefined && s2.previous_total_score === undefined, JSON.stringify(newRw.res.body))
    rec('수정본: 학생에게 점수 알림 1건', newRw.db.notifications.length === 1 && newRw.db.notifications[0].recipient_id === 'stu1' && newRw.db.notifications[0].title === '✅ 기다리던 점수가 나왔어요') }
  reset(); const teaRw = await call(route, postRoute('tok-tea1', 'S2'))
  rec('수정본: 담임이 불러도 같은 프롬프트', sig(teaRw.sent) === sig(oldRw.sent) && teaRw.res.body.status === 'done')

  // ── ① 옛 길 = 새 길(첫 글, 맞춤법 전용 검사 포함) ──
  reset(); const oldFi = await call(ai, { method: 'POST', body: firstBody({ accessToken: 'tok-stu1' }) })
  reset(); const newFi = await call(route, postRoute('tok-adm', 'F1'))
  rec('첫 글: 옛 길이 맞춤법 전용 검사와 채점 2번을 부른다', oldFi.res.code === 200 && oldFi.sent.length === 2, `n=${oldFi.sent.length}`)
  rec('첫 글: 새 길의 프롬프트·모델 설정·열쇠가 옛 길과 글자 단위로 같다(2번 모두)', newFi.sent.length === 2 && sig(newFi.sent) === sig(oldFi.sent), `n=${newFi.sent.length} body=${JSON.stringify(newFi.res.body)}`)
  { const f1 = newFi.db.submissions.find(s => s.id === 'F1')
    rec('첫 글: 저장에 맞춤법 검사 상태가 함께 들어간다', f1.grade_status === 'done' && f1.total_score === 85 && f1.strict_status === 'done', `${f1.grade_status} ${f1.total_score} ${f1.strict_status}`) }

  // ── ③ 표식 없는 옛 길 = BASE 커밋 ──
  if (aiBase) {
    reset(); const baseRw = await call(aiBase, { method: 'POST', body: rewriteBody({ accessToken: 'tok-stu1' }) })
    reset(); const baseFi = await call(aiBase, { method: 'POST', body: firstBody({ accessToken: 'tok-stu1' }) })
    rec(`학생 직접 제출(수정본): 지금 코드의 프롬프트가 ${BASE}와 같다`, baseRw.sent.length === 1 && sig(baseRw.sent) === sig(oldRw.sent))
    rec(`학생 직접 제출(첫 글): 지금 코드의 프롬프트가 ${BASE}와 같다`, baseFi.sent.length === 2 && sig(baseFi.sent) === sig(oldFi.sent))
    rec(`학생 직접 제출: 응답 내용도 ${BASE}와 같다(구간 시간 제외)`, (() => { const strip = (b) => { const r = JSON.parse(JSON.stringify(b.result)); delete r.__timing; delete r.__queueMs; delete r.__callMs; return JSON.stringify(r) }; return strip(baseRw.res.body) === strip(oldRw.res.body) && strip(baseFi.res.body) === strip(oldFi.res.body) })())
    reset(true); const baseLater = await call(aiBase, { method: 'POST', body: rewriteBody({ accessToken: 'tok-stu1' }) })
    reset(true); const nowLater = await call(ai, { method: 'POST', body: rewriteBody({ accessToken: 'tok-stu1' }) })
    rec('학생 직접 제출: 앞 글 찾기는 종전 그대로(가장 최근에 점수 받은 글)', sig(baseLater.sent) === sig(nowLater.sent) && nowLater.sent[0].prompt.includes(ESSAY3))
  } else rec(`BASE 커밋(${BASE})의 ai.js를 꺼내지 못했다`, false, 'git show 실패')

  // ── ④ 앞 글 찾기 순서 ──
  reset(true); const newLater = await call(route, postRoute('tok-adm', 'S2'))
  rec('새 길: 나중에 낸 글이 먼저 점수를 받았어도, 그 글보다 먼저 낸 글을 앞 글로 잡는다', newLater.sent.length === 1 && sig(newLater.sent) === sig(oldRw.sent) && !newLater.sent[0].prompt.includes(ESSAY3))

  // ── ② 본문으로는 표식을 켤 수 없다 ──
  const fake = { internalBackfill: true, internalSubject: { userId: 'stu1', classId: 'C1', before: '2026-12-08T03:10:00.000Z' } }
  reset(); const b1 = await call(ai, { method: 'POST', body: rewriteBody(fake) })
  rec('본문에 표식 이름을 넣고 토큰 없이 보내면 401, 구글을 부르지 않는다', b1.res.code === 401 && b1.sent.length === 0, `code=${b1.res.code}`)
  reset(); const b2 = await call(ai, { method: 'POST', body: rewriteBody({ ...fake, accessToken: 'tok-stu2' }) })
  rec('본문에 표식 이름을 넣어도 토큰 주인(다른 반 학생)의 열쇠·자기 글로만 채점한다', b2.res.code === 200 && b2.sent.length === 1 && b2.sent[0].apiKey === 'KEY-C2' && !b2.sent[0].prompt.includes(ESSAY1), `key=${b2.sent[0] && b2.sent[0].apiKey}`)
  reset(); const b3 = await call(ai, { method: 'POST', internalSubject: fake.internalSubject, body: rewriteBody() })
  rec('요청 객체에 학생 표식만 있고 서버 내부 표식(internalBackfill)이 없으면 켜지지 않는다(401)', b3.res.code === 401 && b3.sent.length === 0)
  reset(); const b4 = await call(ai, { method: 'POST', internalBackfill: true, internalSubject: fake.internalSubject, body: { type: 'regrade', payload: { topic: { title: 'x' }, essay: ESSAY1, rubrics: RUBRICS } } })
  rec('채점 2종이 아니면 표식이 켜지지 않는다(401)', b4.res.code === 401 && b4.sent.length === 0)
  reset(); const b5 = await call(ai, { method: 'POST', internalBackfill: true, internalSubject: { userId: 'stu1' }, body: rewriteBody() })
  rec('학급 id가 없으면 표식이 켜지지 않는다(401)', b5.res.code === 401 && b5.sent.length === 0)
  { const src = fs.readFileSync(path.join(root, 'pages/api/ai.js'), 'utf8')
    rec('코드: 표식은 req의 속성에서만 읽는다(req.body·payload에서 읽는 줄이 없다)', /req\.internalBackfill === true && req\.internalSubject/.test(src) && !/body\??\.internalSubject|payload\??\.internalSubject|body\??\.internalBackfill/.test(src) && !/const \{[^}]*internalSubject[^}]*\} = req\.body/.test(src))
    rec('코드: 표식을 쓰는 곳은 서버 경로 한 곳(grade-pending)', (() => { const hits = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.js$/.test(f.name) && /internalSubject/.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(root, p).replace(/\\/g, '/')) } }; ['pages', 'components', 'lib'].forEach(d => walk(path.join(root, d))); return hits.sort().join(',') === 'lib/gradePending.server.js,pages/api/ai.js' })()) }
  // step701: 채점 본체가 lib/gradePending.server.js로 옮겨졌다. 아래 소스 검사는 그 파일을 본다(버튼 경로는 권한 확인 뒤 본체만 부른다).
  { const routeSrc = fs.readFileSync(path.join(root, 'pages/api/grade-pending.js'), 'utf8')
    rec('코드(step701): 버튼 경로는 권한 확인 뒤 본체 한 번만 부른다', routeSrc.includes('return res.status(200).json(await gradeWaitingSubmission(admin, sub, classId))') && !/aiHandler|internalSubject/.test(routeSrc)) }

  // ── ⑤ 새 경로의 권한과 "대기 글만" ──
  reset(); const p1 = await call(route, postRoute('tok-stu1', 'S2'))
  rec('학생은 이 경로를 쓸 수 없다(자기 글이어도 403)', p1.res.code === 403 && p1.sent.length === 0 && p1.writes.length === 0, `code=${p1.res.code}`)
  reset(); const p2 = await call(route, postRoute('tok-tea2', 'S2'))
  rec('다른 반 담임은 403, 아무것도 쓰지 않는다', p2.res.code === 403 && p2.sent.length === 0 && p2.writes.length === 0, `code=${p2.res.code}`)
  reset(); const p3 = await call(route, { method: 'POST', body: { submissionId: 'S2' } })
  rec('토큰이 없으면 401', p3.res.code === 401 && p3.sent.length === 0)
  reset(); const p4 = await call(route, postRoute('tok-adm', 'S1'))
  rec('이미 점수가 있는 글은 채점하지 않는다(구글 호출·쓰기 없음)', p4.res.code === 200 && p4.sent.length === 0 && p4.writes.length === 0 && p4.db.submissions.find(s => s.id === 'S1').total_score === 70, JSON.stringify(p4.res.body))
  reset(); const p5 = await call(route, postRoute('tok-adm', 'nope'))
  rec('없는 글은 404', p5.res.code === 404 && p5.sent.length === 0)
  reset(); globalThis.__gate.db.submissions.find(s => s.id === 'S2').grade_claimed_at = new Date(Date.now() - 10000).toISOString()
  const p6 = await call(route, postRoute('tok-adm', 'S2'))
  rec('다른 곳에서 방금 잡은 글(90초 안)은 건너뛴다', p6.res.body && p6.res.body.reason === 'claimed' && p6.sent.length === 0)
  reset(); globalThis.__gate.fail = '[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/: [503 Service Unavailable] The model is overloaded.'
  const p7 = await call(route, postRoute('tok-adm', 'S2'))
  { const s2 = p7.db.submissions.find(s => s.id === 'S2')
    rec('구글이 거절하면 대기 그대로 두고, 화면이 알아볼 혼잡 표식을 돌려준다', p7.res.code === 200 && p7.res.body.reason === 'ai_failed' && p7.res.body.code === 'AI_CONGESTED' && s2.grade_status === 'pending' && s2.total_score === null, JSON.stringify(p7.res.body))
    rec('구글이 거절해도 보조 모델로 넘어가지 않는다(메인만)', p7.sent.length >= 1 && p7.sent.every(s => s.model === 'gemini-3.1-flash-lite'), p7.sent.map(s => s.model).join(','))
    rec('실패 응답에 "글 먼저 저장" 표식(defer)을 싣지 않는다', p7.res.body.defer === undefined)
    rec('실패 기록은 그 학생·그 반으로 남는다(관리자 것이 아니다)', p7.db.error_logs.some(l => l.user_id === 'stu1' && l.class_id === 'C1' && l.role === 'student') && !p7.db.error_logs.some(l => l.user_id === 'adm')) }
  { const src = fs.readFileSync(path.join(root, 'lib/gradePending.server.js'), 'utf8')
    rec('코드: 상한은 자동 채점과 같은 함수·같은 값', /underClassCap\(count\)/.test(src) && /CLASS_CAP_WINDOW_MS/.test(src) && /isClaimable\(sub\.grade_claimed_at/.test(src))
    rec('코드: 저장은 대기 글일 때만(조건부)', /\.update\(fields\)\.eq\('id', sub\.id\)\.in\('grade_status', WAITING\)/.test(src))
    rec('코드: 응답에 본문·열쇠를 싣지 않는다', !/essay_text[^,\n]*\}\)\s*$/m.test(src) && !/json\([^)]*apiKey/.test(src)) }
  { const comp = fs.readFileSync(path.join(root, 'components/PendingGradeBatch.js'), 'utf8')
    rec('버튼: 새 서버 경로를 부르고, 재평가 함수는 부르지 않는다', /fetch\('\/api\/grade-pending'/.test(comp) && !/regradeSubmission/.test(comp))
    rec('버튼: 화면은 글 본문을 받지 않는다', /select\('id, user_id, topic_id, created_at'\)/.test(comp) && !/essay_text|select\('\*'\)/.test(comp))
    rec('버튼: 시험 반은 따로 세어 따로 보여 준다', /testOnly \? TEST_CLASS_ID : classId/.test(comp) && /`시험 반 \$\{count\}편 채점하기`/.test(comp) && /<PendingGradeBatch compact testOnly \/>/.test(fs.readFileSync(path.join(root, 'components/OpsReportCard.js'), 'utf8'))) }
  // (step696 커밋 때는 여기서 "자동 채점·프롬프트·맞춤법 규칙·저장 필드·학생 화면이 BASE 뒤로 안 바뀜"도 봤다. 다른 세션의 커밋이 들어오면 늘 깨지는 검사라 뺐다. 그 사실은 커밋 때 git show --stat으로 확인한다.)

  // ── ⑥ step701: 서버가 알아서 채점하는 회차 ──
  {
    mute(true)
    const sweep = await imp(path.join(root, 'lib/gradeSweep.server.js'))
    const kick = await imp(path.join(root, 'lib/gradeSweepKick.server.js'))
    const sweepRoute = (await imp(path.join(root, 'pages/api/grade-sweep.js'))).default
    const { createClient } = await imp(path.join(__dirname, 'gate-stubs', 'supabase.mjs'))
    mute(false)
    const admin = createClient()
    const TEST_CLASS = 'f0b64c29-1ec2-45a0-aa20-887b74c991b3'
    const run = async (opts) => { mute(true); try { return await sweep.runGradeSweep(admin, opts) } finally { mute(false) } }
    const NOW = Date.parse('2026-12-08T04:20:00.000Z')

    reset(); const r1 = await run({ trigger: 'backfill', nowMs: NOW })
    { const g = globalThis.__gate, s2 = g.db.submissions.find(s => s.id === 'S2'), f1 = g.db.submissions.find(s => s.id === 'F1'), row = (g.db.grade_sweeps || [])[0]
      rec('자동 채점: 대기 글 2편(수정본·첫 글)을 오래된 것부터 채점한다', r1.ok === true && r1.state === 'done' && r1.graded === 2 && s2.grade_status === 'done' && f1.grade_status === 'done' && s2.total_score === 85, JSON.stringify(r1))
      rec('자동 채점: 구글에 보낸 글자가 학생이 직접 낸 길과 같다(수정본 1번 + 첫 글 2번)', g.sent.length === 3 && sig(g.sent.slice(0, 1)) === sig(oldRw.sent) && sig(g.sent.slice(1)) === sig(oldFi.sent), `n=${g.sent.length}`)
      rec('자동 채점: 메인 모델만, 재평가 표시·이전 점수 백업 없음', g.sent.every(s => s.model === 'gemini-3.1-flash-lite') && s2.re_graded_at === undefined && s2.previous_total_score === undefined && f1.re_graded_at === undefined)
      rec('자동 채점: 이미 점수가 있는 글은 건드리지 않는다', g.db.submissions.find(s => s.id === 'S1').total_score === 70 && !g.writes.some(w => w.table === 'submissions' && (w.ids || []).includes('S1')))
      rec('자동 채점: 학생 알림 2건(버튼과 같은 문구)', g.db.notifications.length === 2 && g.db.notifications.every(n => n.title === '✅ 기다리던 점수가 나왔어요' && n.recipient_id === 'stu1'))
      rec('자동 채점: 회차 기록 1줄(분·깨운 곳·편수·끝난 시각)', row && row.minute === '2026-12-08T04:20' && row.trigger === 'backfill' && row.waiting === 2 && row.graded === 2 && row.graded_test === 0 && row.state === 'done' && !!row.finished_at && !('essay_text' in row) && !('user_id' in row), JSON.stringify(row))
      const r2 = await run({ trigger: 'version', nowMs: NOW + 30000 })
      rec('자동 채점: 같은 분에 두 번째 회차는 물러난다(전체 1분 1회)', r2.skipped === 'empty' || r2.skipped === 'throttled') }

    reset(); { const first = await run({ trigger: 'attempt', nowMs: NOW }); const g = globalThis.__gate
      g.db.submissions.find(s => s.id === 'S2').grade_status = 'pending'; g.sent.length = 0
      const again = await run({ trigger: 'attempt', nowMs: NOW + 20000 })
      rec('자동 채점: 대기 글이 있어도 같은 분이면 채점하지 않는다', first.ok === true && again.skipped === 'throttled' && g.sent.length === 0 && g.db.grade_sweeps.length === 1, JSON.stringify(again))
      const next = await run({ trigger: 'attempt', nowMs: NOW + 61000 })
      rec('자동 채점: 다음 분에는 다시 돈다', next.ok === true && next.graded === 1 && g.db.grade_sweeps.length === 2, JSON.stringify(next)) }

    reset(); globalThis.__gate.noSweepTable = true
    { const r = await run({ trigger: 'cron', nowMs: NOW }); const g = globalThis.__gate
      rec('자동 채점: 표가 없으면 아무것도 하지 않는다(구글 호출·쓰기 없음)', r.skipped === 'no_table' && g.sent.length === 0 && g.writes.length === 0 && g.db.submissions.find(s => s.id === 'S2').grade_status === 'pending', JSON.stringify(r)) }

    reset(); globalThis.__gate.db.submissions.forEach(s => { if (s.grade_status === 'pending') s.grade_status = 'done' })
    { const r = await run({ trigger: 'version', nowMs: NOW }); const g = globalThis.__gate
      rec('자동 채점: 대기 글이 없으면 회차 기록도 남기지 않는다', r.skipped === 'empty' && g.sent.length === 0 && g.writes.length === 0 && !(g.db.grade_sweeps || []).length) }

    reset(); globalThis.__gate.fail = '[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/: [503 Service Unavailable] The model is overloaded.'
    { const r = await run({ trigger: 'backfill', nowMs: NOW }); const g = globalThis.__gate
      rec('자동 채점: 구글 거절이 2번 이어지면 그 회차를 멈추고 글은 대기 그대로', r.ok === true && r.state === 'busy' && r.graded === 0 && r.left === 2 && g.db.submissions.filter(s => s.grade_status === 'pending').length === 2 && g.db.grade_sweeps[0].state === 'busy', JSON.stringify(r))
      rec('자동 채점: 거절돼도 보조 모델로 넘어가지 않는다', g.sent.length >= 1 && g.sent.every(s => s.model === 'gemini-3.1-flash-lite')) }

    reset(); { const g = globalThis.__gate
      g.db.profiles.push({ id: 'stuT', role: 'student', class_id: TEST_CLASS }); g.db.classes.push({ id: TEST_CLASS, teacher_id: 'adm', grade: 5, api_key: null }); g.db.class_secrets.push({ class_id: TEST_CLASS, api_key: 'KEY-T' })
      g.db.submissions.push(waiting({ id: 'TS', user_id: 'stuT', topic_id: 'T2', topic_title: '기억에 남는 일', topic_description: '기억에 남는 일을 써 보세요.', attempt: 1, essay_text: FIRST, created_at: '2026-12-08T03:40:00.000Z' }))
      const r = await run({ trigger: 'version', nowMs: NOW })
      rec('자동 채점: 시험 반 글도 채점하되 편수는 따로 센다', r.graded === 2 && r.gradedTest === 1 && g.db.submissions.find(s => s.id === 'TS').grade_status === 'done' && g.db.grade_sweeps[0].graded === 2 && g.db.grade_sweeps[0].graded_test === 1, JSON.stringify(r)) }

    // 보호된 경로
    process.env.CRON_SECRET = 'gate-secret'
    reset(); const s1 = await call(sweepRoute, { method: 'POST', headers: {}, body: { secret: 'gate-secret' } })
    rec('경로: 비밀 값이 없으면 401, 본문에 넣어도 소용없다(구글 호출·쓰기 없음)', s1.res.code === 401 && s1.sent.length === 0 && s1.writes.length === 0)
    reset(); const s2 = await call(sweepRoute, { method: 'POST', headers: { authorization: 'Bearer wrong' } })
    rec('경로: 비밀 값이 틀리면 401', s2.res.code === 401 && s2.sent.length === 0 && s2.writes.length === 0)
    reset(); const s3 = await call(sweepRoute, { method: 'GET', headers: { authorization: 'Bearer gate-secret' } })
    rec('경로: POST만 받는다', s3.res.code === 405 && s3.sent.length === 0)
    reset(); const s4 = await call(sweepRoute, { method: 'POST', headers: { authorization: 'Bearer gate-secret', 'x-sweep-trigger': '아무 글자' } })
    rec('경로: 비밀 값이 맞으면 돌고, 모르는 깨운 곳 이름은 manual로 적는다. 응답은 편수뿐', s4.res.code === 200 && s4.res.body.graded === 2 && s4.db.grade_sweeps[0].trigger === 'manual' && !/essay|user_id|class/i.test(JSON.stringify(s4.res.body)), JSON.stringify(s4.res.body))
    delete process.env.CRON_SECRET
    reset(); const s5 = await call(sweepRoute, { method: 'POST', headers: { authorization: 'Bearer undefined' } })
    rec('경로: 서버에 비밀 값이 없으면 무조건 거부(500)', s5.res.code === 500 && s5.sent.length === 0)

    // 깨우기
    const realFetch = globalThis.fetch
    const calls = []
    globalThis.fetch = async (url, opts) => { calls.push({ url, opts }); return { ok: true } }
    try {
      delete process.env.GRADE_SWEEP_BASE_URL; delete process.env.VERCEL_PROJECT_PRODUCTION_URL; process.env.CRON_SECRET = 'gate-secret'
      rec('깨우기: 운영 주소가 없으면(로컬) 보내지 않는다', kick.sweepKickPromise('version') === null && calls.length === 0)
      process.env.VERCEL_PROJECT_PRODUCTION_URL = 'example.invalid'; delete process.env.CRON_SECRET
      rec('깨우기: 비밀 값이 없으면 보내지 않는다', kick.sweepKickPromise('version') === null && calls.length === 0)
      process.env.CRON_SECRET = 'gate-secret'
      const p = kick.sweepKickPromise('backfill'); await p
      rec('깨우기: 운영 주소의 보호된 경로로 POST 1번, 비밀 값과 깨운 곳 이름만 싣는다(본문 없음)', calls.length === 1 && calls[0].url === 'https://example.invalid/api/grade-sweep' && calls[0].opts.method === 'POST' && calls[0].opts.headers.authorization === 'Bearer gate-secret' && calls[0].opts.headers['x-sweep-trigger'] === 'backfill' && calls[0].opts.body === undefined, JSON.stringify(calls[0] && calls[0].url))
      rec('깨우기: 같은 서버 인스턴스에서는 1분 안에 다시 보내지 않는다', kick.sweepKickPromise('attempt') === null && kick.kickGradeSweep('version') === false && calls.length === 1)
    } finally { globalThis.fetch = realFetch; delete process.env.CRON_SECRET; delete process.env.VERCEL_PROJECT_PRODUCTION_URL }
    { const k = fs.readFileSync(path.join(root, 'lib/gradeSweepKick.server.js'), 'utf8')
      rec('깨우기 코드: 요청의 Host 값을 쓰지 않는다', !/req\b|headers\.host|x-forwarded/.test(k.replace(/^\/\/.*$/gm, ''))) }
  }

  try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch (_) {}
  let fail = 0
  for (const r of results) { if (!r.pass) fail++; console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${!r.pass && r.detail ? '  → ' + r.detail : ''}`) }
  console.log(`\n${results.length - fail}/${results.length} PASS`)
  process.exit(fail ? 1 : 0)
})().catch(e => { try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch (_) {} ; console.error(e); process.exit(1) })
