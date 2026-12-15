// step704: "완전히 같은 글 다시 내기 막기"의 회귀 게이트 (읽기 전용)
//
// ▶ lib/sameEssayGuard.js · pages/student/index.js 수정본 제출부 수정 시 커밋 전 필수:
//     node scripts/gate-same-essay.js
//   고정하는 것: 띄어쓰기·줄바꿈을 뺀 글자가 100% 같을 때만 막는다(한 글자라도 다르면 종전 흐름),
//               주제의 변화 필수 설정과 무관, AI 호출·시도 기록·회차 계산보다 먼저 멈춘다,
//               저장 응답을 못 받고 다시 낸 글은 저장된 결과 화면으로 안내, 종전 90%·85% 검사와 문구는 그대로.

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

;(async () => {
  const root = path.join(__dirname, '..')
  const G = await import(pathToFileURL(path.join(root, 'lib/sameEssayGuard.js')).href)
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
  const results = []
  const rec = (name, pass, detail) => results.push({ name, pass: !!pass, detail: detail || '' })

  // ── 문구 ──
  rec('문구: 막는 안내', G.SAME_ESSAY_BLOCK_TEXT === '✋ 앞에 낸 글과 똑같아요. 조금이라도 고쳐서 내 주세요.')
  rec('문구: 이미 제출된 글 안내', G.SAME_ESSAY_ALREADY_TEXT === '이 글은 이미 제출됐어요. 결과를 보여 드릴게요.')
  rec('문구에 대시(—)·반말 지칭이 없다', ![G.SAME_ESSAY_BLOCK_TEXT, G.SAME_ESSAY_ALREADY_TEXT].some(v => /—|네가|너의|네 /.test(v)))

  // ── 같은 글 판정 ──
  rec('완전히 같으면 같다', G.isSameEssay('나는 학교에 갔다.', '나는 학교에 갔다.') === true)
  rec('띄어쓰기·줄바꿈·탭만 다르면 같다', G.isSameEssay('나는 학교에 갔다.\n재미있었다.', ' 나는  학교에\t갔다. 재미있었다.\r\n') === true)
  rec('한 글자라도 다르면 다르다', G.isSameEssay('나는 학교에 갔다.', '나는 학교에 갔다!') === false && G.isSameEssay('나는 학교에 갔다.', '나는 학교에 갔다') === false && G.isSameEssay('가나다', '가나다라') === false)
  rec('문장 부호·이모지·대소문자도 글자로 센다', G.isSameEssay('좋아요', '좋아요.') === false && G.isSameEssay('Good', 'good') === false && G.isSameEssay('좋아요😀', '좋아요') === false)
  rec('빈 글·글이 아닌 값은 같다고 보지 않는다', G.isSameEssay('', '') === false && G.isSameEssay('  \n', ' ') === false && G.isSameEssay(null, null) === false && G.isSameEssay(undefined, '가') === false)

  // ── 제출 직전 조회와 견주기 ──
  const rows = [{ attempt: 1, essay_text: '첫 글' }, { attempt: 2, essay_text: '둘째 글' }, { attempt: 3, essay_text: '셋째 글' }]
  rec('같은 글이 없으면 null(종전 흐름)', G.sameEssayVerdict({ text: '넷째 글', shownEssay: '셋째 글', rows }) === null)
  rec('한 글자만 달라도 null', G.sameEssayVerdict({ text: '셋째 글.', shownEssay: '셋째 글', rows }) === null)
  rec('조회 결과가 없거나 비면 null', G.sameEssayVerdict({ text: '가', shownEssay: '나', rows: [] }) === null && G.sameEssayVerdict({ text: '가', shownEssay: '나', rows: null }) === null && G.sameEssayVerdict() === null)
  rec('12/15 재연: 3회차가 저장됐는데 화면은 2회차까지만 안다 → already', G.sameEssayVerdict({ text: '셋째 글', shownEssay: '둘째 글', rows }) === 'already')
  rec('already는 띄어쓰기만 다른 글에도 같다', G.sameEssayVerdict({ text: '셋째  글\n', shownEssay: '둘째 글', rows }) === 'already')
  rec('화면이 아는 바로 앞 글과 같으면 block', G.sameEssayVerdict({ text: '셋째 글', shownEssay: '셋째 글', rows }) === 'block')
  rec('한 회차 건너 앞 글과 같으면 block(가장 최근 글이 아님)', G.sameEssayVerdict({ text: '둘째 글', shownEssay: '셋째 글', rows }) === 'block' && G.sameEssayVerdict({ text: '첫 글', shownEssay: '셋째 글', rows }) === 'block')
  rec('같은 회차 중복 행이 있어도 판정이 같다', G.sameEssayVerdict({ text: '셋째 글', shownEssay: '둘째 글', rows: [...rows, { attempt: 3, essay_text: '다른 글' }] }) === 'already')
  rec('회차 값이 없는 행은 1회차로 본다', G.sameEssayVerdict({ text: '첫 글', shownEssay: '', rows: [{ essay_text: '첫 글' }] }) === 'already')
  rec('본문이 없는 행은 건너뛴다', G.sameEssayVerdict({ text: '가', shownEssay: '나', rows: [{ attempt: 1, essay_text: null }, { attempt: 2 }, null] }) === null)

  // ── 학생 화면 수정본 제출부 ──
  const home = read('pages/student/index.js')
  const rwStart = home.indexOf('const submitRewrite = async () => {')
  const rw = home.slice(rwStart, home.indexOf("console.error('수정본 제출 오류:'", rwStart))
  const at = (needle) => rw.indexOf(needle)
  rec('가져오기: 순수 함수 파일에서', home.includes("from '../../lib/sameEssayGuard'"))
  rec('화면 검사: 글자 수 확인 뒤, 확인 창 앞', at('if (isSameEssay(essay, rewriteEssay)) return alert(SAME_ESSAY_BLOCK_TEXT)') > at('글이 너무 길어요!') && at('if (isSameEssay(essay, rewriteEssay)) return alert(SAME_ESSAY_BLOCK_TEXT)') < at("if (!confirm('다시 제출하면 지금 쓴 글로 바뀌고, AI가 다시 채점해요."))
  rec('화면 검사: 종전 변화 검사(90%·85%)보다 먼저, 주제 설정을 보지 않는다', at('if (isSameEssay(essay, rewriteEssay))') < at('const requireChange = todayTopic?.require_rewrite_change') && !/require_rewrite_change[^\n]*isSameEssay|isSameEssay[^\n]*requireChange/.test(rw))
  rec('화면 검사: 연타 잠금을 걸기 전에 끝난다(잠금이 남지 않는다)', at('if (isSameEssay(essay, rewriteEssay))') < at('submittingRef.current = true'))
  rec('종전 변화 검사: 기준과 문구 그대로', rw.includes('if (requireChange && sim >= 0.9 && lenDiff < longer.length * 0.07) {') && rw.includes('if (sim >= 0.85 && lenDiff < longer.length * 0.1) {') && rw.includes("'✋ 아직 제출할 수 없어요!\\n\\n'") && rw.includes("'✏️ 바로 앞에 낸 글이랑 거의 똑같아요!\\n\\n'") && rw.includes("'그래도 이대로 제출할까요?'"))
  rec('조회: 그 주제의 내 글 본문을 함께 읽는다(삭제된 글 제외, 10초 제한 그대로)', rw.includes(".select('attempt, extra_rewrite_allowed, essay_text').eq('user_id', user.id).eq('topic_id', todayTopic.id)\n        .is('deleted_at', null), REWRITE_PRECHECK_TIMEOUT_MS))"))
  const v = at('const sameVerdict = sameEssayVerdict({ text: rewriteEssay, shownEssay: essay, rows: existingSubs })')
  rec('조회 검사: 조회 실패 처리 뒤에 본다', v > at('if (existingSubsErr) {'))
  rec('조회 검사: 수정 횟수 계산·시도 기록·AI 호출보다 먼저', v > 0 && v < at('const maxRewrites =') && v < at("markGradingAttempt('start'") && v < at("await callAI('rewriteGrading'"))
  const blk = rw.slice(v, at('// max_rewrites: 0이면 수정 불가'))
  rec('조회 검사: 멈출 때 잠금과 로딩 표시를 푼다', /if \(sameVerdict\) \{\n\s+submittingRef\.current = false\n\s+setRewriting\(false\)/.test(blk))
  rec('조회 검사: already면 안내 → 기기 초안 정리 → 저장된 글 화면으로', /if \(sameVerdict === 'already'\) \{\n\s+alert\(SAME_ESSAY_ALREADY_TEXT\)\n\s+clearSlotsFor\(todayTopic\.id, 'rewrite'\)\n\s+await loadTodayTopic\(user, todayTopic\.id\)\n\s+return\n/.test(blk))
  rec('조회 검사: 그 밖은 막는 안내', blk.includes('return alert(SAME_ESSAY_BLOCK_TEXT)'))
  rec('조회 검사: 이 구간에서 AI·저장·시도 기록을 부르지 않는다', !/callAI\(|\.insert\(|\.update\(|markGradingAttempt\(/.test(blk))
  rec('수정 횟수 제한: 계산 그대로', rw.includes('const maxAtt = Math.max(...existingSubs.map(s => s.attempt || 1))') && rw.includes('nextAttempt = maxAtt + 1') && rw.includes('if (maxAtt >= 1 + maxRewrites) {') && rw.includes('const allowed = existingSubs.filter(s => (s.attempt || 1) === maxAtt).some(s => s.extra_rewrite_allowed)'))
  rec('수정본: AI 호출과 저장은 한 번씩(순서 그대로)', (rw.match(/await callAI\('rewriteGrading'/g) || []).length === 1 && (rw.match(/await runGradedSave\(/g) || []).length === 1 && at("await callAI('rewriteGrading'") < at("await runGradedSave({ kind: 'rewrite'"))
  const first = home.slice(home.indexOf('const submitEssay = async () => {'), home.indexOf('// 수정본 제출'))
  rec('첫 글 제출부는 손대지 않았다(이미 낸 글이 있으면 종전 안내)', !first.includes('sameEssayVerdict') && !first.includes('isSameEssay(') && first.includes("alert('이 주제에는 이미 제출한 글이 있어요. 화면을 새로 불러올게요.')"))

  // ── 서버·spell 전담 파일 미접촉 ──
  const lib = read('lib/sameEssayGuard.js')
  rec('순수 함수 파일: 가져오기·네트워크·DB가 없다', !/^import |require\(|fetch\(|supabase/m.test(lib))
  rec('서버 채점 경로는 이 검사를 모른다(프롬프트·채점 불변)', !read('pages/api/ai.js').includes('sameEssayGuard') && !read('lib/prompts.server.js').includes('sameEssay'))

  let pass = 0, fail = 0
  for (const r of results) { if (r.pass) pass++; else fail++; console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  — ${r.detail}` : ''}`) }
  console.log(`\n전체 ${pass}/${pass + fail} PASS${fail ? `  (실패 ${fail}건)` : ''}`)
  process.exitCode = fail ? 1 : 0
})().catch(e => { console.error('게이트 실행 오류:', e && e.stack ? e.stack : e); process.exitCode = 1 })
