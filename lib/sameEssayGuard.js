// step704: 완전히 같은 글을 다시 내는 것을 막는다 — 순수 함수(네트워크·DB 없음). 게이트: scripts/gate-same-essay.js
//
// 배경(11/16~12/15): 같은 학생·주제에 같은 글이 다시 저장된 행 20개. 모두 "수정본 변화 필수"가 꺼진 주제였고 회차를 하나씩 썼다.
//   19개는 결과를 본 뒤 그대로 다시 낸 것, 1개(12/15)는 저장 응답을 못 받아 다시 낸 것.
// 규칙: 띄어쓰기·줄바꿈을 뺀 글자가 그 주제에서 이미 낸 글 중 하나와 100% 같을 때만 막는다. 주제 설정과 무관.
//   한 글자라도 다르면 여기서는 아무것도 하지 않는다(종전 90%·85% 검사가 그대로 판정).

export const SAME_ESSAY_BLOCK_TEXT = '✋ 앞에 낸 글과 똑같아요. 조금이라도 고쳐서 내 주세요.'
export const SAME_ESSAY_ALREADY_TEXT = '이 글은 이미 제출됐어요. 결과를 보여 드릴게요.'

// 띄어쓰기·줄바꿈·탭을 뺀 글자
export function essayLetters(text) {
  return typeof text === 'string' ? text.replace(/\s/g, '') : ''
}

// 글자가 100% 같은가(빈 글은 같다고 보지 않는다)
export function isSameEssay(a, b) {
  const x = essayLetters(a)
  return x.length > 0 && x === essayLetters(b)
}

/**
 * 제출 직전 조회한 그 주제의 내 글들(rows)과 견준다.
 * @param {{ text:string, shownEssay?:string, rows?:Array<{attempt?:number, essay_text?:string}> }} p
 *   shownEssay: 지금 화면이 "앞에 낸 글"로 알고 있는 글
 * @returns {null|'already'|'block'}
 *   null    같은 글이 없다 → 종전 흐름
 *   already 가장 최근 회차가 같은 글인데 화면은 그 글을 모른다(저장 응답을 못 받고 다시 낸 경우) → 저장된 결과로 안내
 *   block   그 밖에 같은 글이 있다 → 막는다
 */
export function sameEssayVerdict({ text, shownEssay, rows } = {}) {
  const list = Array.isArray(rows) ? rows : []
  const same = list.filter(r => r && isSameEssay(r.essay_text, text))
  if (same.length === 0) return null
  const maxAtt = Math.max(...list.map(r => (r && r.attempt) || 1))
  const latestIsSame = same.some(r => (r.attempt || 1) === maxAtt)
  if (latestIsSame && !isSameEssay(shownEssay, text)) return 'already'
  return 'block'
}
