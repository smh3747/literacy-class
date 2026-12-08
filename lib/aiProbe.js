// step693: 다른 AI 확인 장치의 순수 부분(게이트: scripts/gate-pending-batch.js). 서버 호출은 lib/aiProbe.server.js.
export const PROBE_EVERY_MS = 5 * 60 * 1000    // 전체 5분에 1회
export const PROBE_TIMEOUT_MS = 20 * 1000
export const PROBE_QUESTION = '1 더하기 1은 얼마인가요? 숫자만 답해 주세요.'   // 고정 질문. 글 본문·학생 정보를 넣지 않는다.
export const PROBE_PATH = 'deferred'           // 제출 기록의 경로가 이 값일 때만(글 먼저 저장)

export function shouldProbe(lastMs, nowMs) {
  return !(Number.isFinite(lastMs) && lastMs > 0 && nowMs - lastMs < PROBE_EVERY_MS)
}
