// step701: 지나가는 김에 자동 채점 경로를 깨운다 — 서버 전용.
//   부르는 곳 3곳: pages/api/grade-backfill.js(받아 둔 글 채점 성공 직후), pages/api/grading-attempt.js(바로 채점된 제출의 완료 기록),
//   pages/api/version.js(열린 화면이 5분마다 부르는 버전 확인).
//   하는 일은 /api/grade-sweep에 요청 한 번 보내기뿐이다. 채점은 그 경로가 자기 시간 한도(300초) 안에서 한다.
//   부른 쪽의 응답을 늦추지 않는다: waitUntil에 맡기고, 10초 뒤에는 연결을 놓는다(불린 경로는 혼자 끝까지 돈다).
//   같은 서버 인스턴스에서는 1분에 한 번만 보낸다. 전체 1분 1회는 불린 경로가 표로 지킨다.
//   주소는 Vercel이 주는 운영 주소(VERCEL_PROJECT_PRODUCTION_URL)만 쓴다. 요청의 Host 값은 믿지 않는다(비밀 값이 엉뚱한 곳으로 가지 않게).
//   비밀 값(CRON_SECRET)이나 주소가 없으면(로컬 등) 아무것도 하지 않는다. 절대 던지지 않는다.
import { waitUntil } from '@vercel/functions'
import { SWEEP_KICK_EVERY_MS, SWEEP_KICK_WAIT_MS, SWEEP_TRIGGERS } from './gradeSweep'

let lastKickMs = 0

export function sweepBaseUrl() {
  const explicit = process.env.GRADE_SWEEP_BASE_URL
  if (explicit) return explicit.replace(/\/+$/, '')
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return host ? `https://${host}` : null
}

// 요청을 보내고, 그 요청이 끝나거나 10초가 지나면 풀리는 약속을 돌려준다. 보내지 않았으면 null.
export function sweepKickPromise(trigger) {
  try {
    const now = Date.now()
    if (now - lastKickMs < SWEEP_KICK_EVERY_MS) return null
    const secret = process.env.CRON_SECRET
    const base = sweepBaseUrl()
    if (!secret || !base) return null
    lastKickMs = now
    const trig = SWEEP_TRIGGERS.includes(trigger) ? trigger : 'manual'
    const ctrl = new AbortController()
    const timer = setTimeout(() => { try { ctrl.abort() } catch (_) {} }, SWEEP_KICK_WAIT_MS)
    const p = fetch(`${base}/api/grade-sweep`, {
      method: 'POST', signal: ctrl.signal,
      headers: { authorization: `Bearer ${secret}`, 'x-sweep-trigger': trig },
    }).then(() => {}, () => {}).finally(() => clearTimeout(timer))
    return p
  } catch (_) { return null }
}

// 응답과 따로 돌게 맡긴다. 보냈으면 true.
export function kickGradeSweep(trigger) {
  const p = sweepKickPromise(trigger)
  if (!p) return false
  try { waitUntil(p) } catch (_) {}
  return true
}
