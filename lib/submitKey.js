// step706: 제출 시도의 고유 번호(submitKey) 보관 — 순수 함수(저장소 접근은 부르는 쪽). 게이트: scripts/gate-submit-server.js
//   같은 주제·같은 단계·같은 글로 다시 누르면 같은 번호를 쓴다. 서버는 같은 번호의 글을 한 번만 저장하고,
//   응답을 못 받고 다시 누른 요청에는 저장된 결과를 돌려준다.
//   글이 한 글자라도 바뀌면 새 번호다. 결과를 화면에 보여 준 뒤에는 번호를 버린다(dropSubmitKey).
//   기기에는 글 본문을 두 번 두지 않는다(짧은 지문만 둔다).

export const SUBMIT_KEY_MAX = 20
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function submitKeyStoreName(userId) {
  return `submitKeys:${userId}`
}

// 글의 지문(길이 + 해시). 같은 글이면 같은 값.
export function essayPrint(text) {
  const s = typeof text === 'string' ? text : ''
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return `${s.length}:${h.toString(36)}`
}

export function isSubmitKey(v) {
  return typeof v === 'string' && UUID_RE.test(v)
}

const slotOf = (topicId, phase) => `${topicId}|${phase === 'rewrite' ? 'rewrite' : 'write'}`

/**
 * 이번 제출에 쓸 번호를 고른다.
 * @param store   기기에 둔 값(객체). 깨졌거나 없으면 빈 것으로 본다.
 * @param makeKey 새 번호를 만드는 함수(crypto.randomUUID)
 * @returns { key, store, reused }  store는 새 객체(받은 것을 고치지 않는다)
 */
export function pickSubmitKey(store, { topicId, phase, text, nowMs = Date.now() } = {}, makeKey) {
  const cur = (store && typeof store === 'object' && !Array.isArray(store)) ? store : {}
  const slot = slotOf(topicId, phase)
  const print = essayPrint(text)
  const had = cur[slot]
  if (had && isSubmitKey(had.key) && had.p === print) return { key: had.key, store: cur, reused: true }
  const key = makeKey()
  const next = { ...cur, [slot]: { key, p: print, t: nowMs } }
  // 오래된 것부터 버린다(기기 저장소가 끝없이 늘지 않게)
  const names = Object.keys(next)
  if (names.length > SUBMIT_KEY_MAX) {
    names.sort((a, b) => (Number(next[a]?.t) || 0) - (Number(next[b]?.t) || 0))
    for (const n of names.slice(0, names.length - SUBMIT_KEY_MAX)) if (n !== slot) delete next[n]
  }
  return { key, store: next, reused: false }
}

// 결과를 화면에 보여 준 뒤(또는 서버가 저장하지 않고 멈춘 뒤) 그 주제·단계의 번호를 버린다.
export function dropSubmitKey(store, topicId, phase) {
  const cur = (store && typeof store === 'object' && !Array.isArray(store)) ? store : {}
  const slot = slotOf(topicId, phase)
  if (!(slot in cur)) return cur
  const next = { ...cur }
  delete next[slot]
  return next
}
