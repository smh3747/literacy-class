// ============================================
// step696: 점수 대기 글을 담임·관리자가 채점 — 평소 방식(첫 글 채점·앞 글과 견주는 수정본 채점, 메인 모델만)
// ============================================
// 교사 "한 번에 채점하기"와 관리자 "지금 채점하기"(components/PendingGradeBatch.js)가 글마다 한 번씩 부른다.
//   POST { accessToken, submissionId }
//   → 권한: 그 글을 쓴 학생의 반 담임 또는 관리자만. 학생은 이 경로를 쓰지 않는다(학생 화면은 pages/api/grade-backfill.js).
//   → 대기 글(grade_status 'pending' | 'failed')만 받는다. 그 밖의 글은 현 상태만 돌려주고 아무것도 하지 않는다.
//   → 선점(90초)과 학급 60초 4건 상한은 학생 화면의 자동 채점과 같은 값·같은 계산이다(lib/gradeDefer.js).
//   → 채점은 기존 채점 핸들러(pages/api/ai.js)를 서버 안에서 부른다. 토큰 대신 서버 내부 표식(req.internalSubject)으로
//     "어느 학생의 글인지·어느 반 열쇠인지·그 글의 저장 시각"을 넘긴다. 프롬프트·맞춤법 병합·점수 역전 감시는 ai.js 그대로다.
//   → 저장은 자동 채점과 같은 보정·같은 필드(lib/gradeRow.js), "아직 대기일 때만" 조건부 저장.
// 재평가(lib/regrade.js)와 다른 점: re_graded_at·이전 점수 백업을 쓰지 않는다. 처음 매기는 점수이기 때문이다.
// 응답에 키·모델명·글 본문은 싣지 않는다.
import { createClient } from '@supabase/supabase-js'
import aiHandler from './ai'
import { waitUntil } from '@vercel/functions'
import { normalizeGradingResult, gradedRowFields, totalMaxOf } from '../../lib/gradeRow'
import { GRADE_PENDING, GRADE_DONE, GRADE_FAILED } from '../../lib/gradeStatus'
import { CLAIM_MS, CLASS_CAP_WINDOW_MS, isClaimable, underClassCap } from '../../lib/gradeDefer'
import { runOpsAlertCheck } from '../../lib/opsAlert.server'

export const config = { maxDuration: 120 }

const WAITING = [GRADE_PENDING, GRADE_FAILED]

// ai.js 핸들러를 서버 안에서 부르기 위한 최소 응답 객체
function captureRes() {
  return { code: 200, body: null, status(c) { this.code = c; return this }, json(o) { this.body = o; return this } }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { accessToken, submissionId } = req.body || {}
  if (!accessToken) return res.status(401).json({ error: '로그인이 필요해요. 페이지를 새로고침 해주세요.' })
  if (!submissionId || typeof submissionId !== 'string') return res.status(400).json({ error: '글 정보가 필요해요' })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' })
  const anon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

  try {
    const { data: userData, error: userErr } = await anon.auth.getUser(accessToken)
    if (userErr || !userData?.user) return res.status(401).json({ error: '인증 정보가 유효하지 않아요. 다시 로그인해주세요.' })
    const callerId = userData.user.id
    const { data: me } = await admin.from('profiles').select('role').eq('id', callerId).maybeSingle()
    if (!me) return res.status(403).json({ error: '사용자 정보를 찾을 수 없어요.' })
    if (me.role !== 'admin' && me.role !== 'teacher') return res.status(403).json({ error: '선생님만 쓸 수 있어요' })

    const { data: sub } = await admin.from('submissions')
      .select('id, user_id, topic_id, topic_title, topic_description, attempt, essay_text, created_at, grade_status, grade_tries, grade_claimed_at, deleted_at')
      .eq('id', submissionId).maybeSingle()
    if (!sub || sub.deleted_at) return res.status(404).json({ error: '글을 찾을 수 없어요' })

    // 권한: 관리자 또는 그 학생 반의 담임
    const { data: owner } = await admin.from('profiles').select('class_id').eq('id', sub.user_id).maybeSingle()
    const classId = owner?.class_id || null
    if (me.role !== 'admin') {
      const { data: cls } = classId ? await admin.from('classes').select('teacher_id').eq('id', classId).maybeSingle() : { data: null }
      if (!cls?.teacher_id || cls.teacher_id !== callerId) return res.status(403).json({ error: '이 글을 채점할 권한이 없어요' })
    }

    // 대기 글만
    if (!WAITING.includes(sub.grade_status)) return res.status(200).json({ status: sub.grade_status || GRADE_DONE })
    if (!classId) return res.status(200).json({ status: sub.grade_status, reason: 'no_class' })

    // ① 선점 판정 ② 학급 상한(자동 채점과 같은 계산)
    const now = new Date()
    if (!isClaimable(sub.grade_claimed_at, now.getTime())) return res.status(200).json({ status: sub.grade_status, reason: 'claimed' })
    {
      const since = new Date(now.getTime() - CLASS_CAP_WINDOW_MS).toISOString()
      const { count } = await admin.from('submissions')
        .select('id, profiles!submissions_user_id_fkey!inner(class_id)', { count: 'exact', head: true })
        .eq('profiles.class_id', classId).gte('grade_claimed_at', since)
      if (!underClassCap(count)) return res.status(200).json({ status: sub.grade_status, reason: 'class_cap' })
    }
    // 조건부 선점: 그 사이 다른 요청이 잡았거나 이미 채점됐으면 0행
    const staleBefore = new Date(now.getTime() - CLAIM_MS).toISOString()
    const { data: claimed, error: claimErr } = await admin.from('submissions')
      .update({ grade_claimed_at: now.toISOString(), grade_tries: (Number(sub.grade_tries) || 0) + 1 })
      .eq('id', sub.id).in('grade_status', WAITING)
      .or(`grade_claimed_at.is.null,grade_claimed_at.lt.${staleBefore}`)
      .select('id')
    if (claimErr) throw claimErr
    if (!claimed || claimed.length === 0) return res.status(200).json({ status: sub.grade_status, reason: 'claimed' })

    // 평가기준은 주제에서 읽는다(제출 행에는 없다)
    const { data: topic } = await admin.from('topics').select('id, rubrics').eq('id', sub.topic_id).maybeSingle()
    const rubrics = Array.isArray(topic?.rubrics) ? topic.rubrics : null
    if (!rubrics || rubrics.length === 0) return res.status(200).json({ status: sub.grade_status, reason: 'no_rubrics' })

    const isRewrite = (sub.attempt || 1) > 1
    const topicInfo = { title: sub.topic_title, description: sub.topic_description }
    const aiReq = {
      method: 'POST',
      internalBackfill: true,   // ai.js: 강제 실패 표식·defer 응답을 끈다
      // ai.js: 토큰 대신 이 학생·이 학급으로 채점한다. before는 "이 글보다 먼저 낸 글"에서 앞 글을 찾게 한다.
      internalSubject: { userId: sub.user_id, classId, before: sub.created_at },
      body: {
        type: isRewrite ? 'rewriteGrading' : 'grading',
        payload: isRewrite
          ? { topic: topicInfo, rewriteEssay: sub.essay_text, rubrics, topicId: sub.topic_id }
          : { topic: topicInfo, essay: sub.essay_text, rubrics },
      },
    }
    const t0 = Date.now()
    const aiRes = captureRes()
    await aiHandler(aiReq, aiRes)
    const result = aiRes.code === 200 ? aiRes.body?.result : null
    if (!result || typeof result !== 'object') {
      console.log(`[grade-pending] status=pending code=${aiRes.code} ms=${Date.now() - t0}`)
      try { const p = runOpsAlertCheck(admin); try { waitUntil(p) } catch (_) {} } catch (_) {}
      // 화면이 "구글이 바쁜지"를 가릴 수 있게 오류 문구와 혼잡 표식만 돌려준다(키·모델명·본문 없음)
      return res.status(200).json({
        status: sub.grade_status, reason: 'ai_failed',
        error: typeof aiRes.body?.error === 'string' ? aiRes.body.error.slice(0, 200) : null,
        code: aiRes.body?.code || null,
      })
    }

    // 브라우저 저장·자동 채점과 같은 보정·같은 필드(lib/gradeRow.js)
    normalizeGradingResult(result, { rubrics, essay: sub.essay_text, isRewrite })
    const fields = {
      ...gradedRowFields(result, totalMaxOf(rubrics)),
      ...((!isRewrite && result.__strictStatus) ? {
        strict_status: result.__strictStatus,
        strict_at: result.__strictStatus === 'done' ? new Date().toISOString() : null,
      } : {}),
      grade_status: GRADE_DONE,
      grade_claimed_at: null,
    }
    const { data: saved, error: saveErr } = await admin.from('submissions')
      .update(fields).eq('id', sub.id).in('grade_status', WAITING).select('id')
    if (saveErr) throw saveErr
    console.log(`[grade-pending] status=${saved && saved.length ? 'done' : 'raced'} ms=${Date.now() - t0}`)

    // 🔔 학생 알림(자동 채점과 같은 문구). 점수·본문은 싣지 않는다.
    if (saved && saved.length) {
      try {
        await admin.from('notifications').insert({
          recipient_id: sub.user_id,
          type: 'message',
          title: '✅ 기다리던 점수가 나왔어요',
          body: `"${String(sub.topic_title || '글').slice(0, 40)}" 글의 점수와 피드백을 볼 수 있어요.`,
          link: `/student?topic=${sub.topic_id}`,
        })
      } catch (e) { console.warn('[grade-pending] 알림 생성 실패(무시):', e?.message) }
    }
    return res.status(200).json({ status: GRADE_DONE, raced: !(saved && saved.length) })
  } catch (e) {
    console.error('grade-pending 오류:', e?.message || e)
    return res.status(200).json({ status: GRADE_PENDING, reason: 'error' })
  }
}
