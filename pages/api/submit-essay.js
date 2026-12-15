// ============================================
// step707: 제출 서버 경로 — 글을 먼저 저장하고, 같은 요청에서 채점해 같은 행에 점수를 채운다.
// ============================================
// 배경(12/15): 서버 채점은 정상인데 기기와 DB 사이 왕복이 끊겨 글이 저장되지 않거나(11번/30일) 같은 글이 두 번 저장됐다.
//   종전에는 학생 기기가 ① 제출 전 조회 ② /api/ai 채점 ③ 글 저장(④ 수정본은 이전 글 최종 처리)을 차례로 했다.
//   이 경로는 그 일을 서버 요청 한 번으로 한다. 연결이 끊겨도 글은 이미 서버에 있고, 채점은 701 자동 채점이 마저 한다.
// 스위치: lib/submitServer.js isServerSubmitClass(NEXT_PUBLIC_SUBMIT_SERVER). 꺼진 반의 요청은 403으로 돌려보낸다.
//   학생 화면은 아직 이 경로를 부르지 않는다(3단계에서 시험 반부터).
//
//   POST { accessToken, topicId, phase:'first'|'rewrite', essay, pasteDetected, pasteCount, submitKey, failedBefore }
//     → 200 { status:'done',    sub, result, path, client }   점수까지 저장됨
//     → 200 { status:'pending', sub, deferReason, client }    글은 저장됨, 점수는 나중(구글 혼잡·한도·시간 초과)
//     → 200 { status:'blocked', sub, client }                 안전 필터. 점수 없이 저장 + 담임 알림
//     → 200 { status:'replay',  saved:'done'|'pending'|'blocked', sub }   같은 번호의 글이 이미 저장돼 있음(다시 누른 요청)
//     → 200 { status:'stop',    stop, message, maxRewrites }   저장하지 않고 멈춤(이미 낸 글·같은 글·수정 불가·횟수 소진)
//     → 그 밖의 채점 실패(열쇠 무효·잔액 등): 방금 넣은 행을 지우고 /api/ai와 같은 상태 코드·본문
//   POST { accessToken, action:'status', submitKey }
//     → 200 { status:'none' } 또는 위 replay
//
// 바뀌지 않는 것: 프롬프트·맞춤법 병합·점수 역전 기록·조언 이행 재료는 pages/api/ai.js가 그대로 만든다
//   (lib/gradePending.server.js gradeClaimedRow가 서버 안에서 부른다. scripts/gate-grade-internal.js가 글자 단위로 견준다).
//   회차·수정 횟수·같은 글 막기는 lib/submitServer.js precheckSubmit(옛 길과 같은 답, scripts/gate-submit-server.js).
//   시간 잠금·변화 검사(90%·7%)·글자 수 확인은 종전처럼 학생 화면이 요청 전에 한다.
// 학생 알림 "기다리던 점수가 나왔어요"는 여기서 보내지 않는다(바로 채점된 글). 나중에 채운 글에만 종전 경로가 보낸다.
// 응답에 열쇠는 싣지 않는다. 글 본문·실명은 기록(console)에 남기지 않는다.
import { createClient } from '@supabase/supabase-js'
import { waitUntil } from '@vercel/functions'
import { gradeClaimedRow, WAITING } from '../../lib/gradePending.server'
import { isServerSubmitClass, precheckSubmit, submitStopText, firstSaveRow, savedStateOf } from '../../lib/submitServer'
import { SAME_ESSAY_BLOCK_TEXT, SAME_ESSAY_ALREADY_TEXT } from '../../lib/sameEssayGuard'
import { isSubmitKey } from '../../lib/submitKey'
import { totalMaxOf, MAIN_GRADING_MODEL } from '../../lib/gradeRow'
import { GRADE_REASONS } from '../../lib/gradeStatus'
import { blockedRowFields, blockedNotificationArgs, SAFETY_BLOCK_CODE } from '../../lib/safetyBlock'
import { ATTEMPT_JOIN_MS, deriveGradingPath } from '../../lib/gradingTiming'
import { runOpsAlertCheck } from '../../lib/opsAlert.server'

export const config = {
  maxDuration: 300, // 채점은 시간이 걸릴 수 있음(/api/ai와 같은 값)
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ESSAY_MAX_CHARS = 20000   // 요청 크기 보호용 상한(주제의 글자 수 제한은 종전처럼 학생 화면이 본다)
const SUBMIT_OFF_CODE = 'SUBMIT_SERVER_OFF'

// 같은 번호로 이미 저장된 글이 있으면 그 글을 돌려준다(남의 번호는 409)
function replayOf(row, userId) {
  if (row.user_id !== userId) return { code: 409, body: { error: '제출을 다시 시도해 주세요.', code: 'SUBMIT_KEY_CONFLICT' } }
  if (row.deleted_at) return { code: 409, body: { error: '이 글은 지워졌어요. 화면을 새로 불러와 주세요.', code: 'SUBMIT_ROW_DELETED' } }
  return { code: 200, body: { status: 'replay', saved: savedStateOf(row), sub: row } }
}

// 시도 기록(grading_attempts)의 start. pages/api/grading-attempt.js의 start와 같은 규칙(30분 안 미완료 행이 있으면 이어 붙인다).
//   측정 전용이라 실패해도 제출 흐름에 영향이 없다.
async function recordAttemptStart(admin, { userId, classId, topicId, phase, attempt, now }) {
  try {
    const since = new Date(now.getTime() - ATTEMPT_JOIN_MS).toISOString()
    const { data: openRows } = await admin.from('grading_attempts')
      .select('id, started_at, tries')
      .eq('user_id', userId).eq('topic_id', topicId).eq('attempt', attempt)
      .is('finished_at', null).gte('last_try_at', since)
      .order('last_try_at', { ascending: false }).limit(1)
    const open = openRows && openRows[0]
    if (open) {
      await admin.from('grading_attempts')
        .update({ tries: (Number(open.tries) || 1) + 1, last_try_at: now.toISOString() })
        .eq('id', open.id).is('finished_at', null)
      return
    }
    await admin.from('grading_attempts').insert({
      user_id: userId, class_id: classId || null, topic_id: topicId,
      phase: phase === 'rewrite' ? 'rewrite' : 'first', attempt,
      started_at: now.toISOString(), last_try_at: now.toISOString(), tries: 1,
    })
  } catch (e) { try { console.warn('[submit-essay] 시도 기록 실패(무시):', e?.message) } catch (_) {} }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { accessToken, action, topicId, phase, essay, pasteDetected, pasteCount, submitKey, failedBefore } = req.body || {}
  if (!accessToken) return res.status(401).json({ error: '앱이 업데이트되었어요. 페이지를 새로고침 해주세요.' })
  if (!isSubmitKey(submitKey)) return res.status(400).json({ error: '제출 정보가 올바르지 않아요. 화면을 새로 불러와 주세요.' })
  const statusOnly = action === 'status'
  if (!statusOnly) {
    if (!UUID_RE.test(String(topicId || ''))) return res.status(400).json({ error: '주제 정보가 필요해요' })
    if (phase !== 'first' && phase !== 'rewrite') return res.status(400).json({ error: '제출 정보가 올바르지 않아요. 화면을 새로 불러와 주세요.' })
    if (typeof essay !== 'string' || !essay.trim()) return res.status(400).json({ error: '글 내용이 필요해요' })
    if (essay.length > ESSAY_MAX_CHARS) return res.status(400).json({ error: '글이 너무 길어요' })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: '서버 설정 누락' })
  const anon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const t0 = Date.now()

  let row = null   // 이 요청이 넣은 행(있으면 오류 때 대기 글로 남는다)
  try {
    // ① 누구인가: 학생 본인만. 문구는 /api/ai와 같다(학생 화면이 "인증·로그인" 낱말로 새로 고침 안내를 띄운다).
    const { data: userData, error: userErr } = await anon.auth.getUser(accessToken)
    if (userErr || !userData?.user) return res.status(401).json({ error: '인증 정보가 유효하지 않아요. 다시 로그인해주세요.' })
    const userId = userData.user.id
    const { data: me } = await admin.from('profiles').select('role, class_id, number, deleted_at').eq('id', userId).maybeSingle()
    if (!me) return res.status(403).json({ error: '사용자 정보를 찾을 수 없어요.' })
    if (me.role !== 'student' || me.deleted_at) return res.status(403).json({ error: '학생만 글을 낼 수 있어요.' })
    if (!me.class_id) return res.status(400).json({ error: '학급 정보가 없어요.' })
    const classId = me.class_id
    // ② 스위치: 꺼진 반은 이 경로를 쓰지 않는다(학생 화면은 옛 길로 낸다)
    if (!isServerSubmitClass(classId, process.env.NEXT_PUBLIC_SUBMIT_SERVER)) {
      return res.status(403).json({ error: '이 반은 아직 이 방식으로 제출하지 않아요.', code: SUBMIT_OFF_CODE })
    }

    // ③ 같은 번호의 글이 이미 있으면 그 글을 돌려준다(AI를 부르지 않는다)
    {
      const { data: had, error: hadErr } = await admin.from('submissions').select('*').eq('submit_key', submitKey).maybeSingle()
      if (hadErr) throw hadErr
      if (had) { const r = replayOf(had, userId); return res.status(r.code).json(r.body) }
      if (statusOnly) return res.status(200).json({ status: 'none' })
    }

    // ④ 주제: 이 학생 학급의 주제만(학급 id가 같거나, 그 학급 담임이 만든 주제)
    const { data: topic } = await admin.from('topics')
      .select('id, title, description, rubrics, max_rewrites, class_id, teacher_id').eq('id', topicId).maybeSingle()
    const { data: cls } = await admin.from('classes').select('id, teacher_id').eq('id', classId).maybeSingle()
    if (!topic) return res.status(404).json({ error: '주제를 찾을 수 없어요. 화면을 새로 불러와 주세요.' })
    const mine = (topic.class_id && topic.class_id === classId) || (!!cls?.teacher_id && topic.teacher_id === cls.teacher_id)
    if (!mine) return res.status(403).json({ error: '이 주제에는 글을 낼 수 없어요.' })
    const rubrics = Array.isArray(topic.rubrics) ? topic.rubrics : null
    if (!rubrics || rubrics.length === 0) return res.status(400).json({ error: '채점에 필요한 정보가 부족해요' })
    const totalMax = totalMaxOf(rubrics)
    const isRewrite = phase === 'rewrite'

    // ⑤ 제출 전 확인: 이미 낸 글·같은 글(704)·수정 불가·횟수 소진. 조회가 실패하면 "없다"고 추측하지 않고 멈춘다(step575).
    const { data: existing, error: exErr } = await admin.from('submissions')
      .select('id, attempt, extra_rewrite_allowed, essay_text').eq('user_id', userId).eq('topic_id', topicId).is('deleted_at', null)
    if (exErr) throw exErr
    const pre = precheckSubmit({ phase, text: essay, rows: existing || [], maxRewrites: topic.max_rewrites })
    if (pre.stop) {
      const message = pre.stop === 'same_already' ? SAME_ESSAY_ALREADY_TEXT
        : pre.stop === 'same_block' ? SAME_ESSAY_BLOCK_TEXT
          : submitStopText(pre.stop, { maxRewrites: pre.maxRewrites })
      return res.status(200).json({ status: 'stop', stop: pre.stop, message, maxRewrites: pre.maxRewrites })
    }
    const attempt = pre.attempt
    const precheckMs = Date.now() - t0

    // ⑥ 시도 기록 start(측정). 운영 즉시 알림 검사도 종전 start와 같이 응답과 따로 돈다.
    const now = new Date()
    await recordAttemptStart(admin, { userId, classId, topicId, phase, attempt, now })
    try { const p = runOpsAlertCheck(admin); try { waitUntil(p) } catch (_) {} } catch (_) {}

    // ⑦ 글을 먼저 저장한다(점수 없음, "채점 중" 표식). 같은 번호가 그사이 들어갔으면(연달아 누름) 그 글을 돌려준다.
    const tSave = Date.now()
    const ins = await admin.from('submissions').insert(firstSaveRow({
      userId, topic, attempt, essay, isRewrite, pasteDetected, pasteCount, totalMax, submitKey, nowIso: now.toISOString(),
    })).select('*').single()
    if (ins.error) {
      if (ins.error.code === '23505') {
        const { data: had } = await admin.from('submissions').select('*').eq('submit_key', submitKey).maybeSingle()
        if (had) { const r = replayOf(had, userId); return res.status(r.code).json(r.body) }
      }
      throw ins.error
    }
    row = ins.data
    const saveMs = Date.now() - tSave
    const client = { precheckMs, saveMs }

    // 다른 기기가 같은 회차를 먼저 넣었으면(동시에 누름) 이 글은 빼고 멈춘다. 먼저 저장된 글이 남는다.
    {
      const { data: sameAtt } = await admin.from('submissions').select('id, created_at')
        .eq('user_id', userId).eq('topic_id', topicId).eq('attempt', attempt).is('deleted_at', null)
        .order('created_at', { ascending: true }).order('id', { ascending: true })
      if (Array.isArray(sameAtt) && sameAtt.length > 1 && sameAtt[0].id !== row.id) {
        await admin.from('submissions').delete().eq('id', row.id).eq('submit_key', submitKey).in('grade_status', WAITING).is('total_score', null)
        row = null
        return res.status(200).json({ status: 'stop', stop: 'exists', message: submitStopText('exists'), maxRewrites: null })
      }
    }

    // 수정본이 남게 되면 이전 글들을 최종 처리한다(종전 화면이 저장 뒤에 하던 일. 수정 기회 요청 흔적도 지운다).
    const finalizeEarlier = async () => {
      if (!isRewrite) return
      try {
        await admin.from('submissions').update({ is_final: true, extra_rewrite_allowed: false, rewrite_requested_at: null })
          .eq('user_id', userId).eq('topic_id', topicId)
      } catch (e) { try { console.warn('[submit-essay] 이전 글 최종 처리 실패(무시):', e?.message) } catch (_) {} }
    }
    const readRow = async () => {
      const { data } = await admin.from('submissions').select('*').eq('id', row.id).maybeSingle()
      return data || row
    }

    // ⑧ 같은 요청에서 채점한다(선점은 ⑦에서 했다). 프롬프트는 ai.js가 종전과 같게 만든다.
    let gradingPath = null
    const g = await gradeClaimedRow(admin, row, classId, {
      tag: 'submit-essay', submit: true, rubrics,
      extraFields: (result) => {
        const isFallback = (result.__usedModel || 'unknown') !== MAIN_GRADING_MODEL
        gradingPath = deriveGradingPath({
          failedBefore: failedBefore === true, congestion: result.__congestion, isFallback, attempts: result.__attempts,
          ...(isRewrite ? {} : { strictStatus: result.__strictStatus }),
        })
        return { grading_path: gradingPath }
      },
    })

    if (g.ok) {
      await finalizeEarlier()
      const sub = await readRow()
      if (!g.saved) {
        // 90초를 넘겨 그사이 자동 채점이 먼저 저장했다. 저장된 글을 돌려준다.
        return res.status(200).json({ status: 'replay', saved: savedStateOf(sub), sub })
      }
      const result = { ...g.result }
      delete result.__usedModel   // 모델 이름은 화면에 보내지 않는다(행에는 종전처럼 저장된다)
      return res.status(200).json({ status: 'done', sub, result, path: gradingPath, client })
    }

    const body = g.aiBody || {}
    // 보류: 구글 혼잡·한도·시간 초과. 글은 이미 저장돼 있다. 사유를 적고 선점을 풀면 종전 보류 글과 같아진다.
    if (g.reason === 'ai_failed' && body.defer === true) {
      const reason = GRADE_REASONS.includes(body.deferReason) ? body.deferReason : null
      await admin.from('submissions')
        .update({ grade_reason: reason, grade_claimed_at: null, grading_path: 'deferred' })
        .eq('id', row.id).in('grade_status', WAITING)
      await finalizeEarlier()
      return res.status(200).json({ status: 'pending', sub: await readRow(), deferReason: reason, client })
    }
    // 안전 필터: 같은 글은 다시 막히므로 점수 없이 저장하고 담임에게 알린다(종전 화면이 하던 일)
    if (g.reason === 'ai_failed' && body.code === SAFETY_BLOCK_CODE) {
      await admin.from('submissions')
        .update({ ...blockedRowFields(totalMax), grade_status: null, grade_reason: null, grade_claimed_at: null })
        .eq('id', row.id).in('grade_status', WAITING)
      await finalizeEarlier()
      try {
        const args = blockedNotificationArgs({ teacherId: cls?.teacher_id, number: me.number, topicId, userId })
        if (args) await admin.from('notifications').insert({ recipient_id: args.p_recipient, type: args.p_type, title: args.p_title, body: args.p_body, link: args.p_link })
      } catch (e) { try { console.warn('[submit-essay] 차단 알림 생성 실패(무시):', e?.message) } catch (_) {} }
      return res.status(200).json({ status: 'blocked', sub: await readRow(), client })
    }
    // 그 밖의 실패(열쇠 무효·잔액·보류가 꺼진 반의 혼잡 등): 방금 넣은 글을 빼고 종전과 같은 오류를 돌려준다.
    //   글은 학생 기기에 그대로 있고, 같은 글로 다시 누르면 같은 번호로 다시 저장된다.
    await admin.from('submissions').delete().eq('id', row.id).eq('submit_key', submitKey).in('grade_status', WAITING).is('total_score', null)
    row = null
    if (g.reason === 'no_rubrics') return res.status(400).json({ error: '채점에 필요한 정보가 부족해요' })
    return res.status(g.aiCode && g.aiCode !== 200 ? g.aiCode : 500).json(
      (body && typeof body.error === 'string') ? body : { error: 'AI 처리 중 오류가 발생했어요' })
  } catch (e) {
    try { console.error('submit-essay 오류:', e?.message || e) } catch (_) {}
    // 글이 이미 저장됐으면 대기 글로 남는다(90초 뒤 자동 채점이 채운다). 화면은 "글은 냈고 점수는 조금 뒤" 카드로 간다.
    if (row) return res.status(200).json({ status: 'pending', sub: row, deferReason: null, client: null })
    return res.status(500).json({ error: '연결이 불안정해서 제출을 잠시 멈췄어요. 잠시 후 다시 눌러주세요.' })
  }
}
