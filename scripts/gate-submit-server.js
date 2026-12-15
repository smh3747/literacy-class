// step706: 제출 구조 공사(서버가 먼저 저장하고 같은 요청에서 채점)의 회귀 게이트 — 1단계: 순수 함수 (읽기 전용)
//
// ▶ lib/submitServer.js · lib/submitKey.js · pages/student/index.js 제출부 수정 시 커밋 전 필수:
//     node scripts/gate-submit-server.js
//   고정하는 것: 스위치(값이 없으면 아무도 쓰지 않는다, off가 가장 우선), 회차 계산·수정 횟수 제한·같은 글 막기가
//               옛 길(학생 화면)과 같은 답, 멈춤 문구가 옛 길과 글자까지 같다, 먼저 저장하는 행의 칸,
//               교사 목록에서 숨기는 기준(90초), 시도 번호(같은 글이면 같은 번호), 옛 길의 제출 코드가 그대로다.
//   서버 경로(pages/api/submit-essay.js)의 프롬프트 글자 비교는 scripts/gate-grade-internal.js가 맡는다.

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { register } = require('node:module')

;(async () => {
  const root = path.join(__dirname, '..')
  register(pathToFileURL(path.join(__dirname, 'gate-stubs', 'loader.mjs')))   // 확장자 없는 상대 경로 가져오기용
  const imp = (rel) => import(pathToFileURL(path.join(root, rel)).href)
  const S = await imp('lib/submitServer.js')
  const K = await imp('lib/submitKey.js')
  const G = await imp('lib/sameEssayGuard.js')
  const D = await imp('lib/gradeDefer.js')
  const P = await imp('lib/gradeStatus.js')
  const T = await imp('lib/testStudent.js')
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
  const results = []
  const rec = (name, pass, detail) => results.push({ name, pass: !!pass, detail: detail || '' })
  const TEST = 'f0b64c29-1ec2-45a0-aa20-887b74c991b3'
  const MINE = '11111111-2222-3333-4444-555555555555'
  const OTHER = '99999999-2222-3333-4444-555555555555'

  // ── 스위치 ──
  rec('스위치: 이름과 시험 반 id', S.SUBMIT_SERVER_ENV === 'NEXT_PUBLIC_SUBMIT_SERVER' && S.SUBMIT_TEST_CLASS_ID === TEST && S.SUBMIT_TEST_CLASS_ID === T.TEST_CLASS_ID && S.SUBMIT_TEST_CLASS_ID === D.FORCE_DEFER_CLASS_ID)
  rec('스위치: 기본값은 off(1·2단계에서는 아무도 쓰지 않는다)', S.SUBMIT_SERVER_DEFAULT === 'off')
  rec('스위치: 값이 없으면 어느 반도 켜지지 않는다', [undefined, null, '', '  '].every(v => !S.isServerSubmitClass(TEST, v) && !S.isServerSubmitClass(MINE, v)))
  rec('스위치: off면 전부 꺼짐(대소문자·공백 무관)', ['off', 'OFF', ' Off '].every(v => !S.isServerSubmitClass(TEST, v) && !S.isServerSubmitClass(MINE, v)))
  rec('스위치: off가 다른 값과 섞여 있어도 전부 꺼짐(되돌리기 우선)', !S.isServerSubmitClass(TEST, 'all,off') && !S.isServerSubmitClass(MINE, `${MINE}, off`) && !S.isServerSubmitClass(TEST, 'test off'))
  rec('스위치: test면 시험 반만', S.isServerSubmitClass(TEST, 'test') && !S.isServerSubmitClass(MINE, 'test') && !S.isServerSubmitClass(OTHER, 'TEST'))
  rec('스위치: all이면 모든 반', S.isServerSubmitClass(TEST, 'all') && S.isServerSubmitClass(MINE, 'all') && S.isServerSubmitClass(OTHER, 'ALL'))
  rec('스위치: 학급 id 목록이면 그 반만(시험 반은 test를 함께 적어야 켜진다)', S.isServerSubmitClass(MINE, MINE) && !S.isServerSubmitClass(OTHER, MINE) && !S.isServerSubmitClass(TEST, MINE) && S.isServerSubmitClass(TEST, `test,${MINE}`) && S.isServerSubmitClass(MINE, `test, ${MINE}`) && S.isServerSubmitClass(OTHER, `${MINE}\n${OTHER}`))
  rec('스위치: 학급 id가 없으면 꺼짐', !S.isServerSubmitClass(null, 'all') && !S.isServerSubmitClass('', 'all') && !S.isServerSubmitClass(undefined, 'test'))
  rec('스위치: 기본값을 test로 넘기면 값이 없을 때 시험 반만(3단계에서 쓸 모양)', S.isServerSubmitClass(TEST, '', 'test') && !S.isServerSubmitClass(MINE, undefined, 'test') && !S.isServerSubmitClass(TEST, 'off', 'test'))

  // ── 회차·수정 횟수 제한: 옛 길과 같은 답 ──
  //   아래 oldRewrite는 pages/student/index.js submitRewrite의 계산을 글자 그대로 옮긴 것(그 코드가 그대로인지는 아래 소스 검사가 본다).
  const oldRewrite = (existingSubs, todayTopic) => {
    const maxRewrites = todayTopic?.max_rewrites !== undefined && todayTopic?.max_rewrites !== null
      ? todayTopic.max_rewrites : 1
    if (maxRewrites === 0) return { stop: 'no_rewrite', nextAttempt: null, maxRewrites }
    let nextAttempt = 2
    if (existingSubs && existingSubs.length > 0) {
      const maxAtt = Math.max(...existingSubs.map(s => s.attempt || 1))
      nextAttempt = maxAtt + 1
      if (maxAtt >= 1 + maxRewrites) {
        const allowed = existingSubs.filter(s => (s.attempt || 1) === maxAtt).some(s => s.extra_rewrite_allowed)
        if (!allowed) return { stop: 'limit', nextAttempt: null, maxRewrites }
      }
    }
    return { stop: null, nextAttempt, maxRewrites }
  }
  {
    const rowSets = [null, [], [{ attempt: 1 }], [{}], [{ attempt: 1 }, { attempt: 2 }], [{ attempt: 1 }, { attempt: 2, extra_rewrite_allowed: true }],
      [{ attempt: 1, extra_rewrite_allowed: true }, { attempt: 2 }], [{ attempt: 1 }, { attempt: 2 }, { attempt: 2, extra_rewrite_allowed: true }],
      [{ attempt: 1 }, { attempt: 2 }, { attempt: 3 }, { attempt: 4 }], [{ attempt: 1 }, { attempt: 2 }, { attempt: 3 }, { attempt: 4, extra_rewrite_allowed: true }],
      [{ attempt: 4, extra_rewrite_allowed: false }, { attempt: 4, extra_rewrite_allowed: true }], [{ attempt: 15, extra_rewrite_allowed: true }], [{ attempt: 15 }],
      [{ attempt: 1, extra_rewrite_allowed: true }], [{ attempt: 2 }, { attempt: 1 }], [{ attempt: 3 }]]
    const maxes = [undefined, null, 0, 1, 2, 3, 10]
    let n = 0, bad = []
    for (const rows of rowSets) for (const m of maxes) {
      n++
      const a = JSON.stringify(oldRewrite(rows, { max_rewrites: m })), b = JSON.stringify(S.nextAttemptOf(rows, m))
      if (a !== b) bad.push(`${JSON.stringify(rows)} max=${m}: 옛 ${a} 새 ${b}`)
    }
    rec(`회차·수정 횟수 제한: 옛 길과 같은 답(${n}가지)`, bad.length === 0, bad.slice(0, 2).join(' / '))
  }
  rec('회차: 낸 글이 없어도 수정본은 2회차부터(옛 길과 같음)', S.nextAttemptOf([], 3).nextAttempt === 2 && S.nextAttemptOf(null, undefined).nextAttempt === 2)
  rec('회차: 최대 수정 3회면 4회차까지, 그다음은 멈춤', S.nextAttemptOf([{ attempt: 3 }], 3).nextAttempt === 4 && S.nextAttemptOf([{ attempt: 4 }], 3).stop === 'limit')
  rec('회차: 담임이 기회를 더 주면 다음 회차', S.nextAttemptOf([{ attempt: 4, extra_rewrite_allowed: true }], 3).nextAttempt === 5)
  rec('회차: 같은 회차 행이 여럿이면 어느 행의 허가든 인정', S.nextAttemptOf([{ attempt: 4 }, { attempt: 4, extra_rewrite_allowed: true }], 3).nextAttempt === 5)
  rec('회차: 최대 수정 0이면 수정 불가', S.nextAttemptOf([{ attempt: 1 }], 0).stop === 'no_rewrite')

  // ── 제출 전 확인 ──
  const rows3 = [{ attempt: 1, essay_text: '첫 글' }, { attempt: 2, essay_text: '둘째 글' }, { attempt: 3, essay_text: '셋째 글' }]
  rec('첫 글: 낸 글이 없으면 1회차', JSON.stringify(S.precheckSubmit({ phase: 'first', text: '가', rows: [] })) === JSON.stringify({ stop: null, attempt: 1, maxRewrites: null }))
  rec('첫 글: 이미 낸 글이 있으면 멈춤(글이 달라도)', S.precheckSubmit({ phase: 'first', text: '다른 글', rows: [{ attempt: 1, essay_text: '첫 글' }] }).stop === 'exists' && S.precheckSubmit({ phase: 'first', text: '첫 글', rows: rows3 }).stop === 'exists')
  rec('수정본: 다른 글이면 다음 회차', JSON.stringify(S.precheckSubmit({ phase: 'rewrite', text: '넷째 글', rows: rows3, maxRewrites: 3 })) === JSON.stringify({ stop: null, attempt: 4, maxRewrites: 3 }))
  rec('수정본: 가장 최근 회차와 같은 글이면 "이미 제출됨"(화면은 바로 앞 글 검사를 먼저 하고 온다)', S.precheckSubmit({ phase: 'rewrite', text: '셋째  글\n', rows: rows3, maxRewrites: 3 }).stop === 'same_already')
  rec('수정본: 한 회차 건너 앞 글과 같으면 막음', S.precheckSubmit({ phase: 'rewrite', text: '첫 글', rows: rows3, maxRewrites: 3 }).stop === 'same_block')
  rec('수정본: 같은 글 검사가 수정 횟수 검사보다 먼저(옛 길 순서)', S.precheckSubmit({ phase: 'rewrite', text: '셋째 글', rows: rows3, maxRewrites: 1 }).stop === 'same_already' && S.precheckSubmit({ phase: 'rewrite', text: '셋째 글', rows: rows3, maxRewrites: 0 }).stop === 'same_already')
  rec('수정본: 횟수 소진·수정 불가', S.precheckSubmit({ phase: 'rewrite', text: '넷째 글', rows: rows3, maxRewrites: 1 }).stop === 'limit' && S.precheckSubmit({ phase: 'rewrite', text: '넷째 글', rows: rows3, maxRewrites: 0 }).stop === 'no_rewrite')
  {
    // 같은 글 판정이 704와 같은 답(화면이 그 글을 모르는 경우)
    const texts = ['첫 글', '둘째 글', '셋째 글', '셋째글', '넷째 글', '']
    const bad = texts.filter(t => {
      const v = G.sameEssayVerdict({ text: t, shownEssay: '화면이 아는 다른 글', rows: rows3 })
      const want = v === 'already' ? 'same_already' : v === 'block' ? 'same_block' : null
      const got = S.precheckSubmit({ phase: 'rewrite', text: t, rows: rows3, maxRewrites: 10 }).stop
      return want !== got
    })
    rec('수정본: 같은 글 판정이 704(lib/sameEssayGuard.js)와 같은 답', bad.length === 0, bad.join(','))
  }

  // ── 멈춤 문구: 옛 길과 글자까지 같다 ──
  const home = read('pages/student/index.js')
  rec('문구: 이미 낸 글이 있음', home.includes(`alert('${S.submitStopText('exists')}')`))
  rec('문구: 수정 불가', home.includes(`return alert('${S.submitStopText('no_rewrite')}')`))
  rec('문구: 횟수 소진', S.submitStopText('limit', { maxRewrites: 3 }) === '수정 횟수를 모두 사용했어요 (3회).\n더 고치고 싶으면 선생님께 수정 기회를 요청할 수 있어요!' && home.includes('`수정 횟수를 모두 사용했어요 (${maxRewrites}회).\\n` +\n            `더 고치고 싶으면 선생님께 수정 기회를 요청할 수 있어요!`'))
  rec('문구: 그 밖은 null(같은 글 2종은 704 문구를 쓴다)', S.submitStopText('same_block') === null && S.submitStopText(null) === null)

  // ── 옛 길의 제출 코드가 그대로다(스위치가 꺼진 반은 달라지지 않는다) ──
  const rwStart = home.indexOf('const submitRewrite = async () => {')
  const rw = home.slice(rwStart, home.indexOf("console.error('수정본 제출 오류:'", rwStart))
  const first = home.slice(home.indexOf('const submitEssay = async () => {'), home.indexOf('// 수정본 제출'))
  rec('옛 길(수정본): 회차 계산 코드 그대로', rw.includes("const maxRewrites = todayTopic?.max_rewrites !== undefined && todayTopic?.max_rewrites !== null\n      ? todayTopic.max_rewrites : 1") && rw.includes('if (maxRewrites === 0) {') && rw.includes('let nextAttempt = 2') && rw.includes('const maxAtt = Math.max(...existingSubs.map(s => s.attempt || 1))') && rw.includes('nextAttempt = maxAtt + 1') && rw.includes('if (maxAtt >= 1 + maxRewrites) {') && rw.includes('const allowed = existingSubs.filter(s => (s.attempt || 1) === maxAtt).some(s => s.extra_rewrite_allowed)'))
  rec('옛 길(수정본): 변화 검사 기준 그대로(90%·7% 차단, 85%·10% 확인 창)', rw.includes('if (requireChange && sim >= 0.9 && lenDiff < longer.length * 0.07) {') && rw.includes('if (sim >= 0.85 && lenDiff < longer.length * 0.1) {'))
  rec('옛 길: 시간 잠금 검사 그대로(첫 글·수정본)', [first, rw].every(s => s.includes('const lock = checkTimeLock(todayTopic)') && s.includes('canUseLockGrace({ lock, passedAt: lockPassRef.current.get(todayTopic.id) })') && s.includes("alert('🔒 ' + lock.reason)")))
  rec('옛 길: 같은 글 막기(704) 그대로', rw.includes('if (isSameEssay(essay, rewriteEssay)) return alert(SAME_ESSAY_BLOCK_TEXT)') && rw.includes('const sameVerdict = sameEssayVerdict({ text: rewriteEssay, shownEssay: essay, rows: existingSubs })'))
  rec('옛 길: 채점은 /api/ai로, 저장은 화면이 한다', (first.match(/await callAI\('grading'/g) || []).length === 1 && (rw.match(/await callAI\('rewriteGrading'/g) || []).length === 1 && first.includes("await runGradedSave({ kind: 'first'") && rw.includes("await runGradedSave({ kind: 'rewrite'"))
  rec('1·2단계: 학생 화면은 새 서버 경로를 부르지 않는다', !/submit-essay|submitServer|submitKey/.test(home))

  // ── 먼저 저장하는 행 ──
  const TOPIC = { id: 'T1', title: '주말에 한 일', description: '주말에 한 일을 써 보세요.', rubrics: [{ score: 40 }, { score: 60 }] }
  const NOW = '2026-12-16T00:00:00.000Z'
  const r1 = S.firstSaveRow({ userId: 'U1', topic: TOPIC, attempt: 1, essay: '글', isRewrite: false, pasteDetected: false, pasteCount: 0, totalMax: 100, submitKey: 'K1', nowIso: NOW })
  const r2 = S.firstSaveRow({ userId: 'U1', topic: TOPIC, attempt: 3, essay: '글2', isRewrite: true, pasteDetected: true, pasteCount: 2, totalMax: 100, submitKey: 'K2', nowIso: NOW })
  // 옛 길의 보류 저장(savePendingSubmission)이 넣는 행
  const oldPending = (attempt, essayText, isRewrite, paste, count) => ({
    user_id: 'U1', topic_id: TOPIC.id, topic_title: TOPIC.title, topic_description: TOPIC.description, attempt, essay_text: essayText,
    ...P.pendingRowFields(100, null), paste_detected: paste, paste_count: count, is_final: !!isRewrite, ...(isRewrite ? { extra_rewrite_allowed: false } : {}),
  })
  const strip = (r) => { const o = { ...r }; delete o.submit_key; delete o.grade_claimed_at; delete o.grade_tries; return JSON.stringify(o) }
  rec('먼저 저장하는 행(첫 글): 옛 길의 보류 저장과 같은 칸·같은 값 + 세 칸', strip(r1) === JSON.stringify(oldPending(1, '글', false, false, 0)) && r1.submit_key === 'K1' && r1.grade_claimed_at === NOW && r1.grade_tries === 0)
  rec('먼저 저장하는 행(수정본): 최종 표시와 추가 기회 해제까지 같다', strip(r2) === JSON.stringify(oldPending(3, '글2', true, true, 2)) && r2.is_final === true && r2.extra_rewrite_allowed === false)
  rec('먼저 저장하는 행: 점수는 null(0이 아니다), 사유는 비어 있다', r1.total_score === null && r1.scores === null && r1.grade_status === 'pending' && r1.grade_reason === null && r1.max_score === 100)
  rec('옛 길의 보류 저장 코드가 그대로다(견준 기준)', home.includes('...pendingRowFields(totalMax, reason),\n      paste_detected: pasteDetectedRef.current,\n      paste_count: pasteCountRef.current,\n      is_final: !!isRewrite,\n      ...(isRewrite ? { extra_rewrite_allowed: false } : {})'))
  rec('표식: submit_key가 있으면 새 길로 낸 글', S.isServerSubmitted(r1) === true && S.isServerSubmitted({ submit_key: null }) === false && S.isServerSubmitted({}) === false && S.isServerSubmitted(null) === false)

  // ── 교사 목록에서 숨기는 기준 ──
  const t0 = Date.parse(NOW)
  const live = { grade_status: 'pending', grade_reason: null, grade_tries: 0, grade_claimed_at: NOW }
  rec('숨김 시간: 90초(선점 시간과 같은 값)', S.GRADING_NOW_MS === 90000 && S.GRADING_NOW_MS === D.CLAIM_MS)
  rec('채점 중: 방금 저장된 행은 숨긴다', S.isGradingNow(live, t0) && S.isGradingNow(live, t0 + 5000) && S.isGradingNow(live, t0 + 89999))
  rec('채점 중: 90초가 되면 숨기지 않는다(⏳ 채점 대기로 보인다)', !S.isGradingNow(live, t0 + 90000) && !S.isGradingNow(live, t0 + 600000))
  rec('채점 중: 보류 사유가 붙은 글은 숨기지 않는다', !S.isGradingNow({ ...live, grade_reason: 'busy503' }, t0 + 1000))
  rec('채점 중: 나중 채점이 잡은 글(시도 1 이상)은 숨기지 않는다', !S.isGradingNow({ ...live, grade_tries: 1 }, t0 + 1000))
  rec('채점 중: 선점 시각이 없는 대기 글(옛 길의 보류 글)은 숨기지 않는다', !S.isGradingNow({ ...live, grade_claimed_at: null }, t0) && !S.isGradingNow({ grade_status: 'pending', grade_reason: 'limit' }, t0))
  rec('채점 중: 점수가 난 글·실패 글·옛 글은 숨기지 않는다', !S.isGradingNow({ ...live, grade_status: 'done' }, t0) && !S.isGradingNow({ ...live, grade_status: 'failed' }, t0) && !S.isGradingNow({ grade_status: null }, t0) && !S.isGradingNow(null, t0))
  rec('채점 중: 먼저 저장하는 행이 바로 이 표식이다', S.isGradingNow(r1, t0 + 1000) && S.isGradingNow(r2, t0 + 1000))
  rec('교사 표시 문구는 종전 그대로', P.TEACHER_PENDING_LABEL === '⏳ 채점 대기' && P.noScoreLabel(live, 'AI 평가 없음') === '⏳ 채점 대기')

  // ── 같은 번호로 다시 온 요청에 돌려줄 상태 ──
  rec('저장 상태: 점수 있음 → done', S.savedStateOf({ total_score: 85, grade_status: 'done' }) === 'done' && S.savedStateOf({ total_score: 0, grade_status: null }) === 'done')
  rec('저장 상태: 대기·실패 → pending', S.savedStateOf({ total_score: null, grade_status: 'pending' }) === 'pending' && S.savedStateOf({ total_score: null, grade_status: 'failed' }) === 'pending')
  rec('저장 상태: 안전 필터 → blocked, 없는 행 → null', S.savedStateOf({ total_score: null, grade_status: null, graded_with_model: 'safety_blocked' }) === 'blocked' && S.savedStateOf(null) === null)

  // ── 시도 번호 ──
  let seq = 0
  const mk = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`
  const a1 = K.pickSubmitKey({}, { topicId: 'T1', phase: 'first', text: '같은 글', nowMs: 1 }, mk)
  const a2 = K.pickSubmitKey(a1.store, { topicId: 'T1', phase: 'first', text: '같은 글', nowMs: 2 }, mk)
  const a3 = K.pickSubmitKey(a2.store, { topicId: 'T1', phase: 'first', text: '같은 글.', nowMs: 3 }, mk)
  rec('번호: 같은 주제·단계·같은 글이면 같은 번호(다시 누름·새로 고침 뒤)', a1.reused === false && a2.reused === true && a2.key === a1.key && seq === 2)
  rec('번호: 한 글자라도 바뀌면 새 번호', a3.reused === false && a3.key !== a1.key)
  rec('번호: 저장소를 거쳐도(문자열로 바꿨다 읽어도) 같은 번호', K.pickSubmitKey(JSON.parse(JSON.stringify(a1.store)), { topicId: 'T1', phase: 'first', text: '같은 글' }, mk).key === a1.key)
  { const b = K.pickSubmitKey(a1.store, { topicId: 'T1', phase: 'rewrite', text: '같은 글' }, mk), c = K.pickSubmitKey(a1.store, { topicId: 'T2', phase: 'first', text: '같은 글' }, mk)
    rec('번호: 단계나 주제가 다르면 다른 번호', b.key !== a1.key && c.key !== a1.key && b.key !== c.key) }
  { const d = K.dropSubmitKey(a1.store, 'T1', 'first'); const e = K.pickSubmitKey(d, { topicId: 'T1', phase: 'first', text: '같은 글' }, mk)
    rec('번호: 결과를 보여 준 뒤 버리면 같은 글도 새 번호(일부러 다시 내는 것은 막지 않는다)', Object.keys(d).length === 0 && e.reused === false && e.key !== a1.key && Object.keys(a1.store).length === 1) }
  rec('번호: 깨진 저장소는 빈 것으로 본다', [null, undefined, 'x', 3, []].every(v => K.pickSubmitKey(v, { topicId: 'T1', phase: 'first', text: '가' }, mk).reused === false) && K.pickSubmitKey({ 'T1|write': { key: '망가진 값', p: K.essayPrint('가') } }, { topicId: 'T1', phase: 'first', text: '가' }, mk).reused === false)
  { let st = {}; for (let i = 0; i < 30; i++) st = K.pickSubmitKey(st, { topicId: `T${i}`, phase: 'first', text: '가', nowMs: i }, mk).store
    rec('번호: 기기에는 최근 20개만 둔다', Object.keys(st).length === 20 && 'T29|write' in st && !('T0|write' in st)) }
  rec('번호: 기기에 글 본문을 두지 않는다(지문만)', !JSON.stringify(a1.store).includes('같은 글') && K.essayPrint('가나다') === K.essayPrint('가나다') && K.essayPrint('가나다') !== K.essayPrint('가나라') && K.essayPrint('가 나') !== K.essayPrint('가나'))
  rec('번호: 모양 검사', K.isSubmitKey('6963fae6-0000-4000-8000-000000000001') && !K.isSubmitKey('abc') && !K.isSubmitKey(null) && K.submitKeyStoreName('U1') === 'submitKeys:U1')

  // ── 순수 함수 파일 ──
  for (const f of ['lib/submitServer.js', 'lib/submitKey.js']) {
    const src = read(f)
    rec(`${f}: 네트워크·DB·저장소 접근이 없다`, !/fetch\(|supabase|localStorage|process\.env|prompts\.server|koreanRules/.test(src))
  }

  let pass = 0, fail = 0
  for (const r of results) { if (r.pass) pass++; else fail++; console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  — ${r.detail}` : ''}`) }
  console.log(`\n전체 ${pass}/${pass + fail} PASS${fail ? `  (실패 ${fail}건)` : ''}`)
  process.exit(fail ? 1 : 0)
})().catch(e => { console.error('게이트 실행 오류:', e && e.stack ? e.stack : e); process.exit(1) })
