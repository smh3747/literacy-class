// step700: 구글 혼잡 알림 띠 — 순수 계산과 문구(네트워크·DB 없음). 표시 전용이다. 채점·저장·경보에는 쓰지 않는다.
//   "지금 혼잡 중인지, 언제부터인지, 풀렸는지"를 신호 시각 목록만으로 정한다.
//   신호는 운영 즉시 경보(lib/opsReport.js ALERT_RULES)가 쓰는 두 가지를 그대로 쓴다.
//     ① 학생이 [제출]을 눌렀을 때 난 채점 실패(서버의 자동 재시도 실패는 뺀 것)
//     ② 점수 없이 먼저 받아 둔 글(보류 저장)
//   기준 값도 경보와 같다(10분 안에 5번 / 5편, 전체 합계). 한 반 기준은 쓰지 않는다. 한 반만의 문제(열쇠 등)를 "구글 혼잡"으로 알리지 않기 위해서다.
//   값이 경보 기준과 같은지는 scripts/gate-congestion-notice.js가 고정한다(이 파일은 게이트가 직접 읽도록 import를 두지 않는다).
//
// 상태 3가지
//   busy      : 10분 창 기준을 넘는 중이거나, 기준은 내려갔지만 그 뒤로 채점에 성공한 흔적이 아직 없다.
//               (점심시간처럼 아무도 제출하지 않아 신호가 끊긴 것을 "정상"이라고 알리지 않기 위해서다. 12/8에는 마지막 신호가 12:32, 구글이 풀린 것은 13:13이었다.)
//   recovered : 마지막 신호 뒤에 채점 성공이 확인된 때부터 30분 동안.
//   ok        : 그 밖. 띠를 그리지 않는다. 성공 흔적 없이 마지막 신호에서 2시간이 지나면 말없이 ok로 돌아간다.

export const CONGESTION_WINDOW_MS = 10 * 60000
export const CONGESTION_FAIL_TOTAL = 5
export const CONGESTION_DEFER_TOTAL = 5
export const CONGESTION_RECOVERED_SHOW_MS = 30 * 60000
export const CONGESTION_QUIET_CAP_MS = 2 * 3600000
export const CONGESTION_LOOKBACK_MS = 4 * 3600000     // 신호를 읽는 범위(2시간 한도 + 30분 표시 + 여유)
export const CONGESTION_CACHE_MS = 60000              // 서버 인스턴스마다 이 시간 동안은 DB를 다시 읽지 않는다
export const CONGESTION_POLL_MS = 2 * 60000           // 화면이 다시 묻는 간격(탭이 보일 때만)

export const CONGESTION_BUSY_TEXT = (since) => `지금 구글 AI 서버가 혼잡해서 점수가 늦어지고 있어요${since ? `(${since}부터)` : ''}. 글은 모두 저장되고, 풀리면 자동으로 채점돼요.`
export const CONGESTION_RECOVERED_TEXT = '구글 AI가 다시 정상이에요. 늦어진 글은 채점되고 있어요.'

const toMs = (v) => (typeof v === 'number' ? v : Date.parse(v))
const sorted = (list, nowMs) => (list || []).map(toMs).filter(t => Number.isFinite(t) && t <= nowMs).sort((a, b) => a - b)

// 시각 목록 T에서 "직전 10분 안에 k번 이상"이 참인 구간들. i번째 신호에서 참이 되고, k번째 앞 신호가 창을 벗어날 때 거짓이 된다.
function busySpans(T, k) {
  const out = []
  for (let i = k - 1; i < T.length; i++) {
    if (T[i] - T[i - k + 1] < CONGESTION_WINDOW_MS) out.push([T[i], T[i - k + 1] + CONGESTION_WINDOW_MS])
  }
  return out
}

// 가장 나중 혼잡 한 번의 시작·끝(step701: 담임 안내가 "몇 시부터 몇 시까지"를 쓰려고 꺼냈다. 계산은 700과 같다).
// { failTimes, deferTimes, successTimes }: ISO 문자열 또는 ms 배열. nowMs 뒤의 값은 버린다.
// 돌려주는 값: null(혼잡 없음) 또는 { start, ongoing: true } 또는 { start, ongoing: false, clearedAt: ms | null }
//   clearedAt이 null이면 성공 흔적 없이 2시간이 지나 말없이 끝난 경우다.
export function congestionEpisodeOf({ failTimes, deferTimes, successTimes } = {}, nowMs = Date.now()) {
  const F = sorted(failTimes, nowMs), D = sorted(deferTimes, nowMs), S = sorted(successTimes, nowMs)
  const spans = [...busySpans(F, CONGESTION_FAIL_TOTAL), ...busySpans(D, CONGESTION_DEFER_TOTAL)].sort((a, b) => a[0] - b[0])
  if (spans.length === 0) return null
  // 겹치거나 30분 안에 다시 시작된 구간은 한 번의 혼잡으로 잇는다(시작 시각이 오락가락하지 않게). 가장 나중 것만 본다.
  let last = spans[0].slice()
  for (const sp of spans.slice(1)) {
    if (sp[0] <= last[1] + CONGESTION_RECOVERED_SHOW_MS) last[1] = Math.max(last[1], sp[1])
    else last = sp.slice()
  }
  const [start, end] = last
  if (nowMs < end) return { start, ongoing: true }
  // 기준은 내려갔다. 그 구간이 시작된 뒤의 마지막 신호보다 나중에 채점 성공이 있었는지 본다.
  const lastSignal = Math.max(...[...F, ...D].filter(t => t >= start))
  const firstSuccess = S.find(t => t > lastSignal)
  if (firstSuccess == null) {
    return nowMs - lastSignal < CONGESTION_QUIET_CAP_MS ? { start, ongoing: true } : { start, ongoing: false, clearedAt: null }
  }
  return { start, ongoing: false, clearedAt: Math.max(end, firstSuccess) }
}

// 돌려주는 값: { state: 'busy' | 'recovered' | 'ok', since: ms | null, clearedAt: ms | null }
export function congestionStateOf(signals = {}, nowMs = Date.now()) {
  const none = { state: 'ok', since: null, clearedAt: null }
  const ep = congestionEpisodeOf(signals, nowMs)
  if (!ep) return none
  if (ep.ongoing) return { state: 'busy', since: ep.start, clearedAt: null }
  if (ep.clearedAt != null && nowMs - ep.clearedAt < CONGESTION_RECOVERED_SHOW_MS) return { state: 'recovered', since: ep.start, clearedAt: ep.clearedAt }
  return none
}

// 한국 시간 "12:02"(화면 표시용. 기기 시간대와 무관하게 같은 글자가 나오게 고정한다)
export function kstHhmm(msOrIso) {
  const t = toMs(msOrIso)
  if (!Number.isFinite(t)) return ''
  return new Date(t + 9 * 3600000).toISOString().slice(11, 16)
}

// 띠에 쓸 값. 띠를 그리지 않을 때는 null.
export function congestionBannerOf(c) {
  if (!c || (c.state !== 'busy' && c.state !== 'recovered')) return null
  if (c.state === 'busy') return { tone: 'busy', text: CONGESTION_BUSY_TEXT(kstHhmm(c.since)) }
  return { tone: 'recovered', text: CONGESTION_RECOVERED_TEXT }
}
