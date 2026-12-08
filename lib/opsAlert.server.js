// step688: 운영 즉시 알림 — 서버 전용(서비스 롤).
//   pages/api/grading-attempt.js가 학생이 [제출]을 누를 때마다(action 'start') 응답과 따로 부른다.
//   step693: pages/api/grade-backfill.js도 자동 재시도가 실패할 때 부른다(누름이 없어도 경보가 가게).
//   step695: 채점 실패는 "학생이 눌렀을 때 실패"만 센다. 15분 넘게 점수를 기다리는 글 경보를 더했다.
//   학생 화면은 그 API의 응답을 기다리지 않으므로 이 검사가 제출을 늦추지 않는다. 여기서 난 오류는 전부 삼킨다.
//   조건과 문구는 lib/opsReport.js(alertKindsOf)에 있다. 같은 종류는 30분에 1회만 보낸다.
import { alertKindsOf, alertCooldownOk, isTestClass, splitGradeFailures, ALERT_WINDOW_MS, ALERT_OPEN_LOOKBACK_MS, ALERT_COOLDOWN_MS, ALERT_SPLIT_LOOKBACK_MS, FRESH_MS, STALE_PENDING_MS } from './opsReport'

const CHECK_EVERY_MS = 60 * 1000      // 같은 서버 인스턴스에서는 1분에 한 번만 검사한다
let lastCheckMs = 0

// 알림 보내기는 이 함수 하나로 모은다. 지금은 관리자 알림(notifications)만 넣는다.
//   나중에 이메일 등 다른 길을 붙일 때 이 함수 안에 더한다. 유형은 기존 규칙대로 'message'를 재사용한다(step541).
export async function sendOpsAlert(admin, { title, body }) {
  const { data: admins, error } = await admin.from('profiles').select('id').eq('role', 'admin').is('deleted_at', null)
  if (error) throw error
  const rows = (admins || []).map(a => ({ recipient_id: a.id, type: 'message', title, body, link: '/admin' }))
  if (rows.length === 0) return { sent: 0 }
  const { error: insErr } = await admin.from('notifications').insert(rows)
  if (insErr) throw insErr
  return { sent: rows.length }
}

const maxCount = (ids) => {
  const m = new Map(); let mx = 0
  for (const id of ids) { const k = id || 'unknown'; const n = (m.get(k) || 0) + 1; m.set(k, n); if (n > mx) mx = n }
  return mx
}

async function countRecent(admin, nowMs) {
  const since = new Date(nowMs - ALERT_WINDOW_MS).toISOString()
  const [logsRes, defRes, openRes, attRes, staleRes] = await Promise.all([
    admin.from('error_logs').select('class_id, user_id, created_at, context').eq('error_type', 'api_error').gte('created_at', since).limit(500),
    // 받아 둔 글: 최근 10분 것은 보류 경보에, 하루 안 것은 채점 실패 가르기에 쓴다
    admin.from('submissions').select('user_id, created_at').not('grade_reason', 'is', null)
      .gte('created_at', new Date(nowMs - ALERT_SPLIT_LOOKBACK_MS).toISOString()).limit(1000),
    admin.from('grading_attempts').select('class_id').is('finished_at', null)
      .gte('last_try_at', new Date(nowMs - ALERT_OPEN_LOOKBACK_MS).toISOString())
      .lte('last_try_at', new Date(nowMs - FRESH_MS).toISOString()).limit(500),
    // 채점 실패 가르기용 제출 시도(최근 30분에 누른 것)
    admin.from('grading_attempts').select('user_id, started_at, last_try_at, finished_at')
      .gte('last_try_at', new Date(nowMs - ALERT_OPEN_LOOKBACK_MS).toISOString()).limit(1000),
    // 15분 넘게 점수를 기다리는 글
    admin.from('submissions').select('user_id').eq('grade_status', 'pending').is('deleted_at', null)
      .lte('created_at', new Date(nowMs - STALE_PENDING_MS).toISOString()).limit(500),
  ])
  const allDefs = defRes.data || []
  const recentDefs = allDefs.filter(r => Date.parse(r.created_at) >= nowMs - ALERT_WINDOW_MS)
  const gradeLogsAll = (logsRes.data || []).filter(l => !isTestClass(l.class_id) && /grading/i.test(String(l.context?.aiType || '')))
  // step695: 학생이 눌렀을 때 난 실패만 센다(서버가 받아 둔 글을 다시 채점하다 실패한 것은 뺀다)
  const failKinds = splitGradeFailures(gradeLogsAll, attRes.data || [], allDefs)
  const gradeLogs = gradeLogsAll.filter((_, i) => failKinds[i] !== 'auto')
  const openRows = (openRes.data || []).filter(a => !isTestClass(a.class_id))
  let deferred = 0, stale = 0
  const staleRows = staleRes.data || []
  const defUsers = [...new Set([...recentDefs, ...staleRows].map(r => r.user_id))]
  if (defUsers.length > 0) {
    const { data: profs } = await admin.from('profiles').select('id, class_id').in('id', defUsers.slice(0, 200))
    const cls = new Map((profs || []).map(p => [p.id, p.class_id]))
    deferred = recentDefs.filter(r => !isTestClass(cls.get(r.user_id))).length
    stale = staleRows.filter(r => !isTestClass(cls.get(r.user_id))).length
  }
  return {
    gradeErrors: gradeLogs.length, gradeErrorsMaxClass: maxCount(gradeLogs.map(l => l.class_id)),
    deferred, stale,
    open: openRows.length, openMaxClass: maxCount(openRows.map(a => a.class_id)),
  }
}

// 조건을 검사하고 필요하면 알림을 보낸다. 절대 던지지 않는다.
export async function runOpsAlertCheck(admin, nowMs = Date.now()) {
  try {
    if (nowMs - lastCheckMs < CHECK_EVERY_MS) return { skipped: 'throttled' }
    lastCheckMs = nowMs
    const kinds = alertKindsOf(await countRecent(admin, nowMs))
    if (kinds.length === 0) return { sent: [] }
    const sent = []
    for (const k of kinds) {
      const { data: last } = await admin.from('notifications').select('created_at')
        .eq('title', k.title).gte('created_at', new Date(nowMs - ALERT_COOLDOWN_MS).toISOString())
        .order('created_at', { ascending: false }).limit(1)
      const lastMs = last && last[0] ? Date.parse(last[0].created_at) : null
      if (!alertCooldownOk(lastMs, nowMs)) continue
      await sendOpsAlert(admin, k)
      sent.push(k.kind)
    }
    return { sent }
  } catch (e) {
    try { console.warn('운영 알림 검사 실패(무시):', e?.message || e) } catch (_) {}
    return { error: true }
  }
}
