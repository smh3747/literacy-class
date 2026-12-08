// step693: "점수를 기다리는 글 한 번에 채점" 조율 — 순수 함수 + 주입식 실행기(브라우저 공용). 게이트: scripts/gate-pending-batch.js
//   교사 화면(학생 글 보기)과 관리자 화면(운영 보고 카드)이 같은 실행기를 쓴다.
//   채점 자체는 기존 재평가 경로(lib/regrade.js regradeSubmission)를 그대로 부른다. 이 파일은 순서·상한·멈춤만 정한다.
//   학급 상한은 나중 채점(pages/api/grade-backfill.js)과 같은 값이다. lib/gradeDefer.js의 CLASS_CAP·CLASS_CAP_WINDOW_MS와 같음을 게이트로 고정한다
//   (게이트가 이 파일을 node로 바로 읽을 수 있게 import를 두지 않는다).
export const BATCH_CLASS_CAP = 4
export const BATCH_CLASS_WINDOW_MS = 60 * 1000

// step696: 서버가 학급 상한(학생 화면의 자동 채점과 합쳐 60초 4건)이라고 답하면 이만큼 쉬고 같은 글을 다시 부탁한다
export const BATCH_CAP_RETRY_MS = 15 * 1000
export const BATCH_CAP_RETRIES = 6
export const BATCH_STOP_AFTER = 2   // 구글 거절·시간 초과가 이만큼 이어지면 멈춘다
export const BATCH_BUSY_MESSAGE = '구글 AI가 아직 바빠요. 잠시 뒤 다시 눌러 주세요.'
export const BATCH_DAILY_MESSAGE = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 눌러 주세요.'

// 이 반에서 지금 채점을 시작해도 되는가. 안 되면 기다릴 시간(ms). starts: 그 반에서 시작한 시각(ms) 목록.
export function nextStartDelay(starts, nowMs, cap = BATCH_CLASS_CAP, windowMs = BATCH_CLASS_WINDOW_MS) {
  const recent = (starts || []).filter(t => nowMs - t < windowMs).sort((a, b) => a - b)
  if (recent.length < cap) return 0
  return Math.max(0, recent[recent.length - cap] + windowMs - nowMs)
}

// 실패 종류. 'daily' 하루 한도 / 'busy' 구글 거절(503)·분당 한도(429)·시간 초과 / 'other' 그 밖(그 글만 건너뛴다)
export function failKindOf(result) {
  const msg = String(result?.error || '')
  if (/일일 한도|per day|PerDay|daily\]/i.test(msg)) return 'daily'
  if (result?.code === 'AI_CONGESTED') return 'busy'
  if (/\b503\b|\b429\b|overloaded|high demand|RESOURCE_EXHAUSTED|TIMEOUT|응답하지 않|초과|바빠/i.test(msg)) return 'busy'
  return 'other'
}

// 오래 기다린 글부터
export function orderItems(items) {
  return [...(items || [])].sort((a, b) => String(a.sub?.created_at || '').localeCompare(String(b.sub?.created_at || '')))
}

export function progressText(p) {
  if (!p) return ''
  const base = `${p.total}편 중 ${p.graded}편 채점했어요.`
  if (p.state === 'running') return p.waiting ? `${base} 한 반에서 한꺼번에 몰리지 않게 잠깐 쉬고 있어요.` : `${base} 채점하는 중이에요...`
  const extra = []
  if (p.already > 0) extra.push(`그사이 점수가 나온 글 ${p.already}편`)
  if (p.skipped > 0) extra.push(`채점하지 못한 글 ${p.skipped}편`)
  const tail = extra.length ? ` (${extra.join(', ')})` : ''
  if (p.state === 'busy') return `${base}${tail} ${BATCH_BUSY_MESSAGE}`
  if (p.state === 'daily') return `${base}${tail} ${BATCH_DAILY_MESSAGE}`
  return `${base}${tail}`
}

/**
 * 대기 글을 순서대로 채점한다.
 * @param items [{ sub, topic, classId }]
 * @param deps { regrade(item) → { success, already?(그사이 채점됨), error?, code? }, claim(item) → boolean(false면 이미 채점됨), onProgress(p), sleep(ms), now(),
 *               order?(items) → items(step701. 없으면 오래 기다린 글부터), shouldStop?() → boolean(step701. 참이면 다음 글을 시작하지 않고 'stopped'로 끝낸다) }
 * @returns { state: 'done'|'busy'|'daily'|'stopped', total, graded, already, skipped, left }
 */
export async function runPendingBatch(items, deps) {
  const { regrade, claim, onProgress = () => {}, sleep = (ms) => new Promise(r => setTimeout(r, ms)), now = () => Date.now(), order = orderItems, shouldStop = () => false } = deps
  const list = order(items)
  const p = { state: 'running', total: list.length, graded: 0, already: 0, skipped: 0, left: list.length, waiting: false }
  const startsByClass = new Map()
  let busyRun = 0
  onProgress({ ...p })
  for (const item of list) {
    if (shouldStop()) { p.state = 'stopped'; break }
    const key = item.classId || 'none'
    const starts = startsByClass.get(key) || []
    const wait = nextStartDelay(starts, now())
    if (wait > 0) { p.waiting = true; onProgress({ ...p }); await sleep(wait); p.waiting = false; onProgress({ ...p }); if (shouldStop()) { p.state = 'stopped'; break } }
    // 그사이 학생 화면이 채점했으면 건너뛴다(같은 글을 두 번 채점하지 않는다)
    let mine = true
    try { mine = await claim(item) } catch (_) { mine = true }
    if (mine === false) { p.already++; p.left--; onProgress({ ...p }); continue }
    starts.push(now()); startsByClass.set(key, starts)
    let r
    try { r = await regrade(item) } catch (e) { r = { success: false, error: e?.message || String(e) } }
    if (r && r.success) { p.graded++; p.left--; busyRun = 0; onProgress({ ...p }); continue }
    if (r && r.already) { p.already++; p.left--; onProgress({ ...p }); continue }   // step696: 서버가 "이미 채점됨"이라고 답한 글
    const kind = failKindOf(r)
    if (kind === 'daily') { p.state = 'daily'; break }
    if (kind === 'busy') { busyRun++; if (busyRun >= BATCH_STOP_AFTER) { p.state = 'busy'; break } onProgress({ ...p }); continue }
    p.skipped++; p.left--; busyRun = 0; onProgress({ ...p })
  }
  if (p.state === 'running') p.state = p.left > 0 ? 'busy' : 'done'   // 남은 글은 구글이 거절한 글뿐이다
  onProgress({ ...p })
  return p
}
