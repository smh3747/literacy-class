// ============================================
// AI 서버 프록시 — 프롬프트를 서버에서만 구성/실행
// ============================================
// 브라우저는 "어떤 작업인지(type) + 필요한 데이터 + 로그인 토큰"만 보냄.
// 프롬프트 본문은 lib/prompts.server.js 에만 있어 F12로 노출되지 않음.
//
// 키 서버격리 모델(step153~): 클라이언트는 API 키를 보내지 않는다.
//   accessToken으로 호출자를 인증 → 학급 판별 → service_role로 class_secrets에서
//   학급 키를 조회해 호출에만 사용한다 (키는 클라이언트로 절대 내려가지 않음).
//   class_secrets에 없으면 classes.api_key 폴백 (step154에서 제거 예정).
// ============================================
import { createClient } from '@supabase/supabase-js'
import { callGeminiStructured, callGemini, callGeminiGrounded, SCHEMAS, MODEL_CHAINS } from '../../lib/gemini'
// step671: "글 먼저 제출 → 나중에 자동 채점" 학급 스위치·보류 판정(순수 함수)
import { isDeferClass, shouldForceDefer, deferReasonOf } from '../../lib/gradeDefer'
import { gradingPrompt, rewriteGradingPrompt, regradePrompt, rubricHintPrompt,
  topicBatchPrompt, topicSinglePrompt, rubricGenPrompt, topicDescPrompt,
  exampleEssayPrompt, tutorChatPrompt, schoolRecordPrompt, commentSuggestPrompt,
  grammarOnlyPrompt, grammarStrictPrompt, feedbackSummaryPrompt } from '../../lib/prompts.server'
import { mergeCorrectionsDetailed, findRuleBasedErrors } from '../../lib/koreanRules'
import { briefingPrompt, briefingSchema } from '../../lib/briefingPrompt.server'
import { supplyTopicPrompt, supplyTopicSchema, supplyTopicBatchPrompt, supplyTopicBatchSchema, supplyNewsScoutPrompt } from '../../lib/supplyTopicPrompt.server'
// step600: 첫 채점 이중 호출(전용 맞춤법 검사 선행·주입) 공용 모듈
import { ensureStrictColumn, countRecentGradings, runStrictCheck, unionCorrections,   // step645: getClassTeacherId → getClassRow(이 파일) 재사용
  INLINE_GUARD_MAX, INLINE_TIMEOUT_MS } from '../../lib/strictCheck.server'
// step627: 피크 판정 창(요청 시각 기준, 학급별 60초) — 피크면 전용 검사 인라인 생략(pending) + 예시 생성 보류 플래그
import { recordAndCount, isPeak } from '../../lib/peakWindow'
// step663: 구글 혼잡(503/429) 시 대체 경로 전환 단축 — 채점 2타입(grading·rewriteGrading)에만 예산 30초·메인 15초
import { GRADING_CONGESTION_OPTS } from '../../lib/congestionPolicy'
// step608: 수정본 변경 사실 계산(표기 정규화·notationOnly) — 순수 함수 모듈
import { computeChangeFacts } from '../../lib/changeFacts'
// step623: 소수→다수 문체 통일 교정 표식(styleUnify) — C-1 '문체개입' 스캔 제외용, 순수 함수 모듈
import { tagStyleUnify } from '../../lib/styleUnify'

export const config = {
  maxDuration: 300, // 채점은 시간이 걸릴 수 있음 (Fluid Compute로 최대 300초)
}

// 서버 측 에러 기록(step155): service_role로 error_logs에 직접 INSERT. 절대 throw하지 않음.
// step586: upstream — 상류(Gemini) 실패의 status·메시지 앞부분·타임아웃 여부를 context에 동봉.
//   학생 글 본문·API 키 값은 절대 넣지 않는다(오류 메시지 발췌만, key= 파라미터 마스킹).
async function logServerError({ accessToken, type, message, upstream, subject = null }) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) return
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    let role = 'unknown', userId = null, classId = null
    if (accessToken) {
      try {
        const anon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
          auth: { autoRefreshToken: false, persistSession: false }
        })
        const { data: u } = await anon.auth.getUser(accessToken)
        if (u?.user?.id) {
          userId = u.user.id
          const { data: p } = await admin.from('profiles').select('role, class_id').eq('id', userId).maybeSingle()
          role = p?.role || 'unknown'
          classId = p?.class_id || null
        }
      } catch (_) {}
    }
    // step696: 서버 내부 채점(표식)이면 토큰이 없다. 넘겨받은 학생·학급으로 적는다.
    if (subject) { role = 'student'; userId = subject.userId || null; classId = subject.classId || null }
    await admin.from('error_logs').insert({
      role, user_id: userId, class_id: classId,
      page: 'api/ai', error_type: 'api_error',
      message: (message == null ? '' : String(message)).slice(0, 500),
      context: (type || upstream)
        ? { ...(type ? { aiType: type } : {}), ...(upstream ? { upstream } : {}) }
        : null,
    })
  } catch (_) { /* 로깅 실패는 무시 */ }
}

// 🔍 원문에서 original 주변을 발췌 — 차단 맥락("어느 글에서")용. 못 찾으면 앞 200자.
function buildEssayExcerpt(essayText, original) {
  if (!essayText) return null
  const e = String(essayText)
  const o = original == null ? '' : String(original)
  const idx = o ? e.indexOf(o) : -1
  const seg = idx === -1
    ? e.slice(0, 200)
    : e.slice(Math.max(0, idx - 100), Math.min(e.length, idx + o.length + 100))
  return seg.slice(0, 500)
}

// 🔍 C-2: 병합에서 폐기된 오교정 시도를 correction_alerts에 기록. 절대 throw하지 않음.
// suspect_type에 '(차단됨)'을 붙여 관리자 탭에서 "저장된 오교정"과 구분.
// 🆕 채점 시점 맥락 저장: blocked_user_id(요청자)·blocked_essay_excerpt(원문 발췌).
async function logDroppedCorrections(dropped, { userId, essayText } = {}) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) return
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    const rows = dropped.slice(0, 20).map(d => ({
      submission_id: null,
      original: (d.original == null ? '' : String(d.original)).slice(0, 200),
      correction: (d.correction == null ? '' : String(d.correction)).slice(0, 200),
      reason: (d.reason == null ? null : String(d.reason).slice(0, 300)),
      suspect_type: `${d.drop_reason || '미분류'}(차단됨)`,
      submission_created_at: new Date().toISOString(),
      blocked_user_id: userId || null,
      blocked_essay_excerpt: buildEssayExcerpt(essayText, d.original)
    }))
    await admin.from('correction_alerts').insert(rows)
  } catch (e) { console.warn('폐기 교정 기록 실패(무시):', e?.message) }
}

// 🆕 step443: 수정본 채점용 직전 제출 조회 — 서버가 DB에서 직접(클라 재료 수신 금지).
//   해당 학생(user_id=요청자 본인)·해당 topic의 최신 채점완료 1건 원시 행을 그대로 반환.
//   가공·상한·방어는 rewriteGradingPrompt(3인자, spell step442) 쪽에서 처리하므로 여기선 조회만.
//   없거나 실패하면 null(3인자 전부 미전달 → 기존 프롬프트와 완전 동일 — 채점은 항상 성공).
async function fetchPrevGrading({ userId, topicId, before = null }) {
  try {
    if (!userId || !topicId) return null
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) return null
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    // step696: 서버 내부 채점(표식)은 대기 글을 나중에 채점하므로, 그 글보다 먼저 낸 글에서만 찾는다(그사이 나중 글이 먼저 채점됐을 수 있다).
    //   학생이 직접 제출할 때는 before가 없어 아래 종전 조회 그대로다.
    if (before) {
      const { data: prevBefore } = await admin.from('submissions')
        .select('id, total_score, max_score, scores, corrections, feedback_overall, feedback_improve, improve_examples, essay_text, created_at')
        .eq('user_id', userId).eq('topic_id', topicId)
        .is('deleted_at', null).not('total_score', 'is', null)
        .lt('created_at', before)
        .order('created_at', { ascending: false })
        .limit(1).maybeSingle()
      return prevBefore || null
    }
    const { data: prev } = await admin.from('submissions')
      .select('id, total_score, max_score, scores, corrections, feedback_overall, feedback_improve, improve_examples, essay_text, created_at')  // step458: id — 역전 기록 글 보기용 / step593: 첫 글 조언 2컬럼(계약 배관) / step595: essay_text — 직전 본문·변경 사실 계산용
      .eq('user_id', userId).eq('topic_id', topicId)
      .is('deleted_at', null).not('total_score', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1).maybeSingle()
    return prev || null
  } catch (e) {
    console.warn('직전 제출 조회 실패(무시):', e?.message)
    return null
  }
}

// 🆕 step595: 수정본 vs 직전 글 변경 사실 계산(서버 측 사실 — 모델이 "분량이 줄었다"를 지어내지 못하게).
//   step608: 표기(띄어쓰기·문장부호) 정규화 + notationOnly 플래그와 함께 lib/changeFacts.js로 추출(게이트 검증용).
//   프롬프트가 인자로 받아 쓰는 것은 spell 세션 몫(lib/prompts.server.js). 여기선 계산·전달만.

// 🆕 step442: 역전 감시(기록만 — 점수 보정 절대 금지). 지적을 고쳤는데(교정 수 감소) 총점이 떨어진 케이스.
//   step588: 총점 하락이면 모두 기록(AND 조건 해제 — 준수율 분모를 '모든 하락'으로).
//   step590: 관리자가 읽는 문구로 한글화(개발자 마커 제거) + 표시 정책.
//     - 사유 없음 → suspect_type '점수역전(사유 없음)' (필터 칩 '사유 없음만'이 이 접미로 식별), 미해결 유지
//     - 사유 있음 + 하락 5점 이하 → 정상 작동 사례로 보고 resolved=true로 저장(행은 보존, 탭·건수에는 안 뜸)
//     - 사유 있음 + 하락 6점 이상 → 미해결 유지
//   step591: 준수율 원인 분리 — 모델이 쓴 total(aiTotal)과 서버가 scores로 더한 합(newTotal)이 어긋나면
//     모델은 "하락 아님"으로 보고 사유를 비울 수 있다. 두 값(직전 쪽도)을 reason 끝 '합계 확인:' 절에 남긴다.
//     correction_alerts에 JSON 컬럼이 없고 새 컬럼은 수동 SQL 미적용 시 insert 전체가 실패하므로 텍스트 절로.
//     관리자 카드는 이 절을 분리해 불일치일 때만 작게 보여준다(pages/admin/index.js splitSumCheck).
async function logScoreReversal({ userId, prev, newTotal, newCorrCount, dropReason = '', aiTotal = null }) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) return
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    const prevCorrCount = Array.isArray(prev.corrections) ? prev.corrections.length : 0
    const hasReason = !!dropReason
    const drop = (Number(prev.total_score) || 0) - (Number(newTotal) || 0)
    const autoResolve = hasReason && drop <= 5
    const prevSum = Array.isArray(prev.scores)
      ? prev.scores.reduce((s, x) => s + (Number(x) || 0), 0) : null
    const sumCheck = ` · 합계 확인: 이번 AI ${aiTotal ?? '없음'} / 실제 ${newTotal}, 직전 AI ${prev.total_score} / 실제 ${prevSum ?? '없음'}`
    await admin.from('correction_alerts').insert({
      // step458: 직전 제출 id 기록 — '글 보기' 버튼 표시용. 새 수정본은 이 시점에 아직 저장 전(클라 insert)이라
      //   비교 기준이 된 직전 글을 연결한다.
      submission_id: prev.id || null,
      original: `직전 ${prev.total_score}점 → 이번 ${newTotal}점`,
      correction: `교정 ${prevCorrCount}건 → ${newCorrCount}건`,
      reason: (hasReason
        ? `점수가 내려간 이유: "${String(dropReason).slice(0, 120)}"`
        : '수정본 점수가 내려갔는데 AI가 이유를 적지 않았어요') + sumCheck,
      suspect_type: hasReason ? '점수역전' : '점수역전(사유 없음)',
      resolved: autoResolve,
      submission_created_at: new Date().toISOString(),
      blocked_user_id: userId || null,
    })
  } catch (e) { console.warn('점수역전 기록 실패(무시):', e?.message) }
}

// 🔔 step519: API 키 무효 → 담임 종 알림 (비차단, 1일 1회 도배 방지).
//   type 'api_key_invalid'는 notifications_type_check 제약에 추가돼야 생성됨(미적용 시 이 알림만 조용히 미생성).
async function notifyApiKeyInvalid(classId) {
  try {
    if (!classId) return
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) return
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
    const { data: cls } = await admin.from('classes').select('teacher_id').eq('id', classId).maybeSingle()
    const teacherId = cls?.teacher_id
    if (!teacherId) return
    // 도배 방지: 최근 24시간 내 동일 type 알림이 있으면 skip
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const { count } = await admin.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', teacherId).eq('type', 'api_key_invalid').gte('created_at', since)
    if ((count || 0) > 0) return
    await admin.from('notifications').insert({
      recipient_id: teacherId,
      type: 'api_key_invalid',
      title: '🔑 API 키 오류로 채점이 실패하고 있어요',
      body: 'API 키 관리에서 키를 다시 등록해주세요',
      link: '/teacher',
    })
  } catch (e) { console.warn('API 키 무효 알림 실패(무시):', e?.message) }
}

// 호출자 학급의 Gemini 키를 서버에서 조회 (class_secrets 우선 → classes.api_key 폴백)
// step529: allowMissingKey — 관리자 운영 작업이 SYSTEM 키를 쓸 수 있을 때만 true.
//   true면 학급·키가 없어도 400 대신 { apiKey: null, ... }을 반환해 호출자가 SYSTEM 키로 대체하게 한다.
//   기본 false — 교사·학생 경로는 기존 동작과 완전 동일.
// step645: 학급 행(teacher_id·grade) 서버 조회 — 함수 인스턴스 메모 10분(피크 때 채점마다 재조회 방지).
//   grading의 전용 검사 가드(teacher_id, 종전 getClassTeacherId와 같은 쿼리)와 세 프롬프트의 학년 인자(spell step641)가 공용.
//   학년은 클라이언트 payload를 쓰지 않는다(조작 경로 차단, spell 권고). 1~6 정수 아니면 null(=기본 5학년, 프롬프트 바이트 동일).
const CLASS_ROW_TTL_MS = 10 * 60 * 1000
const classRowCache = new Map()   // classId → { row: { teacher_id, grade }, at }
async function getClassRow(classId) {
  if (!classId) return null
  const hit = classRowCache.get(classId)
  if (hit && Date.now() - hit.at < CLASS_ROW_TTL_MS) return hit.row
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return null
  try {
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data } = await admin.from('classes').select('teacher_id, grade').eq('id', classId).maybeSingle()
    const row = data || null
    if (row) classRowCache.set(classId, { row, at: Date.now() })
    return row
  } catch (e) {
    console.warn('학급 행 조회 실패(학년 기본값으로 계속):', e?.message)
    return null
  }
}
const classGradeOf = (row) => { const n = Number(row?.grade); return Number.isInteger(n) && n >= 1 && n <= 6 ? n : null }

async function resolveApiKey({ accessToken, classId: classIdParam, allowMissingKey = false }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) {
    return { error: { status: 500, message: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' } }
  }

  // 토큰 검증 (anon 클라이언트)
  const supabaseAnon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
  const { data: userData, error: userErr } = await supabaseAnon.auth.getUser(accessToken)
  if (userErr || !userData?.user) {
    return { error: { status: 401, message: '인증 정보가 유효하지 않아요. 다시 로그인해주세요.' } }
  }

  // 호출자 프로필 → 학급 판별
  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
  const { data: profile } = await supabaseAdmin.from('profiles')
    .select('role, class_id').eq('id', userData.user.id).maybeSingle()
  if (!profile) {
    return { error: { status: 403, message: '사용자 정보를 찾을 수 없어요.' } }
  }

  // admin은 classId 파라미터 허용, 그 외엔 본인 학급
  const classId = (profile.role === 'admin' && classIdParam) ? classIdParam : profile.class_id
  if (!classId) {
    // step529: SYSTEM 키 후보가 있으면 학급 없는 관리자도 통과(키 조회만 건너뜀)
    if (allowMissingKey) return { apiKey: null, userId: userData.user.id, classId: null, role: profile.role }
    return { error: { status: 400, message: '학급 정보가 없어요.' } }
  }

  // class_secrets 우선 → classes.api_key 폴백
  const { data: secret } = await supabaseAdmin.from('class_secrets')
    .select('api_key').eq('class_id', classId).maybeSingle()
  let apiKey = secret?.api_key || null
  if (!apiKey) {
    const { data: cls } = await supabaseAdmin.from('classes')
      .select('api_key').eq('id', classId).maybeSingle()
    apiKey = cls?.api_key || null
  }
  if (!apiKey && !allowMissingKey) {
    return { error: { status: 400, message: '선생님이 API 키를 등록해야 AI 기능을 쓸 수 있어요.' } }
  }
  // step519: classId — 키 무효 시 담임 알림 대상 특정용 / step529: role — admin 운영 type 검증·SYSTEM 키 게이트용
  return { apiKey, userId: userData.user.id, classId, role: profile.role }
}

// step696: 서버 내부 채점(표식)용 — 토큰 없이 넘겨받은 학급의 열쇠를 찾는다(class_secrets 우선 → classes.api_key, resolveApiKey와 같은 순서).
//   돌려주는 모양은 resolveApiKey와 같다. 부르는 쪽(pages/api/grade-pending.js)이 담임·관리자 권한을 먼저 확인한다.
async function resolveSubjectKey({ userId, classId }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) {
    return { error: { status: 500, message: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' } }
  }
  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
  const { data: secret } = await supabaseAdmin.from('class_secrets')
    .select('api_key').eq('class_id', classId).maybeSingle()
  let apiKey = secret?.api_key || null
  if (!apiKey) {
    const { data: cls } = await supabaseAdmin.from('classes')
      .select('api_key').eq('id', classId).maybeSingle()
    apiKey = cls?.api_key || null
  }
  if (!apiKey) {
    return { error: { status: 400, message: '선생님이 API 키를 등록해야 AI 기능을 쓸 수 있어요.' } }
  }
  return { apiKey, userId, classId, role: 'student' }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { type, accessToken, classId, payload } = req.body || {}

  if (!type) return res.status(400).json({ error: '작업 종류가 필요해요' })
  // step696: 서버 내부 채점 표식 — "어느 학생의 글인지·어느 반 열쇠인지"를 서버 코드가 직접 넘긴다(pages/api/grade-pending.js).
  //   요청 객체의 속성에서만 읽는다. 요청 본문(req.body)에는 같은 이름이 있어도 보지 않으므로 브라우저 요청으로는 켤 수 없다.
  //   internalBackfill과 함께, 채점 2종에만, 학생 id와 학급 id가 둘 다 있을 때만 켜진다. 꺼져 있으면 아래는 전부 종전 그대로 지나간다.
  //   step707: 제출 서버 경로(pages/api/submit-essay.js)는 internalBackfill 대신 internalSubmit 표식으로 같은 길을 연다.
  //     internalSubmit은 학생이 지금 낸 글을 같은 요청에서 채점하는 것이라, 아래의 시험 반 강제 실패(#보류시험)와 보류 사유 계산이 그대로 켜진다.
  const internalSubject = ((req.internalBackfill === true || req.internalSubmit === true) && req.internalSubject && typeof req.internalSubject === 'object'
    && (type === 'grading' || type === 'rewriteGrading') && req.internalSubject.userId && req.internalSubject.classId)
    ? { userId: String(req.internalSubject.userId), classId: String(req.internalSubject.classId), before: req.internalSubject.before || null }
    : null
  // 구버전 클라이언트(키만 보내고 토큰 없음)는 거부 — 배포 전 열려 있던 탭 대비
  if (!accessToken && !internalSubject) {
    return res.status(401).json({ error: '앱이 업데이트되었어요. 페이지를 새로고침 해주세요.' })
  }

  // 🆕 step529: 관리자 운영 작업(공급 주제·의견 요약)은 서버 SYSTEM 키 우선 — 교사 학급 키 체계와 비용 경계 분리.
  //   SYSTEM_GEMINI_API_KEY 미설정이면 기존 학급 키 폴백(기능 불사). 챌린지 검토(lib/showcaseReview.server.js)와 동일 키.
  //   ⚠️ 교사·학생 경로(채점·맞춤법·챗봇·주제생성·생기부 등)는 계속 학급 키 — 절대 SYSTEM 키로 돌리지 말 것(비용 경계).
  const ADMIN_OPS_TYPES = ['supplyTopic', 'supplyTopicBatch', 'feedbackSummary']
  const systemKey = process.env.SYSTEM_GEMINI_API_KEY || null
  const isAdminOps = ADMIN_OPS_TYPES.includes(type)

  // 키 서버 조회 (class_secrets → classes 폴백)
  const keyResult = internalSubject
    ? await resolveSubjectKey(internalSubject)   // step696: 토큰 대신 넘겨받은 학급의 열쇠
    : await resolveApiKey({ accessToken, classId, allowMissingKey: isAdminOps && !!systemKey })
  if (keyResult.error) {
    return res.status(keyResult.error.status).json({ error: keyResult.error.message })
  }
  let apiKey = keyResult.apiKey
  // SYSTEM 키는 서버가 role을 검증한 admin에게만 — 교사가 admin 운영 type을 호출해도 SYSTEM 키가 새지 않게
  const usingSystemKey = isAdminOps && keyResult.role === 'admin' && !!systemKey
  if (usingSystemKey) apiKey = systemKey
  if (!apiKey) {
    return res.status(400).json({ error: '선생님이 API 키를 등록해야 AI 기능을 쓸 수 있어요.' })
  }
  const userId = keyResult.userId || null   // 🆕 요청자 id — C-2 차단 기록 맥락용
  // step668: 구간 계측(채점 2타입 응답 __timing, 실패 로그 context.upstream.timing). 흐름에는 영향 없음.
  const tServer0 = Date.now()
  let strictMs = 0        // 맞춤법 전용 검사 구간(가드 조회 + 호출)
  let strictQueueMs = 0   // 그 호출이 쓰로틀에서 기다린 시간
  // step671: 채점 보류 시범 학급(lib/gradeDefer.js) — 채점 2타입에만 적용. 꺼진 학급은 아래 분기를 전혀 타지 않는다.
  //   internalBackfill: 나중 채점 API(pages/api/grade-backfill.js)가 이 핸들러를 서버 안에서 직접 부를 때만 true(브라우저 요청으로는 켤 수 없다).
  const isGradingType = type === 'grading' || type === 'rewriteGrading'
  const internalBackfill = req.internalBackfill === true
  const deferClass = isGradingType && isDeferClass(keyResult.classId, process.env.GRADE_DEFER_OFF)   // step675: 전 학급 기본 켜짐, 환경변수로 끔

  try {
    // step671: 실검증용 강제 실패 — 시범 학급에서 글에 표식(#보류시험)이 있으면 구글을 부르지 않고 503을 흉내 낸다. 나중 채점에는 미적용.
    if (deferClass && !internalBackfill && shouldForceDefer({ classId: keyResult.classId, essay: payload?.essay ?? payload?.rewriteEssay })) {
      const forced = new Error('AI가 응답하지 않습니다. 잠시 후 다시 시도해주세요.')
      forced.upstreamStatus = 503
      forced.upstreamMessage = '[forced-defer test] 503 흉내(실제 구글 호출 없음)'
      throw forced
    }
    let prompt, schema, opts
    let mergeEssay = null   // 🆕 맞춤법 규칙 병합용 원문(corrections 생성 type만 대입 → 응답 직전 서버 병합)
    let prevGrading = null  // 🆕 step443: rewriteGrading 직전 제출 원시 행 — 3인자 전달·역전 감시에 사용
    let supplyNewsMaterials = null   // 🆕 step525: supplyTopicBatch 1차 뉴스 스카우트 결과(성공 시 텍스트) — 응답 grounded 플래그용
    let strictCorrections = null     // 🆕 step600: 첫 채점 인라인 전용 검사 결과(병합 완료) — 채점 corrections와 합칠 때 우선
    let strictStatus = null          // 🆕 step600: 'done'|'pending'|'skipped' — 응답 __strictStatus로 클라이언트가 저장(컬럼 없으면 null 유지)
    let peak = false                 // 🆕 step627: 이 학급이 피크(최근 60초 채점 요청 3건째~)인지 — 응답 __exampleDeferred로 클라이언트가 예시 생성 보류

    // 챗봇은 텍스트 응답 (structured 아님) — 별도 처리
    if (type === 'tutorChat') {
      const p = tutorChatPrompt(payload || {})
      // step447: maxTokens 500→1000 — 한국어 응답이 문장 중간에 잘리던 실사례("...떠올려 보는"에서 끝)
      let answer = await callGemini(apiKey, p, { chainName: 'simple', temperature: 0.7, maxTokens: 1000 })
      // step447: 미완성 꼬리 제거(휴리스틱) — callGemini가 텍스트만 반환해 finishReason 판별은 불가.
      //   문장부호로 안 끝나면 마지막 완결 문장까지만 반환. 문장부호가 아예 없으면 원문 유지(통삭제 방지).
      if (typeof answer === 'string') {
        const t = answer.trim()
        if (t && !/[.!?…]["')\]]?\s*$/.test(t)) {
          const cut = Math.max(t.lastIndexOf('.'), t.lastIndexOf('!'), t.lastIndexOf('?'), t.lastIndexOf('…'))
          if (cut > 0) answer = t.slice(0, cut + 1)
        }
      }
      return res.status(200).json({ answer })
    }

    if (type === 'grading') {
      const { topic, essay, rubrics } = payload || {}
      if (!topic || !essay || !Array.isArray(rubrics)) {
        return res.status(400).json({ error: '채점에 필요한 정보가 부족해요' })
      }
      // step468: 배점 합계 감지(기록만 — 수업 중 학생 흐름 차단 금지)
      {
        const rubricSum = rubrics.reduce((s, r) => s + (Number(r?.score) || 0), 0)
        if (rubricSum !== 100) console.warn(`[rubric-sum] 합계 ${rubricSum} — topic 확인 필요`, { userId })
      }
      // 🆕 step555: 자동 맞춤법 검사(규칙 기반)를 채점 전에 돌려 입력으로 주입 — 검사·채점 자기모순 차단.
      //   실패하면 null(기존 프롬프트와 완전 동일 — 채점은 항상 계속).
      let ruleErrors = null
      try { ruleErrors = findRuleBasedErrors(essay) } catch { /* 채점 계속 */ }
      // 🆕 step600: 이중 호출 — 전용 맞춤법 검사(grammarStrict 조건, 같은 학급 키·3.1 풀)를 먼저 돌려 그 결과를
      //   ruleErrors 자리에 주입(buildRuleErrorBlock 재사용)하고, 채점 뒤 corrections에 합친다(아래 병합 블록).
      //   - 교사 60초 가드: 이 교사 학급들의 최근 60초 저장 건수 N > INLINE_GUARD_MAX(3, step627 전엔 5)면 건너뛰고 pending(폴링·스윕이 보완).
      //   - 429·타임아웃(8초) → pending, 일반 실패 → skipped + error_logs. 어떤 경우에도 채점은 현행대로 계속.
      //   - step600 SQL(strict_status 컬럼) 미적용이면 전체 비활성(플래그도 없음) — 배포 순서 안전.
      //   - step627: 요청 시각 기준 피크 창(lib/peakWindow.js, 학급별 60초 3건째~)이 주력 판정. 피크면 전용 검사를 바로 pending으로
      //     넘기고(보완 큐가 처리) 예시 생성도 보류 플래그. 저장 기준 N(≤ INLINE_GUARD_MAX=3)은 보조.
      const peakCount = recordAndCount(keyResult.classId)
      peak = isPeak(peakCount)
      const clsRow = await getClassRow(keyResult.classId)   // step645: teacher_id(전용 검사 가드)·grade(프롬프트 학년) 1회 조회
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        const admin = (supabaseUrl && serviceKey)
          ? createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
          : null
        if (admin && await ensureStrictColumn(admin)) {
          const t0 = Date.now()
          const teacherId = clsRow?.teacher_id || null   // step645: 위 getClassRow 재사용(종전 getClassTeacherId와 같은 classes 조회)
          const recent = await countRecentGradings(admin, teacherId)
          if (!peak && recent <= INLINE_GUARD_MAX) {
            const r = await runStrictCheck({ apiKey, essay, timeoutMs: INLINE_TIMEOUT_MS })
            strictQueueMs = Number(r?.queueMs) || 0   // step668
            if (r.ok) {
              strictCorrections = r.corrections
              ruleErrors = r.corrections   // 규칙 항목까지 병합된 목록 → 프롬프트 '자동 맞춤법 검사 요약'에 주입
              strictStatus = 'done'
            } else {
              strictStatus = r.kind
              if (r.kind === 'skipped') logServerError({ accessToken, type: 'strict_inline', message: r.message, subject: internalSubject })  // await 안 함
            }
          } else {
            strictStatus = 'pending'
          }
          strictMs = Date.now() - t0   // step668: 구간 계측(아래 콘솔 줄의 ms와 같은 값)
          // Vercel 로그 1줄(본문 금지): 가드 N·피크 창 건수·상태·소요·건수
          console.log(`[strict-inline] N=${recent} peak=${peakCount} status=${strictStatus} ms=${Date.now() - t0} n=${strictCorrections ? strictCorrections.length : '-'}`)
        }
      } catch (e) {
        // 컬럼 확인·가드 집계 단계에서 던져지면 strictStatus는 null 그대로 → 플래그 없음(종전과 동일 저장)
        console.warn('strict 인라인 실패(채점 계속):', e?.message)
      }
      prompt = gradingPrompt({ topic, essay, rubrics, ruleErrors, grade: classGradeOf(clsRow) })   // step645: 학급 학년(서버 조회) 전달
      schema = SCHEMAS.essayFeedback
      opts = { maxTokens: 12000, taskType: 'grading', temperature: 0, congestion: GRADING_CONGESTION_OPTS }   // step663: 혼잡 전환 단축(예산 30초·메인 15초) — 채점 2타입만
      mergeEssay = essay

    } else if (type === 'rewriteGrading') {
      const { topic, rewriteEssay, rubrics, topicId } = payload || {}
      if (!topic || !rewriteEssay || !Array.isArray(rubrics)) {
        return res.status(400).json({ error: '채점에 필요한 정보가 부족해요' })
      }
      // step468: 배점 합계 감지(기록만)
      {
        const rubricSum = rubrics.reduce((s, r) => s + (Number(r?.score) || 0), 0)
        if (rubricSum !== 100) console.warn(`[rubric-sum] 합계 ${rubricSum} — topic 확인 필요`, { userId })
      }
      // 🆕 step627: 수정본도 피크 창에 기록(같은 학급 채점 요청). 피크면 예시 생성 보류 플래그만(전용 검사는 원래 없음).
      peak = isPeak(recordAndCount(keyResult.classId))
      const rwClsRow = await getClassRow(keyResult.classId)   // step645: 프롬프트 학년(서버 조회, 메모)
      // 🆕 step443: 직전 채점 맥락 이월(3인자) — 반드시 서버가 DB에서 직접 조회.
      //   payload의 prev류 값은 절대 쓰지 않음(학생 브라우저의 채점 재료 조작 경로 차단).
      //   직전 제출 없음/조회 실패 → 3인자 전부 null → 기존 프롬프트와 완전 동일(하위호환).
      prevGrading = await fetchPrevGrading({ userId, topicId, before: internalSubject ? internalSubject.before : null })
      // 🆕 step555: 자동 맞춤법 검사(규칙 기반)를 채점 전에 돌려 입력으로 주입 — 검사·채점 자기모순 차단.
      let ruleErrors = null
      try { ruleErrors = findRuleBasedErrors(rewriteEssay) } catch { /* 채점 계속 */ }
      // 🆕 step595: 직전 글 본문(2000자 상한) + 직전 항목별 점수(JSONB 배열) + 서버 계산 변경 사실.
      //   직전 행 없음·essay_text null이면 셋 다 null(프롬프트 폴백 경로). 변경 사실 계산은 절단 전 원문 전체로.
      //   프롬프트 시그니처가 아직 이 3인자를 안 받으면 구조분해에서 무시된다(하위호환) — 활성화는 spell 세션 몫.
      const prevEssayRaw = (typeof prevGrading?.essay_text === 'string' && prevGrading.essay_text.trim())
        ? prevGrading.essay_text : null
      const prevEssay = prevEssayRaw
        ? (prevEssayRaw.length > 2000 ? prevEssayRaw.slice(0, 2000) + '…(이하 생략)' : prevEssayRaw)
        : null
      const prevScores = Array.isArray(prevGrading?.scores) ? prevGrading.scores : null
      const changeFacts = prevEssayRaw ? computeChangeFacts(prevEssayRaw, rewriteEssay) : null
      // 배관 확인용(Vercel 로그) — 글자 수·개수만. 본문·문장 내용은 절대 출력하지 않는다. step608: 표기만 변경 여부 추가.
      console.log(`[rewrite-facts] prevEssay ${prevEssayRaw ? prevEssayRaw.length + '자' : '없음'}, prevScores ${prevScores ? prevScores.length + '항목' : '없음'}, facts ${changeFacts ? `prev ${changeFacts.prevChars}/cur ${changeFacts.curChars}/Δ${changeFacts.deltaPct}%/added ${changeFacts.addedCount}/removed ${changeFacts.removedCount}/notationOnly ${changeFacts.notationOnly}` : '없음'}`, { userId })
      prompt = rewriteGradingPrompt({
        topic, rewriteEssay, rubrics,
        prevScore: prevGrading?.total_score ?? null,
        prevCorrections: Array.isArray(prevGrading?.corrections) ? prevGrading.corrections : null,
        prevFeedback: prevGrading?.feedback_overall || null,
        // step593: 첫 글 조언(조언 이행 계약, spell step591 신규 2인자). 직전 없음·null이면 null → 프롬프트가 총평 폴백.
        prevImprove: prevGrading?.feedback_improve || null,
        prevImproveExamples: Array.isArray(prevGrading?.improve_examples) ? prevGrading.improve_examples : null,
        // step595: 직전 본문·직전 항목 점수·변경 사실(spell이 인자 받도록 별도 작업)
        prevEssay, prevScores, changeFacts,
        ruleErrors,
        grade: classGradeOf(rwClsRow),   // step645: 학급 학년(서버 조회) 전달
      })
      schema = SCHEMAS.rewriteFeedback  // step588: essayFeedback + score_drop_reason(하락 사유 그릇)
      opts = { maxTokens: 12000, taskType: 'grading', temperature: 0, congestion: GRADING_CONGESTION_OPTS }   // step663: 혼잡 전환 단축 — 채점 2타입만
      mergeEssay = rewriteEssay

    } else if (type === 'regrade') {
      const { topic, essay, rubrics } = payload || {}
      if (!topic || !essay || !Array.isArray(rubrics)) {
        return res.status(400).json({ error: '재평가에 필요한 정보가 부족해요' })
      }
      // step468: 배점 합계 감지(기록만)
      {
        const rubricSum = rubrics.reduce((s, r) => s + (Number(r?.score) || 0), 0)
        if (rubricSum !== 100) console.warn(`[rubric-sum] 합계 ${rubricSum} — topic 확인 필요`, { userId })
      }
      prompt = regradePrompt({ topic, essay, rubrics })
      schema = SCHEMAS.essayFeedback
      opts = { maxTokens: 12000, taskType: 'grading', temperature: 0 }
      mergeEssay = essay

    } else if (type === 'rubricHint') {
      const { topic, rubrics } = payload || {}
      if (!topic || !Array.isArray(rubrics)) {
        return res.status(400).json({ error: '평가기준 정보가 부족해요' })
      }
      prompt = rubricHintPrompt({ topic, rubrics })
      schema = SCHEMAS.rubricSet
      opts = { maxTokens: 6000, taskType: 'creative', temperature: 0.3 }

    } else if (type === 'topicBatch') {
      prompt = topicBatchPrompt(payload || {})
      schema = SCHEMAS.topicBatch
      opts = { taskType: 'creative', maxTokens: payload?.maxTokens || 6000 }

    } else if (type === 'topicSingle') {
      prompt = topicSinglePrompt(payload || {})
      schema = SCHEMAS.topicSuggestion
      opts = { taskType: 'creative', maxTokens: payload?.maxTokens || 2000 }

    } else if (type === 'rubricGen') {
      if (!payload?.title) return res.status(400).json({ error: '주제 제목이 필요해요' })
      prompt = rubricGenPrompt(payload)
      schema = SCHEMAS.rubricSet
      opts = { taskType: 'creative', maxTokens: 6000, temperature: 0.5 }

    } else if (type === 'topicDesc') {
      if (!payload?.title) return res.status(400).json({ error: '주제 제목이 필요해요' })
      prompt = topicDescPrompt(payload)
      schema = SCHEMAS.topicSuggestion
      opts = { taskType: 'creative', maxTokens: 2000 }

    } else if (type === 'exampleEssay') {
      const { topicTitle, studentEssay } = payload || {}
      if (!studentEssay) return res.status(400).json({ error: '글 내용이 필요해요' })
      const exClsRow = await getClassRow(keyResult.classId)   // step645: 프롬프트 학년(서버 조회, 메모)
      prompt = exampleEssayPrompt({ topicTitle, studentEssay, grade: classGradeOf(exClsRow) })   // step645: 학급 학년(서버 조회) 전달
      schema = SCHEMAS.exampleEssay
      opts = { maxTokens: 8000, taskType: 'quality' }

    } else if (type === 'schoolRecord') {
      const { summaries } = payload || {}
      if (!Array.isArray(summaries) || summaries.length === 0) {
        return res.status(400).json({ error: '학생의 글 기록이 필요해요' })
      }
      prompt = schoolRecordPrompt(payload)
      schema = SCHEMAS.schoolRecord
      opts = { taskType: 'quality', maxTokens: 6000, temperature: 0.4 }

    } else if (type === 'commentSuggest') {
      const { essay } = payload || {}
      if (!essay) return res.status(400).json({ error: '학생 글이 필요해요' })
      prompt = commentSuggestPrompt(payload)
      schema = SCHEMAS.commentSuggest
      opts = { taskType: 'quality', maxTokens: 2000, temperature: 0.6 }

    } else if (type === 'grammarOnly') {
      const { essay } = payload || {}
      if (!essay) return res.status(400).json({ error: '글 내용이 필요해요' })
      prompt = grammarOnlyPrompt({ essay })
      schema = SCHEMAS.grammarOnly
      opts = { taskType: 'grammar', maxTokens: 2000 }
      mergeEssay = essay

    } else if (type === 'grammarStrict') {
      // 🆕 맞춤법만 다시 검사(recheckGrammarOne 전용) — 정식 채점과 동일한 규칙·모델·temperature로
      //    corrections만 생성해 품질을 정식 검사와 일치시킨다. (batch용 grammarOnly는 그대로 유지)
      const { essay } = payload || {}
      if (!essay) return res.status(400).json({ error: '글 내용이 필요해요' })
      prompt = grammarStrictPrompt({ essay })
      schema = SCHEMAS.grammarOnly            // corrections만 (점수 필드 없음)
      opts = { taskType: 'grading', maxTokens: 4000, temperature: 0 }  // 정식과 동일 모델·결정성
      mergeEssay = essay

    } else if (type === 'feedbackSummary') {
      // step529: admin 운영 작업으로 명시 — 기존엔 서버 검증이 없어 UI 관례로만 admin 전용이었음.
      //   호출처는 pages/admin/index.js 한 곳뿐(교사·학생 호출 없음)이라 기존 사용자 영향 없음.
      if (keyResult.role !== 'admin') {
        return res.status(403).json({ error: '관리자만 쓸 수 있는 기능이에요' })
      }
      const { feedbacks } = payload || {}
      if (!Array.isArray(feedbacks) || feedbacks.length < 2) {
        return res.status(400).json({ error: '요약할 의견이 부족해요' })
      }
      prompt = feedbackSummaryPrompt({ feedbacks })
      schema = SCHEMAS.feedbackSummary
      opts = { taskType: 'quality', maxTokens: 4000 }

    } else if (type === 'briefing') {
      // 🆕 교사 아침 브리핑 — 반 직전 주제 채점 요약 → {weakness, student_line}. 프롬프트·스키마는 별도 파일.
      prompt = briefingPrompt(payload || {})
      schema = briefingSchema
      opts = { taskType: 'quality', maxTokens: 800, temperature: 0.4 }

    } else if (type === 'supplyTopic' || type === 'supplyTopicBatch') {
      // 🆕 step462·464: 공급 주제 생성(키워드 단건 / 원버튼 시사 3후보) — 관리자 전용(발행 도구).
      if (type === 'supplyTopic') {
        const { keyword } = payload || {}
        if (!keyword || !String(keyword).trim()) {
          return res.status(400).json({ error: '키워드를 입력해주세요' })
        }
      }
      // 관리자 검증 — step529: resolveApiKey가 role을 반환하므로 profiles 재조회 없이 확인(두 타입 공용)
      if (keyResult.role !== 'admin') {
        return res.status(403).json({ error: '관리자만 공급 주제를 생성할 수 있어요' })
      }
      if (type === 'supplyTopicBatch') {
        // 🆕 step525: 1차 뉴스 스카우트(검색 그라운딩, 자유 텍스트) → 소재를 2차 프롬프트에 주입.
        //   실패 유형 전부(도구 미지원·한도·타임아웃 30초·기타)에서 조용히 폴백 — newsMaterials 미전달이면
        //   supplyTopicBatchPrompt가 기존 시기 지식 방식과 완전 동일하게 동작(원버튼 불사).
        try {
          supplyNewsMaterials = await callGeminiGrounded(
            apiKey, supplyNewsScoutPrompt(payload?.gradeBand),
            // step526: 소재 선정은 Lite로 충분 — RPD 20짜리 3-flash를 생성 품질(2차)에 아껴둠
            { timeoutMs: 30000, models: ['gemini-3.1-flash-lite', 'gemini-3-flash-preview'] })
          if (!supplyNewsMaterials || !String(supplyNewsMaterials).trim()) supplyNewsMaterials = null
        } catch (e) {
          // step527: 진단 정보 — 실제 사용 키 끝 4자리·키 출처(전체 키 로그 절대 금지) / step529: SYSTEM 키 표기
          console.warn(`뉴스 스카우트 실패 → 시기 지식 폴백 [key ..${apiKey.slice(-4)} ${usingSystemKey ? 'SYSTEM' : `class ${keyResult?.classId}`}]: ${e?.message}`)
          supplyNewsMaterials = null
        }
        prompt = supplyTopicBatchPrompt({ ...(payload || {}), newsMaterials: supplyNewsMaterials })
        schema = supplyTopicBatchSchema
        opts = { taskType: 'creative', maxTokens: 16000, temperature: 0.8 }
      } else {
        prompt = supplyTopicPrompt(payload || {})
        schema = supplyTopicSchema
        opts = { taskType: 'creative', maxTokens: 6000, temperature: 0.7 }
      }

    } else {
      return res.status(400).json({ error: '알 수 없는 작업 종류예요' })
    }

    // step671: 시범 학급의 채점은 메인 모델만(보조 전환 없음). 근거: 11/4~11/10 보조 채점 성공 15편 대 시간 초과 134건(성공률 10%), 그 과정에서 하루 20회 소진.
    //   메인이 예산 안에서 안 되면 오류로 끝나고, 학생 화면이 글을 먼저 저장한다(아래 catch의 defer 표식).
    if (deferClass && opts) opts = { ...opts, model: MODEL_CHAINS.grading[0] }
    const result = await callGeminiStructured(apiKey, prompt, schema, opts)
    // 🆕 맞춤법 규칙 병합을 서버에서 수행(클라 6곳 이전). corrections 생성 type만.
    //    AI corrections가 없어도 규칙 오류를 추가하므로 항상 배열 산출(빈 배열 입력 유의미).
    if (mergeEssay && result) {
      try {
        // step600: 첫 채점에 인라인 전용 검사 결과가 있으면 original 기준으로 합친다(전용 검사 우선 — 오교정 1/6).
        //   합친 목록을 다시 병합에 넣어 규칙 보강·필터를 한 번 더 통과(멱등). strict가 없으면 종전과 동일.
        const aiList = Array.isArray(result.corrections) ? result.corrections : []
        const mergeInput = (type === 'grading' && Array.isArray(strictCorrections))
          ? unionCorrections(strictCorrections, aiList) : aiList
        const merged = mergeCorrectionsDetailed(mergeInput, mergeEssay)
        result.corrections = merged.corrections
        // 🔍 C-2: 차단된 오교정 시도를 감시 테이블에 기록 (부가 기능 — 실패해도 채점은 계속)
        if (merged.dropped && merged.dropped.length > 0) {
          logDroppedCorrections(merged.dropped, { userId, essayText: mergeEssay })  // await 안 함 (fire-and-forget, 응답 지연 0)
        }
      } catch (e) {
        console.warn('규칙 병합 실패:', e?.message)
        // 🆕 step429: 병합 실패 폴백 — AI 원본 corrections가 무정규화로 응답·저장되는 마지막 구멍 차단.
        //    기준은 mergeCorrectionsDetailed 입구 정규화(step426)와 동일: String 강제 + original 빈 항목 제거.
        result.corrections = (Array.isArray(result.corrections) ? result.corrections : [])
          .map(c => {
            if (!c || typeof c !== 'object') return null
            const original = c.original == null ? '' : String(c.original)
            const correction = c.correction == null ? '' : String(c.correction)
            const reason = c.reason == null ? '' : String(c.reason)
            if (!original.trim()) return null
            return { ...c, original, correction, reason }
          })
          .filter(Boolean)
      }
      // step623: 서버가 정한 "소수→다수 문체 통일" 교정에 styleUnify: true 표식(저장 직전, 모든 corrections 경로 공통).
      //   C-1 일일 스캔의 '문체개입' 판정이 이 표식을 제외해 옳은 통일 교정이 의심 교정 탭에 쌓이지 않게 한다.
      //   해당 항목에만 키를 추가하고 다른 필드·순서는 그대로. 실패하면 표식 없이 진행(채점 영향 0).
      try {
        result.corrections = tagStyleUnify(result.corrections, mergeEssay)
      } catch (e) {
        console.warn('styleUnify 표식 실패:', e?.message)
      }
    }

    // 🆕 step442: 역전 감시(기록만 — 점수 보정 절대 금지).
    //   step588: 총점 하락이면 모두 기록(AND 조건 해제) + score_drop_reason 연동.
    //   - 하락 + 사유 있음 → 종합의견(overall) 앞에 사유 한 문장 결합(이미 들어 있으면 생략) → feedback_overall로 저장돼
    //     학생 화면(채점 결과·내 기록·피드백 카드) 모두에서 보인다. 별도 컬럼 없음.
    //   - 하락 + 사유 없음 → 감시 기록 suspect_type '점수역전(사유 없음)'(관리자 의심 교정 탭 '사유 없음만' 칩에서 준수율 관찰).
    //   - 하락 아님 + 사유 있음(모델 오작동) → 사유를 비운다(학생에게 모순 노출 방지, overall 불변).
    if (type === 'rewriteGrading' && result) {
      try {
        const reasonText = typeof result.score_drop_reason === 'string' ? result.score_drop_reason.trim() : ''
        const newTotal = Array.isArray(result.scores)
          ? result.scores.reduce((s, x) => s + (Number(x) || 0), 0) : null
        const dropped = !!prevGrading && newTotal != null && prevGrading.total_score != null
          && newTotal < prevGrading.total_score
        if (dropped) {
          if (reasonText) {
            const norm = (s) => String(s || '').replace(/\s+/g, '').replace(/[.!?。]+$/, '')
            const overall = typeof result.overall === 'string' ? result.overall : ''
            if (!norm(overall).includes(norm(reasonText))) {
              result.overall = overall ? `${reasonText} ${overall}` : reasonText
            }
          }
          const newCorrCount = Array.isArray(result.corrections) ? result.corrections.length : 0
          // step591: 모델이 쓴 total도 함께 기록(scores 합과 어긋나는지 관찰용). 값은 바꾸지 않는다.
          const aiTotal = typeof result.total === 'number' ? result.total : null
          logScoreReversal({ userId, prev: prevGrading, newTotal, newCorrCount, dropReason: reasonText, aiTotal })  // await 안 함
          if (process.env.NODE_ENV !== 'production') {
            console.log(`[score_drop] ${prevGrading.total_score} → ${newTotal}, 사유 ${reasonText ? '있음' : '없음'}, AI 합계 ${aiTotal ?? '없음'} / 실제 합계 ${newTotal}`)
          }
        } else if (reasonText) {
          result.score_drop_reason = ''
        }
      } catch (e) { console.warn('역전 감시 실패(무시):', e?.message) }
    }
    // 🆕 step525: 실뉴스 반영 여부 플래그 — 관리자 검수 화면 배지용(supplyTopicBatch만)
    if (type === 'supplyTopicBatch' && result && typeof result === 'object') {
      result.grounded = !!supplyNewsMaterials
    }
    // 🆕 step600: 첫 채점 전용 검사 상태 — 클라이언트가 submissions.strict_status/strict_at에 저장(__usedModel과 같은 방식).
    //   컬럼 미적용·이중 호출 미실행이면 null → 플래그를 싣지 않아 클라이언트도 두 필드를 넣지 않는다.
    if (type === 'grading' && strictStatus && result && typeof result === 'object') {
      result.__strictStatus = strictStatus
    }
    // 🆕 step627: 피크면 예시 작품 자동 생성을 보류하라는 플래그(클라이언트가 "📖 예시 작품 보기" 온디맨드로 전환). 비피크면 키 자체 없음.
    if ((type === 'grading' || type === 'rewriteGrading') && peak && result && typeof result === 'object') {
      result.__exampleDeferred = true
    }
    // step668: 채점 2타입 구간 시간 — 학생 화면이 채점 시도 기록(grading_attempts)에 그대로 넘긴다. 숫자뿐.
    if ((type === 'grading' || type === 'rewriteGrading') && result && typeof result === 'object') {
      result.__timing = {
        queueMs: (Number(result.__queueMs) || 0) + strictQueueMs,
        strictMs,
        gradeMs: Number.isFinite(Number(result.__callMs)) ? Number(result.__callMs) : null,
        serverMs: Date.now() - tServer0,
      }
    }
    return res.status(200).json({ result })

  } catch (e) {
    console.error('AI proxy error:', e?.message || e)
    // 서버 측 에러 기록 (개인정보 없는 원본 메시지만)
    // step586: 상류(Gemini) 실패 원인 동봉 — "AI가 응답하지 않습니다..." 일반 메시지에 가려진
    //   status·오류 메시지 앞부분(200자)·타임아웃 여부를 context.upstream에 기록.
    //   글 본문·키 값 금지: 오류 메시지 발췌만 쓰고 key= 파라미터는 마스킹.
    const sanitizeUpstream = (s) =>
      String(s == null ? '' : s).replace(/key=[\w-]+/gi, 'key=***').slice(0, 200)
    const rawUpstreamMsg = e?.upstreamMessage ?? e?.message
    // 🟣 step606: 안전 필터 차단 — 전용 code를 응답에 실어 클라이언트가 "점수 없이 저장" 경로로 간다.
    const blocked = e?.code === 'AI_SAFETY_BLOCKED'
    const upstream = {
      status: e?.upstreamStatus ?? e?.status ?? null,
      message: sanitizeUpstream(rawUpstreamMsg),
      timeout: !!e?.upstreamTimeout || /TIMEOUT/i.test(String(rawUpstreamMsg || '')),
      ...(blocked ? { blockReason: e?.blockReason ?? null } : {}),
      ...(e?.quotaLine ? { quota: String(e.quotaLine).slice(0, 300) } : {}),   // step663: 429 quotaId 1줄(분당/일일 판별 재료, PII 없음)
      // step668: 실패한 요청의 구간 시간(숫자뿐) — 쓰로틀 대기·호출 구간·맞춤법 구간·서버 전체
      timing: { queueMs: (Number(e?.timing?.queueMs) || 0) + strictQueueMs, callMs: Number(e?.timing?.callMs) || 0, strictMs, serverMs: Date.now() - tServer0 },
    }
    await logServerError({ accessToken, type, message: e?.message || e, upstream, subject: internalSubject })
    if (blocked) {
      return res.status(422).json({ error: e?.message || 'AI 안전 필터가 이 글의 평가를 거절했어요', code: 'AI_SAFETY_BLOCKED', blockReason: e?.blockReason ?? null })
    }
    // 🔔 step519: 키 무효면 담임에게 즉시 알림(fire-and-forget, 1일 1회) — getFriendlyErrorMessage와 동일 판정 문자열
    const errMsg = String(e?.message || '')
    if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')) {
      notifyApiKeyInvalid(keyResult?.classId)   // await 안 함
    }
    // step667: 구글이 실제로 거절(503 혼잡·429 분당)해서 끝난 오류에만 표식을 싣는다 — 학생 화면의 "구글 AI가 지금 바빠요" 문구는 이 표식이 있을 때만.
    //   일일 한도(429 daily)·타임아웃·그 밖의 오류에는 싣지 않는다. 메시지는 불변.
    const upMsg = String(upstream.message || '')
    const isDaily429 = /\bdaily\]/.test(String(upstream.quota || ''))
    const congested = !isDaily429 && (Number(upstream.status) === 503 || Number(upstream.status) === 429 || /\[congestion (busy503|rate429)/.test(upMsg))
    // 친절한 에러 메시지는 클라이언트에서 처리하도록 원문 전달
    // step671: 시범 학급의 채점이 혼잡·한도·시간 초과로 끝났으면 "글 먼저 저장" 표식을 싣는다(학생 화면이 오류 모달 대신 보류 저장).
    //   나중 채점(internalBackfill)의 실패에는 싣지 않는다. 키 무효·잔액·안전 필터는 deferReasonOf가 null을 돌려준다.
    const deferReason = (deferClass && !internalBackfill) ? deferReasonOf({ ...upstream, message: `${upMsg} ${errMsg}` }) : null
    return res.status(500).json({
      error: e?.message || 'AI 처리 중 오류가 발생했어요',
      ...(congested ? { code: 'AI_CONGESTED' } : {}),
      ...(deferReason ? { defer: true, deferReason } : {}),
    })
  }
}
