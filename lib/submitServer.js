// step706: "제출을 누르면 서버가 글을 먼저 저장하고 같은 요청에서 채점" 공사의 순수 함수(네트워크·DB 없음, 브라우저·서버 공용).
//   게이트: scripts/gate-submit-server.js
//   이 파일은 판정만 한다. 지금 학생 화면(옛 길)은 이 파일을 쓰지 않는다. 옛 길과 같은 답을 내는지는 게이트가 표로 견준다.
//   계획 요지: _handover-data.md [★제출 구조 계획].
import { CLAIM_MS } from './gradeDefer'
import { GRADE_PENDING, GRADE_FAILED, pendingRowFields } from './gradeStatus'
import { sameEssayVerdict } from './sameEssayGuard'

// ── 스위치 ──
//   NEXT_PUBLIC_SUBMIT_SERVER = off | test | all | 학급 id(쉼표로 여러 개)
//   값이 없으면 SUBMIT_SERVER_DEFAULT. 값에 off가 하나라도 있으면 전체 꺼짐(되돌리기가 가장 우선).
//   끄는 법: Vercel → Settings → Environment Variables → NEXT_PUBLIC_SUBMIT_SERVER = off(Production) → Deployments → ⋯ → Redeploy.
export const SUBMIT_SERVER_ENV = 'NEXT_PUBLIC_SUBMIT_SERVER'
export const SUBMIT_SERVER_DEFAULT = 'off'   // 1·2단계: 아무도 쓰지 않는다. 3단계에서 test(시험 반만)로 바꾼다.
export const SUBMIT_TEST_CLASS_ID = 'f0b64c29-1ec2-45a0-aa20-887b74c991b3'   // 시험 반(6975). lib/testStudent.js TEST_CLASS_ID와 같은 값(게이트로 고정)

export function parseSubmitServer(raw, fallback = SUBMIT_SERVER_DEFAULT) {
  let parts = String(raw == null ? '' : raw).split(/[\s,]+/).map(x => x.trim()).filter(Boolean)
  if (parts.length === 0) parts = [fallback]
  const low = parts.map(x => x.toLowerCase())
  if (low.includes('off')) return { mode: 'off', test: false, ids: [] }
  if (low.includes('all')) return { mode: 'all', test: true, ids: [] }
  const ids = parts.filter(x => x.toLowerCase() !== 'test')
  return { mode: ids.length ? 'list' : 'test', test: low.includes('test'), ids }
}

export function isServerSubmitClass(classId, raw, fallback = SUBMIT_SERVER_DEFAULT) {
  if (!classId) return false
  const id = String(classId)
  const sw = parseSubmitServer(raw, fallback)
  if (sw.mode === 'off') return false
  if (sw.mode === 'all') return true
  if (sw.test && id === SUBMIT_TEST_CLASS_ID) return true
  return sw.ids.includes(id)
}

// ── 회차와 수정 횟수 제한(옛 길 submitRewrite의 계산과 같은 답) ──
//   rows: 그 주제에서 내가 낸 글(삭제 안 된 것)의 { attempt, extra_rewrite_allowed }
//   maxRewritesRaw: topics.max_rewrites(없으면 1). 0이면 수정 불가, N이면 attempt N+1까지.
//   stop: null | 'no_rewrite' | 'limit'
export function nextAttemptOf(rows, maxRewritesRaw) {
  const maxRewrites = (maxRewritesRaw !== undefined && maxRewritesRaw !== null) ? maxRewritesRaw : 1
  if (maxRewrites === 0) return { stop: 'no_rewrite', nextAttempt: null, maxRewrites }
  let nextAttempt = 2
  if (rows && rows.length > 0) {
    const maxAtt = Math.max(...rows.map(s => s.attempt || 1))
    nextAttempt = maxAtt + 1
    if (maxAtt >= 1 + maxRewrites) {
      // 같은 회차 행이 여럿이어도 담임이 어느 행에 허가를 줬든 인정(step575)
      const allowed = rows.filter(s => (s.attempt || 1) === maxAtt).some(s => s.extra_rewrite_allowed)
      if (!allowed) return { stop: 'limit', nextAttempt: null, maxRewrites }
    }
  }
  return { stop: null, nextAttempt, maxRewrites }
}

// ── 제출 전 확인(서버가 저장하기 전에 본다) ──
//   옛 길의 순서 그대로: 첫 글은 "이미 낸 글이 있는가", 수정본은 "같은 글(704) → 수정 불가 → 횟수 소진".
//   수정본의 화면 검사(바로 앞 글과 같음)는 화면이 먼저 하고 오므로, 여기서는 화면이 그 글을 모른다고 보고 판정한다.
//   stop: null | 'exists' | 'same_already' | 'same_block' | 'no_rewrite' | 'limit'
export function precheckSubmit({ phase, text, rows, maxRewrites } = {}) {
  const list = Array.isArray(rows) ? rows : []
  if (phase !== 'rewrite') {
    return list.length > 0 ? { stop: 'exists', attempt: null, maxRewrites: null } : { stop: null, attempt: 1, maxRewrites: null }
  }
  const same = sameEssayVerdict({ text, shownEssay: '', rows: list })
  if (same) return { stop: same === 'already' ? 'same_already' : 'same_block', attempt: null, maxRewrites: null }
  const a = nextAttemptOf(list, maxRewrites)
  return { stop: a.stop, attempt: a.nextAttempt, maxRewrites: a.maxRewrites }
}

// 멈춘 이유 → 학생 안내(옛 길의 alert 문구와 글자까지 같다. 같은 글 2종은 lib/sameEssayGuard.js의 문구를 쓴다)
export function submitStopText(stop, { maxRewrites } = {}) {
  if (stop === 'exists') return '이 주제에는 이미 제출한 글이 있어요. 화면을 새로 불러올게요.'
  if (stop === 'no_rewrite') return '이 주제는 수정이 허용되지 않아요.'
  if (stop === 'limit') return `수정 횟수를 모두 사용했어요 (${maxRewrites}회).\n더 고치고 싶으면 선생님께 수정 기회를 요청할 수 있어요!`
  return null
}

// ── 먼저 저장하는 행(점수 없음, "채점 중" 표식) ──
//   옛 길의 보류 저장(savePendingSubmission)과 같은 칸에 세 가지만 더한다.
//     submit_key        이 시도의 고유 번호(같은 번호는 한 번만 저장된다). 새 길로 낸 글의 표식이기도 하다.
//     grade_claimed_at  지금(=이 요청이 채점 중. 90초 동안 나중 채점이 건드리지 않는다)
//     grade_tries       0(나중 채점이 잡으면 1 이상이 된다)
//   grade_reason은 비워 둔다. 구글이 거절해 보류로 넘어갈 때 채운다.
export function firstSaveRow({ userId, topic, attempt, essay, isRewrite, pasteDetected, pasteCount, totalMax, submitKey, nowIso }) {
  return {
    user_id: userId,
    topic_id: topic.id,
    topic_title: topic.title,
    topic_description: topic.description,
    attempt,
    essay_text: essay,
    ...pendingRowFields(totalMax, null),
    paste_detected: !!pasteDetected,
    paste_count: Number.isFinite(Number(pasteCount)) ? Math.max(0, Math.floor(Number(pasteCount))) : 0,
    is_final: !!isRewrite,
    ...(isRewrite ? { extra_rewrite_allowed: false } : {}),
    submit_key: submitKey,
    grade_claimed_at: nowIso,
    grade_tries: 0,
  }
}

// 새 길로 낸 글인가(표식)
export function isServerSubmitted(sub) {
  return !!sub && !!sub.submit_key
}

// ── 교사 목록에서 숨길 "지금 채점 중인 글" ──
//   먼저 저장된 뒤 같은 요청이 채점하고 있는 몇 초 동안만 참이다. 옛 길에서는 채점이 끝나야 행이 생겼으므로
//   이 행을 숨기면 교사가 보는 모습이 종전과 같다. 90초(선점 시간과 같은 값)가 지나면 거짓이 되어 "⏳ 채점 대기"로 보인다.
export const GRADING_NOW_MS = CLAIM_MS
export function isGradingNow(sub, nowMs = Date.now()) {
  if (!sub || sub.grade_status !== GRADE_PENDING) return false
  if (sub.grade_reason) return false
  if ((Number(sub.grade_tries) || 0) !== 0) return false
  if (!sub.grade_claimed_at) return false
  const t = new Date(sub.grade_claimed_at).getTime()
  if (!Number.isFinite(t)) return false
  const age = nowMs - t
  return age >= 0 ? age < GRADING_NOW_MS : true
}

// ── 같은 번호로 다시 온 요청에 돌려줄 상태 ──
//   done 점수가 있다 / blocked 안전 필터로 점수 없이 저장 / pending 아직 점수 없음(채점 중이거나 대기)
export function savedStateOf(sub) {
  if (!sub) return null
  if (sub.total_score != null) return 'done'
  if (sub.grade_status === GRADE_PENDING || sub.grade_status === GRADE_FAILED) return 'pending'
  if (sub.graded_with_model === 'safety_blocked') return 'blocked'
  return 'done'
}
