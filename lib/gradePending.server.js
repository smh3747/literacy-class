// step701: 점수 대기 글 한 편을 평소 방식으로 채점하는 본체 — 서버 전용(서비스 롤).
//   step696의 pages/api/grade-pending.js 안에 있던 "선점 → 채점 → 저장 → 학생 알림"을 그대로 옮긴 것이다(로직·순서·문구 불변).
//   부르는 곳은 둘이다.
//     ① pages/api/grade-pending.js  담임·관리자의 버튼(권한 확인은 그 경로가 한다)
//     ② lib/gradeSweep.server.js     서버가 알아서 채점(pages/api/grade-sweep.js, 새벽 크론)
//   채점은 기존 채점 핸들러(pages/api/ai.js)를 서버 안에서 부른다. 토큰 대신 서버 내부 표식(req.internalSubject)으로
//   "어느 학생의 글인지·어느 반 열쇠인지·그 글의 저장 시각"을 넘긴다. 프롬프트·맞춤법 병합·점수 역전 감시는 ai.js 그대로다.
//   재평가(lib/regrade.js)와 다른 점: re_graded_at·이전 점수 백업을 쓰지 않는다. 처음 매기는 점수이기 때문이다.
//   돌려주는 값에 키·모델명·글 본문은 싣지 않는다. DB 오류는 던진다(부르는 쪽이 삼킨다).
import aiHandler from '../pages/api/ai'
import { waitUntil } from '@vercel/functions'
import { normalizeGradingResult, gradedRowFields, totalMaxOf } from './gradeRow'
import { GRADE_PENDING, GRADE_DONE, GRADE_FAILED } from './gradeStatus'
import { CLAIM_MS, CLASS_CAP_WINDOW_MS, isClaimable, underClassCap } from './gradeDefer'
import { runOpsAlertCheck } from './opsAlert.server'

export const WAITING = [GRADE_PENDING, GRADE_FAILED]
// 본체가 읽는 제출 행의 컬럼(부르는 쪽이 이 목록으로 읽어 넘긴다)
export const WAITING_SUB_COLS = 'id, user_id, topic_id, topic_title, topic_description, attempt, essay_text, created_at, grade_status, grade_tries, grade_claimed_at, deleted_at'

// ai.js 핸들러를 서버 안에서 부르기 위한 최소 응답 객체
function captureRes() {
  return { code: 200, body: null, status(c) { this.code = c; return this }, json(o) { this.body = o; return this } }
}

// sub: WAITING_SUB_COLS로 읽은 제출 행. classId: 그 글을 쓴 학생의 학급 id(없으면 null).
// 돌려주는 값: { status, reason?, error?, code?, raced? } — grade-pending 경로가 그대로 응답 본문으로 쓴다.
export async function gradeWaitingSubmission(admin, sub, classId, tag = 'grade-pending') {
  // 대기 글만
  if (!WAITING.includes(sub.grade_status)) return { status: sub.grade_status || GRADE_DONE }
  if (!classId) return { status: sub.grade_status, reason: 'no_class' }

  // ① 선점 판정 ② 학급 상한(자동 채점과 같은 계산)
  const now = new Date()
  if (!isClaimable(sub.grade_claimed_at, now.getTime())) return { status: sub.grade_status, reason: 'claimed' }
  {
    const since = new Date(now.getTime() - CLASS_CAP_WINDOW_MS).toISOString()
    const { count } = await admin.from('submissions')
      .select('id, profiles!submissions_user_id_fkey!inner(class_id)', { count: 'exact', head: true })
      .eq('profiles.class_id', classId).gte('grade_claimed_at', since)
    if (!underClassCap(count)) return { status: sub.grade_status, reason: 'class_cap' }
  }
  // 조건부 선점: 그 사이 다른 요청이 잡았거나 이미 채점됐으면 0행
  const staleBefore = new Date(now.getTime() - CLAIM_MS).toISOString()
  const { data: claimed, error: claimErr } = await admin.from('submissions')
    .update({ grade_claimed_at: now.toISOString(), grade_tries: (Number(sub.grade_tries) || 0) + 1 })
    .eq('id', sub.id).in('grade_status', WAITING)
    .or(`grade_claimed_at.is.null,grade_claimed_at.lt.${staleBefore}`)
    .select('id')
  if (claimErr) throw claimErr
  if (!claimed || claimed.length === 0) return { status: sub.grade_status, reason: 'claimed' }

  // 평가기준은 주제에서 읽는다(제출 행에는 없다)
  const { data: topic } = await admin.from('topics').select('id, rubrics').eq('id', sub.topic_id).maybeSingle()
  const rubrics = Array.isArray(topic?.rubrics) ? topic.rubrics : null
  if (!rubrics || rubrics.length === 0) return { status: sub.grade_status, reason: 'no_rubrics' }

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
    console.log(`[${tag}] status=pending code=${aiRes.code} ms=${Date.now() - t0}`)
    try { const p = runOpsAlertCheck(admin); try { waitUntil(p) } catch (_) {} } catch (_) {}
    // 화면이 "구글이 바쁜지"를 가릴 수 있게 오류 문구와 혼잡 표식만 돌려준다(키·모델명·본문 없음)
    return {
      status: sub.grade_status, reason: 'ai_failed',
      error: typeof aiRes.body?.error === 'string' ? aiRes.body.error.slice(0, 200) : null,
      code: aiRes.body?.code || null,
    }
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
  console.log(`[${tag}] status=${saved && saved.length ? 'done' : 'raced'} ms=${Date.now() - t0}`)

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
    } catch (e) { console.warn(`[${tag}] 알림 생성 실패(무시):`, e?.message) }
  }
  return { status: GRADE_DONE, raced: !(saved && saved.length) }
}
