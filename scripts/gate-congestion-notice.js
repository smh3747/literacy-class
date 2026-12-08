// step700: 구글 혼잡 알림 띠 회귀 게이트 (읽기 전용 — lib는 import만, 네트워크·DB 접근 없음)
//
// ▶ lib/congestionNotice.js · lib/congestionNotice.server.js · pages/api/congestion.js · components/CongestionBanner.js
//   · lib/gradeStatus.js(STUDENT_PENDING_CARD_ 문구) 수정 시 커밋 전 실행:  node scripts/gate-congestion-notice.js
//   고정하는 것: 기준 값이 운영 즉시 경보와 같다, 혼잡·풀림·평소 상태 계산(12/8 흐름 포함), 띠 문구와 학생 카드 문구,
//   서버 경로가 상태 3개 값만 돌려주고 쓰기를 하지 않는다, 교사 화면 두 곳 배선, 채점·경보 코드 미접촉.

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

;(async () => {
  const root = path.join(__dirname, '..')
  const imp = (rel) => import(pathToFileURL(path.join(root, rel)).href)
  const src = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
  const cn = await imp('lib/congestionNotice.js')
  const ops = await imp('lib/opsReport.js')
  const gs = await imp('lib/gradeStatus.js')
  const gd = await imp('lib/gradeDefer.js')

  const results = []
  const rec = (name, pass, detail = '') => results.push({ name, pass, detail })
  const MIN = 60000
  // 12/8 기준 시각(KST)을 ms로. at('12:02') 꼴.
  const at = (hhmm, sec = 0) => Date.parse(`2026-12-08T${hhmm}:${String(sec).padStart(2, '0')}+09:00`)
  const st = (sig, now) => cn.congestionStateOf(sig, now)

  // ── 기준 값 ──
  rec('10분 창·5번·5편이 운영 즉시 경보와 같다', cn.CONGESTION_WINDOW_MS === ops.ALERT_WINDOW_MS && cn.CONGESTION_FAIL_TOTAL === ops.ALERT_RULES.grade_fail.total && cn.CONGESTION_DEFER_TOTAL === ops.ALERT_RULES.deferred.total)
  rec('경보 기준은 그대로(5·한 반 3 / 5 / 5·한 반 3 / 5)', JSON.stringify(ops.ALERT_RULES) === JSON.stringify({ grade_fail: { total: 5, perClass: 3 }, deferred: { total: 5 }, no_result: { total: 5, perClass: 3 }, stale: { total: 5 } }))
  rec('풀린 뒤 30분 표시, 성공 흔적 없으면 2시간, 서버 1분 보관, 화면 2분 간격', cn.CONGESTION_RECOVERED_SHOW_MS === 30 * MIN && cn.CONGESTION_QUIET_CAP_MS === 120 * MIN && cn.CONGESTION_CACHE_MS === MIN && cn.CONGESTION_POLL_MS === 2 * MIN)
  rec('읽는 범위(4시간)가 2시간 한도 + 30분 표시보다 길다', cn.CONGESTION_LOOKBACK_MS >= cn.CONGESTION_QUIET_CAP_MS + cn.CONGESTION_RECOVERED_SHOW_MS + cn.CONGESTION_WINDOW_MS)

  // ── 평소 ──
  rec('신호 없음 → ok', st({}, at('12:00')).state === 'ok' && st({ failTimes: [], deferTimes: [], successTimes: [] }, at('12:00')).state === 'ok')
  rec('보류 4편 → ok(기준 미만)', st({ deferTimes: [at('12:00'), at('12:01'), at('12:02'), at('12:03')] }, at('12:04')).state === 'ok')
  rec('실패 3번 + 보류 3편 → ok(두 신호를 합치지 않는다)', st({ failTimes: [at('12:00'), at('12:01'), at('12:02')], deferTimes: [at('12:00'), at('12:01'), at('12:02')] }, at('12:03')).state === 'ok')
  rec('보류 5편이 10분 넘게 흩어져 있으면 ok', st({ deferTimes: [at('12:00'), at('12:03'), at('12:06'), at('12:09'), at('12:11')] }, at('12:11')).state === 'ok')

  // ── 혼잡 ──
  {
    const D = [at('11:56'), at('11:58'), at('12:00'), at('12:01'), at('12:02')]
    const a = st({ deferTimes: D }, at('12:02', 30))
    rec('보류 5편째에서 혼잡, 시작 시각은 5편째 시각', a.state === 'busy' && a.since === at('12:02') && a.clearedAt === null, JSON.stringify(a))
    rec('4편째까지는 아직 ok', st({ deferTimes: D }, at('12:01', 30)).state === 'ok')
    const F = [at('12:00'), at('12:01'), at('12:02'), at('12:03'), at('12:04')]
    const b = st({ failTimes: F }, at('12:05'))
    rec('눌렀을 때 실패 5번으로도 혼잡', b.state === 'busy' && b.since === at('12:04'), JSON.stringify(b))
    rec('지금보다 나중 시각의 신호는 버린다', st({ deferTimes: D }, at('12:00', 30)).state === 'ok')
    rec('ISO 문자열도 받는다', st({ deferTimes: D.map(t => new Date(t).toISOString()) }, at('12:03')).state === 'busy')
  }

  // ── 12/8 흐름: 신호 11:56~12:32, 그사이 성공 3번, 구글이 풀린 뒤 첫 성공 13:12 ──
  {
    const D = ['11:56', '11:56', '12:00', '12:01', '12:01', '12:02', '12:03', '12:03', '12:06', '12:08', '12:09', '12:10', '12:11', '12:11', '12:13', '12:16', '12:17', '12:19', '12:21', '12:25', '12:32'].map(h => at(h))
    const S = [at('11:57', 22), at('11:57', 49), at('12:08', 49), at('12:17', 59), at('12:30', 42), at('13:12', 7)]
    const sig = { deferTimes: D, successTimes: S }
    rec('12/8 12:00에는 아직 ok(3편)', st(sig, at('12:00', 30)).state === 'ok')
    const a = st(sig, at('12:05'))
    rec('12/8 12:05 혼잡, 12:01부터(5편째)', a.state === 'busy' && cn.kstHhmm(a.since) === '12:01', JSON.stringify(a))
    rec('12/8 12:20 혼잡이 이어지고 시작 시각은 그대로(그사이 성공이 있어도)', st(sig, at('12:20')).state === 'busy' && st(sig, at('12:20')).since === a.since)
    rec('12/8 12:50: 신호는 끊겼지만 그 뒤 성공이 없어 계속 혼잡', st(sig, at('12:50')).state === 'busy' && st(sig, at('12:50')).since === a.since)
    rec('12/8 13:11까지 혼잡', st(sig, at('13:11')).state === 'busy')
    const r = st(sig, at('13:13'))
    rec('12/8 13:13 풀림(13:12 성공 시각부터)', r.state === 'recovered' && r.clearedAt === at('13:12', 7), JSON.stringify(r))
    rec('12/8 13:41까지 풀림 띠', st(sig, at('13:41')).state === 'recovered')
    rec('12/8 13:43에는 사라짐', st(sig, at('13:43')).state === 'ok')
    const noS = { deferTimes: D, successTimes: S.slice(0, 5) }
    rec('성공 흔적이 끝내 없으면 마지막 신호 뒤 2시간(14:31)까지 혼잡, 그 뒤 말없이 ok', st(noS, at('14:31')).state === 'busy' && st(noS, at('14:33')).state === 'ok')
  }

  // ── 풀림 ──
  {
    const D = [at('12:00'), at('12:01'), at('12:02'), at('12:03'), at('12:04')]
    // 마지막 신호 직후에 성공이 있어도 10분 창이 끝나기 전에는 혼잡
    const sig = { deferTimes: D, successTimes: [at('12:05')] }
    rec('창이 안 끝났으면 성공이 있어도 혼잡', st(sig, at('12:09')).state === 'busy')
    const r = st(sig, at('12:11'))
    rec('창이 끝난 시각(첫 신호 + 10분)이 풀린 시각', r.state === 'recovered' && r.clearedAt === at('12:10'), JSON.stringify(r))
    rec('풀린 뒤 29분은 띠, 31분은 없음', st(sig, at('12:39')).state === 'recovered' && st(sig, at('12:41')).state === 'ok')
    rec('마지막 신호보다 앞선 성공은 세지 않는다', st({ deferTimes: D, successTimes: [at('12:03', 30)] }, at('12:20')).state === 'busy')
    // 풀린 뒤 다시 혼잡
    const again = { deferTimes: [...D, at('13:00'), at('13:01'), at('13:02'), at('13:03'), at('13:04')], successTimes: [at('12:05')] }
    const b = st(again, at('13:05'))
    rec('풀리고 30분 넘게 지나 다시 몰리면 새 시작 시각으로 혼잡', b.state === 'busy' && b.since === at('13:04'), JSON.stringify(b))
    const soon = { deferTimes: [...D, at('12:30'), at('12:31'), at('12:32'), at('12:33'), at('12:34')], successTimes: [at('12:05')] }
    const c = st(soon, at('12:35'))
    rec('30분 안에 다시 몰리면 같은 혼잡으로 잇는다(시작 시각 유지)', c.state === 'busy' && c.since === at('12:04'), JSON.stringify(c))
  }

  // ── 문구 ──
  {
    const busy = cn.congestionBannerOf({ state: 'busy', since: new Date(at('12:02')).toISOString(), clearedAt: null })
    rec('혼잡 띠 문구', busy && busy.tone === 'busy' && busy.text === '지금 구글 AI 서버가 혼잡해서 점수가 늦어지고 있어요(12:02부터). 글은 모두 저장되고, 풀리면 자동으로 채점돼요.', busy && busy.text)
    const rc = cn.congestionBannerOf({ state: 'recovered', since: null, clearedAt: new Date(at('13:12')).toISOString() })
    rec('풀림 띠 문구', rc && rc.tone === 'recovered' && rc.text === '구글 AI가 다시 정상이에요. 늦어진 글은 채점되고 있어요.', rc && rc.text)
    rec('평소·빈 값·모르는 상태는 띠 없음', cn.congestionBannerOf({ state: 'ok' }) === null && cn.congestionBannerOf(null) === null && cn.congestionBannerOf({ state: 'x' }) === null)
    rec('시작 시각이 없으면 괄호를 빼고 쓴다', cn.CONGESTION_BUSY_TEXT('') === '지금 구글 AI 서버가 혼잡해서 점수가 늦어지고 있어요. 글은 모두 저장되고, 풀리면 자동으로 채점돼요.')
    rec('시각은 한국 시간 두 자리', cn.kstHhmm('2026-12-08T03:02:00Z') === '12:02' && cn.kstHhmm('2026-12-08T15:05:00Z') === '00:05' && cn.kstHhmm('x') === '')
    rec('학생 보류 카드 문구', gs.STUDENT_PENDING_CARD_MESSAGE === '구글 AI 서버가 지금 많이 바빠요. 글은 잘 저장됐어요. 점수가 나오게 다온클래스가 계속 챙기고 있어요.' && gs.STUDENT_PENDING_CARD_NOTE === '점수가 나오면 여기에서 볼 수 있어요.')
    rec('"기록" 화면 문구와 15분 뒤 멈춤 안내(693)는 그대로', gs.STUDENT_PENDING_MESSAGE === '글은 잘 냈어요. AI가 바빠서 점수는 조금 뒤에 나와요.' && gd.POLL_STOPPED_TEXT === '아직 점수가 나오지 않았어요. 이 주제를 다시 열면 이어서 채점해요. 급하면 선생님께 말해 주세요.')
    const all = [busy.text, rc.text, gs.STUDENT_PENDING_CARD_MESSAGE, gs.STUDENT_PENDING_CARD_NOTE]
    rec('문구에 대시·반말 지칭·모델 이름 없음', !all.some(t => /—|너의|네 글|gemini|flash/i.test(t)) && all.every(t => /요\.$/.test(t)))
  }

  // ── 배선 ──
  {
    const lib = src('lib/congestionNotice.js')
    const srv = src('lib/congestionNotice.server.js')
    const api = src('pages/api/congestion.js')
    const comp = src('components/CongestionBanner.js')
    const home = src('pages/teacher/index.js')
    const subs = src('pages/teacher/submissions.js')
    const stu = src('pages/student/index.js')
    rec('순수 파일은 import가 없다', !/^\s*import\s/m.test(lib))
    rec('서버 파일은 경보와 같은 가르기 함수·시험 반 제외를 쓴다', srv.includes('splitGradeFailures(') && srv.includes('isTestClass(') && srv.includes("kinds[i] !== 'auto'"))
    rec('서버 파일·경로는 읽기만 한다(쓰기 호출 없음)', ![srv, api].some(s => /\.(insert|update|upsert|delete|rpc)\(/.test(s)))
    rec('서버 파일은 1분 보관 뒤에만 DB를 읽고, 오류면 ok로 답한다', srv.includes('nowMs - cache.at < CONGESTION_CACHE_MS') && /catch[\s\S]*value: OK/.test(srv))
    rec('경로는 GET만, 입력을 읽지 않는다', api.includes("req.method !== 'GET'") && !api.includes('req.body') && !api.includes('req.query'))
    rec('경로가 돌려주는 값은 상태·시작·풀린 시각뿐', /state: s\.state,\s*since:[^\n]*\n\s*clearedAt:[^\n]*\n\s*}/.test(srv) && !/count|class_id:|user_id:/.test(srv.split('const value = {')[1].split('}')[0]))
    rec('띠는 서버 프롬프트·채점 코드를 부르지 않는다', ![comp, lib].some(s => s.includes('prompts.server') || s.includes('aiClient') || s.includes('supabase')))
    rec('띠는 탭이 보일 때만 다시 묻는다', comp.includes("document.visibilityState === 'hidden'") && comp.includes('CONGESTION_POLL_MS') && comp.includes("fetch('/api/congestion'"))
    rec('교사 홈·학생 글 보기 두 곳에 띠가 있다(엿보기 조건 밖)', [home, subs].every(s => s.includes("import CongestionBanner from '../../components/CongestionBanner'") && /<Header user=\{user\} onLogout=\{logout\} \/>\r?\n\s*<CongestionBanner \/>/.test(s)))
    rec('학생 화면 노란 카드가 새 문구를 쓴다', stu.includes('{STUDENT_PENDING_CARD_MESSAGE}') && stu.includes('{STUDENT_PENDING_CARD_NOTE}') && !stu.includes('{STUDENT_PENDING_MESSAGE}'))
    rec('학생 화면에는 띠를 넣지 않았다', !stu.includes('CongestionBanner'))
    rec('경보 코드는 이 띠를 모른다', !src('lib/opsAlert.server.js').includes('congestion') && !src('lib/opsReport.js').includes('congestionNotice'))
  }

  let fail = 0
  for (const r of results) {
    if (!r.pass) fail++
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass || !r.detail ? '' : '  ← ' + r.detail}`)
  }
  console.log(`\n${results.length - fail}/${results.length} PASS`)
  if (fail > 0) process.exitCode = 1
})().catch(e => {
  console.error('게이트 실행 실패:', e)
  process.exitCode = 1
})
