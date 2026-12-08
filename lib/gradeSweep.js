// step701: 점수 대기 글을 서버가 알아서 채점 — 순수 계산·문구 + 주입식 실행기(네트워크·DB 없음). 게이트: scripts/gate-grade-sweep.js
//   채점 자체는 lib/gradePending.server.js(696의 서버 내부 채점 길)가 한다. 이 파일은 순서·시간 예산·멈춤·알림 규칙만 정한다.
//   멈춤과 학급 상한은 버튼과 같은 실행기(lib/pendingBatch.js)를 그대로 쓴다: 구글 거절이 2번 이어지면 그 회차를 멈추고,
//   한 반에서 60초에 4편까지만 시작한다. 확장자를 적은 import는 게이트(node 직접 실행)와 Next 빌드 양쪽에서 읽히게 하려는 것이다.
import { runPendingBatch, failKindOf } from './pendingBatch.js'

export const SWEEP_BUDGET_MS = 240 * 1000          // 한 회차가 새 글을 시작하는 시간(경로 한도 300초 안)
export const SWEEP_MAX_ITEMS = 60                  // 한 회차가 읽는 대기 글 수
export const SWEEP_KICK_EVERY_MS = 60 * 1000       // 같은 서버 인스턴스는 1분에 한 번만 깨운다
export const SWEEP_KICK_WAIT_MS = 10 * 1000        // 깨운 쪽은 이만큼만 기다리고 손을 뗀다(불린 경로는 혼자 끝까지 돈다)
export const SWEEP_STUCK_MS = 24 * 3600 * 1000     // 이보다 오래 기다린 글은 순서에서 뒤로 보내고, 담임에게 알린다
export const SWEEP_STUCK_NOTICE_EVERY_MS = 7 * 24 * 3600 * 1000   // 담임 알림은 반마다 7일에 한 번
export const SWEEP_TRIGGERS = ['backfill', 'attempt', 'version', 'cron', 'manual']

// 전체 1분 1회: 이 값을 grade_sweeps 표의 기본 키로 넣는다(같은 분에 두 번째로 넣으려는 쪽은 실패한다)
export function minuteKey(nowMs) {
  return new Date(Math.floor(nowMs / 60000) * 60000).toISOString().slice(0, 16)
}

// 순서: 하루가 안 된 글을 오래된 것부터, 그 뒤에 하루 넘게 기다린 글을 오래된 것부터.
//   며칠째 안 되는 글이 새 글을 막지 않게 하려는 것이다.
export function sweepOrder(items, nowMs) {
  const t = (it) => Date.parse(it?.sub?.created_at || '') || 0
  const byAge = (a, b) => t(a) - t(b)
  const fresh = [], stuck = []
  for (const it of items || []) (nowMs - t(it) > SWEEP_STUCK_MS ? stuck : fresh).push(it)
  return [...fresh.sort(byAge), ...stuck.sort(byAge)]
}

// 본체(lib/gradePending.server.js gradeWaitingSubmission)의 답 → 실행기가 읽는 모양
//   채점됨 → success / 그사이 다른 곳이 채점했거나 잡고 있음 → already / 구글 실패 → error·code(실행기가 혼잡인지 가른다)
//   그 밖(학급 상한, 평가기준 없음, 반 없음, DB 오류) → 이번 회차에서는 건너뛴다
export function sweepResultOf(r) {
  if (!r) return { success: false, error: 'skip' }
  if (r.status === 'done') return r.raced ? { success: false, already: true } : { success: true }
  if (r.status !== 'pending' && r.status !== 'failed') return { success: false, already: true }
  if (r.reason === 'claimed') return { success: false, already: true }
  if (r.reason === 'ai_failed') return { success: false, error: r.error || 'AI가 응답하지 않습니다', code: r.code || null }
  return { success: false, error: `skip:${r.reason || 'unknown'}` }
}

/**
 * 한 회차를 돈다.
 * @param items [{ sub: { id, created_at, ... }, classId, isTest }]
 * @param deps { gradeOne(item) → 본체의 답, now(), sleep(ms), budgetMs? }
 * @returns { state, total, graded, gradedTest, already, skipped, left }   graded는 운영 반만, gradedTest는 시험 반
 */
export async function runSweepCore(items, deps) {
  const { gradeOne, now = () => Date.now(), sleep, budgetMs = SWEEP_BUDGET_MS } = deps
  const t0 = now()
  const dailyClasses = new Set()   // 하루 한도에 걸린 반은 이번 회차에서 뺀다(다른 반은 계속한다)
  let graded = 0, gradedTest = 0
  const p = await runPendingBatch(items, {
    now, ...(sleep ? { sleep } : {}),
    order: (list) => sweepOrder(list, t0),
    shouldStop: () => now() - t0 >= budgetMs,
    claim: async () => true,   // 선점은 본체가 한다
    regrade: async (item) => {
      if (dailyClasses.has(item.classId)) return { success: false, error: 'skip:daily' }
      let r
      try { r = sweepResultOf(await gradeOne(item)) } catch (e) { r = { success: false, error: 'skip:error' } }
      if (r.success) { if (item.isTest) gradedTest++; else graded++ }
      else if (!r.already && failKindOf(r) === 'daily') { dailyClasses.add(item.classId); return { success: false, error: 'skip:daily' } }
      return r
    },
  })
  return { state: p.state, total: p.total, graded, gradedTest, already: p.already, skipped: p.skipped, left: p.left }
}

// ── 담임 알림: 하루 넘게 점수를 못 받은 글 ──
export const STUCK_NOTICE_TITLE = '⏳ 점수를 아직 못 받은 글이 있어요'
export const stuckNoticeBody = (n) => `점수를 아직 못 받은 글이 ${n}편 있어요. 학생 글 보기에서 [한 번에 채점하기]를 눌러 주세요.`
// lastNoticeMs: 그 담임에게 같은 제목으로 마지막에 보낸 시각(없으면 null)
export function stuckNoticeDue(lastNoticeMs, nowMs) {
  return lastNoticeMs == null || !Number.isFinite(lastNoticeMs) || nowMs - lastNoticeMs >= SWEEP_STUCK_NOTICE_EVERY_MS
}

// ── 담임 알림: 혼잡이 끝난 날(15:00 운영 보고 크론) ──
export const DAY_NOTICE_TITLE = '📮 구글 AI 서버가 혼잡했던 날이에요'
export const DAY_NOTICE_EVERY_MS = 20 * 3600 * 1000   // 반마다 하루 1통
const hhmm = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(11, 16)
const kstDay = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10)
// since·until: 혼잡이 시작되고 풀린 시각(ms). n: 그 반에서 점수가 늦어진 글 수. left: 그중 아직 기다리는 글 수.
export function dayNoticeBody({ since, until, n, left, nowMs }) {
  const day = kstDay(since) === kstDay(nowMs) ? '오늘' : '어제'
  const head = `${day} ${hhmm(since)}부터 ${hhmm(until)}까지 구글 AI 서버가 혼잡했어요.`
  const mid = left > 0
    ? `우리 반 글 ${n}편 중 ${left}편이 아직 점수를 기다리고 있어요. 학생 글 보기에서 [한 번에 채점하기]를 눌러 주세요.`
    : `우리 반 글 ${n}편의 점수가 늦게 나왔고, 지금은 모두 채점됐어요.`
  return `${head} ${mid} 학생 글은 하나도 없어지지 않았어요.`
}
