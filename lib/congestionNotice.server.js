// step700: 구글 혼잡 알림 띠 — 서버 전용(서비스 롤). 읽기만 한다. 표시 전용이며 채점·저장·경보에는 쓰지 않는다.
//   pages/api/congestion.js 한 곳이 부른다. 같은 서버 인스턴스에서는 1분 동안 같은 답을 돌려준다(DB를 다시 읽지 않는다).
//   신호는 운영 즉시 경보(lib/opsAlert.server.js)와 같은 재료다. 실패 가르기도 같은 함수(splitGradeFailures)를 쓴다.
//   시험 반은 뺀다. 여기서 난 오류는 전부 삼키고 "혼잡 아님"으로 답한다(띠가 잘못 뜨는 것보다 안 뜨는 쪽이 안전하다).
import { isTestClass, splitGradeFailures, ALERT_SPLIT_LOOKBACK_MS, ALERT_OPEN_LOOKBACK_MS } from './opsReport'
import { congestionStateOf, CONGESTION_LOOKBACK_MS, CONGESTION_CACHE_MS } from './congestionNotice'

const GRADED_NOTICE_TITLE = '✅ 기다리던 점수가 나왔어요'   // 받아 둔 글이 채점됐을 때 학생에게 가는 알림(grade-backfill·grade-pending)
const OK = { state: 'ok', since: null, clearedAt: null }
let cache = { at: 0, value: OK }

// 신호 시각 목록을 읽는다(step701: 담임 안내가 더 긴 범위로 같이 쓴다). 읽기만 한다. DB 오류는 던진다.
export async function readCongestionSignals(admin, nowMs, lookbackMs = CONGESTION_LOOKBACK_MS) {
  const from = new Date(nowMs - lookbackMs).toISOString()
  const [logsRes, defRes, attRes, noteRes] = await Promise.all([
    admin.from('error_logs').select('class_id, user_id, created_at, context').eq('error_type', 'api_error').gte('created_at', from).limit(2000),
    // 받아 둔 글: 최근 4시간 것은 신호로, 하루 안 것은 채점 실패 가르기에 쓴다(경보와 같은 범위)
    admin.from('submissions').select('user_id, created_at').not('grade_reason', 'is', null)
      .gte('created_at', new Date(nowMs - Math.max(ALERT_SPLIT_LOOKBACK_MS, lookbackMs)).toISOString()).limit(2000),
    admin.from('grading_attempts').select('class_id, user_id, started_at, last_try_at, finished_at, path')
      .gte('last_try_at', new Date(nowMs - lookbackMs - ALERT_OPEN_LOOKBACK_MS).toISOString()).limit(3000),
    admin.from('notifications').select('created_at').eq('title', GRADED_NOTICE_TITLE).gte('created_at', from).limit(500),
  ])
  if (logsRes.error || defRes.error || attRes.error) throw (logsRes.error || defRes.error || attRes.error)
  const allDefs = defRes.data || []
  const attempts = attRes.data || []
  const gradeLogs = (logsRes.data || []).filter(l => !isTestClass(l.class_id) && /grading/i.test(String(l.context?.aiType || '')))
  const kinds = splitGradeFailures(gradeLogs, attempts, allDefs)
  const failTimes = gradeLogs.filter((_, i) => kinds[i] !== 'auto').map(l => l.created_at)

  const recentDefs = allDefs.filter(r => Date.parse(r.created_at) >= nowMs - lookbackMs)
  let deferTimes = []
  const users = [...new Set(recentDefs.map(r => r.user_id))]
  if (users.length > 0) {
    const { data: profs } = await admin.from('profiles').select('id, class_id').in('id', users.slice(0, 300))
    const cls = new Map((profs || []).map(p => [p.id, p.class_id]))
    deferTimes = recentDefs.filter(r => !isTestClass(cls.get(r.user_id))).map(r => r.created_at)
  }
  // 채점 성공의 흔적: 바로 채점된 제출(보류가 아닌 완료)과, 받아 둔 글이 채점됐다는 학생 알림
  const successTimes = [
    //   경로 값은 lib/gradingTiming.js deriveGradingPath. 'deferred'(점수 없이 받아 둠)와 'safety_blocked'(점수 없이 저장)는 성공으로 세지 않는다.
    ...attempts.filter(a => a.finished_at && a.path && a.path !== 'deferred' && a.path !== 'safety_blocked' && !isTestClass(a.class_id)).map(a => a.finished_at),
    ...((noteRes.error ? [] : noteRes.data) || []).map(n => n.created_at),
  ]
  return { failTimes, deferTimes, successTimes }
}

// 절대 던지지 않는다. { state, since(ISO|null), clearedAt(ISO|null) }
export async function getCongestion(admin, nowMs = Date.now()) {
  if (nowMs - cache.at < CONGESTION_CACHE_MS) return cache.value
  cache = { at: nowMs, value: cache.value }   // 같은 순간에 몰린 요청이 DB를 여러 번 읽지 않게 먼저 시각을 찍는다
  try {
    const s = congestionStateOf(await readCongestionSignals(admin, nowMs), nowMs)
    const value = {
      state: s.state,
      since: s.since ? new Date(s.since).toISOString() : null,
      clearedAt: s.clearedAt ? new Date(s.clearedAt).toISOString() : null,
    }
    cache = { at: nowMs, value }
    return value
  } catch (e) {
    try { console.warn('혼잡 상태 읽기 실패(무시):', e?.message || e) } catch (_) {}
    cache = { at: nowMs, value: OK }
    return OK
  }
}
