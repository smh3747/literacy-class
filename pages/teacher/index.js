import Head from 'next/head'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { sendNotification } from '../../lib/notify'   // step686: 알림 생성 실패를 기록(종전에는 { error }를 보지 않아 조용히 사라짐)
import Header from '../../components/Header'
import ApiKeyManager from '../../components/ApiKeyManager'
import ClassSettings from '../../components/ClassSettings'
import PasswordChangeModal from '../../components/PasswordChangeModal'
import ProfileEditModal from '../../components/ProfileEditModal'
import StudentLoginInfoCard from '../../components/StudentLoginInfoCard'
import SetupChecklist from '../../components/SetupChecklist'
import StudentFeedbackCard from '../../components/StudentFeedbackCard'
import ImpersonationBanner from '../../components/ImpersonationBanner'
import CongestionBanner from '../../components/CongestionBanner'   // step700: 구글 혼잡 알림 띠(표시만)
import FeedbackModal from '../../components/FeedbackModal'   // step630: "✉️ 운영자에게 쪽지" 카드 — 헤더 💬 의견과 같은 모달·저장소 재사용
import PasswordInput from '../../components/PasswordInput'
import { isValidEmail } from '../../lib/email'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { SAMPLE_TASTE } from '../../lib/sampleFeedback'
import { getEffectiveProfile, withImpersonation, assertWritable } from '../../lib/impersonation'
import { logAuthBounce } from '../../lib/entryAuth'   // step637: 로그인으로 보내기 직전 튕김 기록(signOut 전)
import { toKST } from '../../lib/timeFormat'
import { callAI } from '../../lib/aiClient'
import { todayStr } from '../../lib/kstDate'   // step545: 오늘 제출 KST 계산 공용화(step498 관행)
import { noScoreLabel } from '../../lib/gradeStatus'   // step675: 오늘 제출 미리보기의 채점 대기 표시
import { displayStudentName } from '../../lib/displayName'   // step553: 오늘 제출 미리보기 표시명(실명 잠금=닉네임 관행)
import TeacherShowcaseModal from '../../components/TeacherShowcaseModal'   // step554: 교사용 전국 랭킹 모달 공용화
import { adoptTodaySupply, fetchSupplyList } from '../../lib/supplyClient'   // step611: supply-adopt 호출 공용화 / step614: 원클릭 카드 조회를 서버 API로
import { fetchPeerShare } from '../../lib/peerShareClient'   // step655: 오늘 제출 펼침 "📚 친구들에게 보이는 글 N편"(읽기 전용 list)
import { retryOnce } from '../../lib/loadRetry'   // step685: 숫자 조회 재시도 1회
import LoadFailNotice from '../../components/LoadFailNotice'   // step685: 숫자를 못 불러왔을 때 안내
import { pickLatestSupply, shortMd } from '../../lib/supplyBands'   // step616: 챌린지 배너 "최근 주제" 1줄(주제 관리 카드와 같은 선택 규칙)

export default function TeacherHome() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [classInfo, setClassInfo] = useState(null)
  const [stats, setStats] = useState({ students: 0, topics: 0, reports: 0, todayApiCalls: 0, todaySubmissions: 0 })
  const [studentSamples, setStudentSamples] = useState([])  // 🆕 안내 카드용 학생 일부
  const [topicCount, setTopicCount] = useState(0)            // 🆕 셋업 체크리스트용
  const [studentCountTotal, setStudentCountTotal] = useState(0)  // 🆕 셋업 체크리스트용
  // step685: 숫자 조회 실패를 0과 구분한다. known = 한 번이라도 받은 적 있음(없으면 '모름'), homeFail = 이번 진입에서 실패한 것.
  //   실패하면 앞서 받은 값을 0으로 덮어쓰지 않는다. 모르는 숫자로는 화면 판정(학생 없음 배너·첫 설정 안내·다음 걸음 카드)을 하지 않는다.
  const [known, setKnown] = useState({ students: false, topics: false, today: false })
  const [homeFail, setHomeFail] = useState({ students: false, topics: false, today: false })
  const [hasApiKey, setHasApiKey] = useState(false)          // 🆕 셋업 체크리스트용 (값 자체는 안 가져옴)
  const apiKeyRef = useRef(null)                              // 🆕 셋업 체크리스트에서 스크롤
  const loginHintRef = useRef(null)                           // 🆕 로그인 안내 카드 스크롤
  const [apiOpenSignal, setApiOpenSignal] = useState(0)       // 🆕 카드 자동 펼침 신호
  const [loginHintOpenSignal, setLoginHintOpenSignal] = useState(0)
  const [guideTarget, setGuideTarget] = useState(null)        // 🆕 손가락 포인터 대상 ('api'|'loginHint')
  const settingsRef = useRef(null)                            // 🆕 step290: 학급 설정 스크롤(드로어)
  // 🆕 step291: 우측 드로어(데스크탑 lg+)에 패널 1개만 — 'login'|'api'|'settings'|null. 모바일은 인라인이라 무관.
  const [activePanel, setActivePanel] = useState(null)
  // 🆕 step386: 복구용 이메일 미등록 배너 (합성 이메일 교사에게만, 닫기 유지)
  const [recoveryEmailMissing, setRecoveryEmailMissing] = useState(false)
  const [recoveryBannerHidden, setRecoveryBannerHidden] = useState(true)
  // 🆕 step453: 비번 초기화 후 강제 설정 모달(새 비번+이메일, 닫기 불가)
  const [mustSetup, setMustSetup] = useState(false)
  const [hasRealEmail, setHasRealEmail] = useState(false)   // 실이메일 등록 계정이면 이메일 입력 생략
  const [setupPw, setSetupPw] = useState('')
  const [setupPw2, setSetupPw2] = useState('')
  const [setupEmail, setSetupEmail] = useState('')
  const [setupSaving, setSetupSaving] = useState(false)
  const [setupError, setSetupError] = useState('')
  // step581: 유료 사전 신청 UI 전면 제거(step380·382·564 카드·이어묻기·재진입 링크) — 공과금형 전환으로 제품 내 수익화 메시지 0.
  //   preorders 테이블·기존 응답 데이터·admin 명단 화면은 보존. 이미 응답한 교사에게 한 '가장 좋은 조건(파운딩 멤버 혜택) 우선 안내' 약속은 유료화 공지 시 이행할 것.
  // 🆕 다음 걸음 카드 — 막힌 지점별 온보딩 설문·안내 (card_type별 평생 1회, 브리핑과 별개 state)
  const [nextStepCard, setNextStepCard] = useState(null)      // 'review'|'no_students'|'no_topics'|'no_class_run'|null
  const [reviewPick, setReviewPick] = useState(null)          // review 카드: 선택한 이모지(good|soso|bad)
  const [reviewComment, setReviewComment] = useState('')      // review 카드: 한 줄 의견(선택)
  const [reviewFollowup, setReviewFollowup] = useState(null)  // review 후속: null | 'thanks' (step581: 'ask' 사전신청 이어묻기 제거)
  // 🆕 step565: 다음 걸음 모달 '다시 보지 않기' 체크박스 — 체크 시에만 dismissed 영구 기록
  const [nextStepNeverShow, setNextStepNeverShow] = useState(false)
  // 🆕 step477: 전국 공통 주제 — 자동 받기 OFF 교사용 원클릭 카드 { id, title, joined }
  const [supplyCard, setSupplyCard] = useState(null)
  // 🆕 step544: 오늘 참여 중인 챌린지 { id, title } — [🏆 전국 랭킹 보기] 진입점용(자동 ON·이미 참여 OFF 모두)
  const [todaySupply, setTodaySupply] = useState(null)
  const [latestSupply, setLatestSupply] = useState(null)   // step616: 챌린지 배너 "최근 주제" 줄 재료(없으면 줄 생략)
  // 🆕 step544→554: 교사용 전국 랭킹 모달 — TeacherShowcaseModal 컴포넌트로 공용화(랭킹 화면과 공유), 여기는 supplyId만 관리
  const [showcaseSid, setShowcaseSid] = useState(null)
  // 🆕 step505: 챌린지 신기능 안내 배너 닫힘 여부 (교사별 localStorage, step234 방식 lc-..-dismissed:<id>)
  const [challengeIntroDismissed, setChallengeIntroDismissed] = useState(false)
  // 🆕 step552: 학생 0명 재방문 배너 — 닫으면 그날(KST) 하루만 숨김(localStorage 날짜 키, 기기 단위·DB 불필요).
  //   기본 true(깜빡임 방지) → user 확정 후 판정. 다음 걸음 no_students 카드(평생 1회)의 매일 재방문 장치.
  const [noStudentsBannerHiddenToday, setNoStudentsBannerHiddenToday] = useState(true)
  // 🆕 step553: "오늘 N건 제출" 펼침 미리보기 — 첫 펼침에 lazy 1회 조회 후 캐시.
  //   { loading, rows(제출 시각 내림차순, profile 부착), multiTopic, titleById } | null(미조회)
  const [todayPreviewOpen, setTodayPreviewOpen] = useState(false)
  const [todayPreview, setTodayPreview] = useState(null)
  // 🆕 step506: 배너 → 학급 설정 자동 받기 토글 스포트라이트 신호 (guideToPanel의 openSignal 패턴)
  const [settingsSpotlightSignal, setSettingsSpotlightSignal] = useState(0)
  // 🆕 step512: 미처리 수정 기회 요청 수 — 추후 알림 센터 범용 알림으로 통합 예정
  const [rewriteRequestCount, setRewriteRequestCount] = useState(0)
  // 🆕 step532: 가장 최근 미처리 요청의 주제 — 배너를 그 주제 학생 목록으로 직행시키는 용도
  const [rewriteRequestTopicId, setRewriteRequestTopicId] = useState(null)
  const [supplyJoining, setSupplyJoining] = useState(false)

  // 툴바 토글: 같은 버튼 다시 누르면 닫힘 (스크롤 없음 → 깜빡임 제거)
  const togglePanel = (panel) => setActivePanel(prev => (prev === panel ? null : panel))

  // SetupChecklist 동선: 해당 패널만 열고 자동 펼침 신호 + (모바일) 인라인 스크롤 + 👇 잠깐
  const guideToPanel = (panel, which) => {
    setActivePanel(panel)
    if (which === 'api') setApiOpenSignal(s => s + 1)
    if (which === 'loginHint') setLoginHintOpenSignal(s => s + 1)
    setTimeout(() => {
      const ref = panel === 'api' ? apiKeyRef : loginHintRef
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setGuideTarget(which)
      setTimeout(() => setGuideTarget(null), 4500)
    }, 150)
  }

  const scrollToApiKey = () => guideToPanel('api', 'api')
  const scrollToLoginHint = () => guideToPanel('login', 'loginHint')
  const [loading, setLoading] = useState(true)
  const [showPwModal, setShowPwModal] = useState(false)
  const [mustChangePw, setMustChangePw] = useState(false)  // 🆕 step161: 초기화 후 강제 변경
  const [showProfileModal, setShowProfileModal] = useState(false)
  // 🆕 step163: 표준학교코드 없는 기존 교사 재선택 배너
  const [showSchoolBanner, setShowSchoolBanner] = useState(false)
  // 🆕 임퍼소네이션 상태 (와이프 피드백 5번)
  const [isImpersonating, setIsImpersonating] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)   // step630: 운영자에게 쪽지 카드 → FeedbackModal(헤더 상태와 별개)
  // 🆕 step205-C: 내 의견에 달린 운영자 답변 알림
  const [replyNotifs, setReplyNotifs] = useState([])
  const [showReplies, setShowReplies] = useState(false)
  // 🆕 step287: 안내 배너(심의/학부모동의) 펼침 — 모바일 탭 토글용(데스크탑은 CSS hover 병행)
  const [openGuide, setOpenGuide] = useState(null)  // 'simui' | 'consent' | null
  // 🆕 step280: 신규 교사 맛보기(샘플 피드백) 노출 여부
  const [showTaste, setShowTaste] = useState(false)

  // 맛보기 닫기 — 교사별 영구 숨김 (SetupChecklist 닫기 패턴과 동일, 반드시 teacherId 포함)
  //   step568: 엿보기는 상태만 닫고 저장 생략(관리자 브라우저에 교사 키 오염 방지)
  const dismissTaste = () => {
    setShowTaste(false)
    if (typeof window !== 'undefined' && user?.id && !isImpersonating) {
      try { localStorage.setItem('lc-taste-feedback-dismissed:' + user.id, '1') } catch {}
    }
  }

  useEffect(() => { checkAuth() }, [])

  // 🆕 step386: 복구용 이메일 등록 여부 — 본인 세션(비임퍼소네이션)에서만, 합성 이메일이면 배너
  // 🆕 step453: 닫기=영구 아님 — 타임스탬프 저장, 7일 지나면 재노출(옛 값 '1'은 자동 재노출됨).
  //   실이메일 여부(hasRealEmail)는 강제 설정 모달의 이메일 생략 판정에도 공용.
  useEffect(() => {
    if (!user?.id || user.role !== 'teacher' || isImpersonating) return
    try {
      const ts = Number(localStorage.getItem('lc-recovery-email-banner-dismissed:' + user.id) || 0)
      setRecoveryBannerHidden(Date.now() - ts < 7 * 24 * 3600 * 1000)
    } catch { setRecoveryBannerHidden(false) }
    ;(async () => {
      const { data: { user: au } } = await supabase.auth.getUser()
      if (!au || au.id !== user.id) return
      const missing = (au.email || '').endsWith('@writing.class')
      setRecoveryEmailMissing(missing)
      setHasRealEmail(!missing)
    })()
  }, [user?.id, isImpersonating, showProfileModal])  // 모달 닫힘 후 재평가(등록 완료 시 배너 소멸)

  const dismissRecoveryBanner = () => {
    setRecoveryBannerHidden(true)
    if (user?.id) { try { localStorage.setItem('lc-recovery-email-banner-dismissed:' + user.id, String(Date.now())) } catch {} }
  }

  // 🆕 step453: 강제 설정 저장 — ①새 비번으로 변경 ②(필요 시) 새 비번으로 재인증해 이메일 등록
  //   ③두 플래그(must_setup_at·must_change_password) 해제. 단계별 실패는 모달 유지+에러 표시.
  const submitSetup = async () => {
    if (setupSaving) return
    setSetupError('')
    if (setupPw.length < 6) return setSetupError('새 비밀번호는 6자 이상이어야 해요')
    if (setupPw !== setupPw2) return setSetupError('새 비밀번호가 일치하지 않아요')
    const needEmail = !hasRealEmail
    const email = setupEmail.trim().toLowerCase()
    if (needEmail && !isValidEmail(email)) return setSetupError('이메일 주소를 정확히 입력해주세요')
    setSetupSaving(true)
    try {
      // ① 비밀번호 먼저 변경 (이후 이메일 API 재인증은 새 비번으로 통과)
      const { error: pwErr } = await supabase.auth.updateUser({ password: setupPw })
      if (pwErr) throw new Error(getAuthErrorMessage(pwErr))  // step454: 영어 날것 노출 방지
      // ② 이메일 등록 (기존 teacher-update-email 흐름 재사용)
      if (needEmail) {
        const { data: { session } } = await supabase.auth.getSession()
        const r = await fetch('/api/teacher-update-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, currentPassword: setupPw, accessToken: session?.access_token }),
        })
        const j = await r.json()
        if (!r.ok) throw new Error(j.error || '이메일 등록 실패')
      }
      // ③ 플래그 해제 (step161 잔존 배너 방지 위해 must_change_password도 함께)
      await supabase.from('profiles')
        .update({ must_setup_at: null, must_change_password: false })
        .eq('id', user.id)
      setMustSetup(false)
      setMustChangePw(false)
      setSetupPw(''); setSetupPw2(''); setSetupEmail('')
      // step454: 이메일 등록 완료 즉시 배너 판정 갱신 — updateUserById(email_confirm: true)라 대기 상태 없이 교체 완료
      if (needEmail) { setHasRealEmail(true); setRecoveryEmailMissing(false) }
    } catch (e) {
      setSetupError(e?.message || '저장에 실패했어요. 잠시 후 다시 시도해주세요.')
    }
    setSetupSaving(false)
  }

  // step581: 사전 신청 조회·submitPreorder·닫기/재열기 제거 — preorders 테이블 접근은 이제 admin 화면만 남음.
  //   (교사별 localStorage 키 lc-founding-preorder-dismissed:<id>는 잔재로 남지만 무해 — 청소 안 함.)

  // 🆕 옛 전역 체크리스트 키 1회 청소 (step220 이전 잔재 — 계정 섞임 혼란 유발)
  //   ⚠️ 정확히 이 키만 제거. 교사별 키(lc-setup-checklist-hidden:<id>)는 절대 건드리지 않음.
  useEffect(() => {
    try { localStorage.removeItem('lc-setup-checklist-hidden') } catch {}
  }, [])

  // 내 의견 중 답변 달린 것만 조회 (fb_select 완화로 본인 행 읽기 가능).
  // ⚠️ 임퍼소네이션 중엔 세션이 admin이라 본인 행 판정이 어긋나므로 비활성.
  useEffect(() => {
    if (!user?.id || isImpersonating) return
    let alive = true
    ;(async () => {
      try {
        const { data } = await supabase.from('feedback')
          .select('id, content, reply_text, replied_at, reply_read_at')
          .eq('user_id', user.id)
          .not('reply_text', 'is', null)
          .order('replied_at', { ascending: false })
        if (alive) setReplyNotifs(data || [])
      } catch (e) { /* 무시 */ }
    })()
    return () => { alive = false }
  }, [user?.id, isImpersonating])

  // 답변 읽음 처리 (서비스롤 API — 본인 user_id 행만 갱신, fb_update는 admin-only라 직접 못 씀)
  const markRepliesRead = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) return
      await fetch('/api/feedback-mark-read', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: session.access_token }),
      })
      const now = new Date().toISOString()
      setReplyNotifs(prev => prev.map(r => ({ ...r, reply_read_at: r.reply_read_at || now })))
    } catch (e) { /* 무시 */ }
  }

  // 🆕 교사 아침 브리핑 — 홈 열 때 lazy 생성. 우리 반 직전(임계값 이상 채점완료) 주제의
  //   공통 부족점 1개 + 지도 멘트를 AI로 만들어 종 알림으로. 주제당 1회(source_topic_id 캐시)로 비용 방어.
  //   호출부에서 !imp && hasApiKey 가드. 모든 실패는 무시(홈 로딩 안 깨지게), await 안 함.
  const BRIEFING_PCT = 0.7  // visible 학생 중 이 비율 이상 채점완료돼야 대상 주제
  const maybeGenerateBriefing = async (profile) => {
    try {
      const classId = profile?.classes?.id
      if (!classId) return

      // 캐시 상태(중복방지 마커)
      const { data: cls } = await supabase.from('classes')
        .select('morning_briefing_source_topic_id').eq('id', classId).maybeSingle()
      const cachedSourceId = cls?.morning_briefing_source_topic_id || null

      // visible 학생
      const { data: studs } = await supabase.from('profiles')
        .select('id, is_hidden').eq('class_id', classId).eq('role', 'student')
      const studentIds = (studs || []).filter(s => !s.is_hidden).map(s => s.id)
      if (studentIds.length < 2) return

      // 교사 주제 (최신순) — step479: 공급 원본은 브리핑 소스에서 제외
      const { data: topics } = await supabase.from('topics')
        .select('id, date, title, rubrics').eq('teacher_id', profile.id)
        .is('supply_type', null)
        .order('date', { ascending: false }).limit(50)
      if (!topics || topics.length === 0) return
      const topicIds = topics.map(t => t.id)

      // 채점완료 제출 (total_score 존재)
      const { data: subs } = await supabase.from('submissions')
        .select('topic_id, user_id, scores, feedback_improve, corrections, total_score')
        .in('topic_id', topicIds).in('user_id', studentIds)
        .is('deleted_at', null).not('total_score', 'is', null)
      if (!subs || subs.length === 0) return

      const byTopic = {}
      subs.forEach(s => { (byTopic[s.topic_id] = byTopic[s.topic_id] || []).push(s) })

      // 대상 주제: 고유 채점완료 제출자 ≥ 임계값인 가장 최근 주제
      const need = Math.max(2, Math.floor(studentIds.length * BRIEFING_PCT))
      let sourceTopic = null, sourceSubs = null
      for (const t of topics) {
        const list = byTopic[t.id]
        if (!list) continue
        const uniq = new Set(list.map(x => x.user_id)).size
        if (uniq >= need) { sourceTopic = t; sourceSubs = list; break }
      }
      if (!sourceTopic) return
      if (sourceTopic.id === cachedSourceId) return  // 이미 처리한 주제

      // 학생별 요약 (가장 낮은 기준·개선점·맞춤법 수)
      const rubrics = Array.isArray(sourceTopic.rubrics) ? sourceTopic.rubrics : []
      const students = sourceSubs.map(s => {
        const scores = Array.isArray(s.scores) ? s.scores : []
        let lowIdx = -1, lowRatio = 2
        scores.forEach((sc, i) => {
          const max = rubrics[i]?.score || 0
          const ratio = max > 0 ? sc / max : 1
          if (ratio < lowRatio) { lowRatio = ratio; lowIdx = i }
        })
        return {
          lowRubric: lowIdx >= 0 ? (rubrics[lowIdx]?.name || `기준 ${lowIdx + 1}`) : '',
          lowScore: lowIdx >= 0 ? `${scores[lowIdx]}/${rubrics[lowIdx]?.score ?? '?'}` : '',
          improve: (s.feedback_improve || '').slice(0, 200),
          correctionCount: Array.isArray(s.corrections) ? s.corrections.length : 0,
        }
      })

      const gradeText = profile.classes?.grade ? `초등 ${profile.classes.grade}학년` : '초등학생'
      const result = await callAI('briefing', { gradeText, topicTitle: sourceTopic.title, students })
      const { weakness, student_line } = result || {}
      const line = (student_line || '').trim()
      if (!line) return  // AI 실패 시 저장·알림 안 함

      // 2층 문구: 교사용 문맥 + 학생에게 그대로 읽어줄 한 문장(\n으로 분리 저장 → 종 알림에서 박스 렌더)
      const w = (weakness || '').trim()
      const title = '📊 학생 글 분석 결과가 나왔어요'
      const intro = w
        ? `지난 글에서는 '${w}' 부분이 조금 아쉬웠어요. 오늘은 학생들에게 이 문장으로 지도해 주세요.`
        : `학생 글 분석이 끝났어요. 오늘은 학생들에게 이 문장으로 지도해 주세요.`
      const body = `${intro}\n"${line}"`

      // 캐시 저장 (본인 학급 update, RLS 허용)
      await supabase.from('classes').update({
        morning_briefing_text: body,
        morning_briefing_source_topic_id: sourceTopic.id,
      }).eq('id', classId)

      // 종 알림 (비차단)
      try {
        await sendNotification({
          p_recipient: profile.id,
          p_type: 'briefing',
          p_title: title,
          p_body: body,
          p_link: '/teacher/topics',
        })
      } catch (e) { console.warn('브리핑 알림 실패(무시):', e?.message) }
    } catch (e) {
      console.warn('브리핑 생성 실패(무시):', e?.message)
    }
  }

  // 🆕 step477: 전국 공통 주제 — "오늘(KST) 발행분" 판정은 published_at 창(예약 발행은 date가 클릭일).
  //   step614: 판정 창 계산은 서버(/api/supply-list의 isToday)로 옮겨 이 파일의 kstTodayWindow는 제거.

  // 학급 학년 → 받을 수 있는 supply_grade 밴드 (서버 supply-adopt와 동일 규칙, 미설정은 공통만)
  const supplyBands = (grade) => {
    const bands = ['공통']
    if (grade === 3 || grade === 4) bands.push('3~4학년')
    if (grade === 5 || grade === 6) bands.push('5~6학년')
    return bands
  }

  // 자동 받기 ON 학급: lazy 자동 등록 — 브리핑 패턴(비차단, 실패 무시). 호출부에서 !imp 가드.
  //   step611: 호출 본문은 lib/supplyClient.js로 공용화(동작 동일 — 실패는 여기서 삼킨다).
  const maybeSupplyAdopt = async () => {
    try {
      await adoptTodaySupply(supabase, { force: false })
    } catch (e) { console.warn('공통 주제 자동 등록 실패(무시):', e?.message) }
  }

  // 자동 받기 OFF 교사: 오늘 발행 공통 주제 중 미참여분이 있으면 원클릭 카드. 호출부에서 !imp 가드.
  // step544: 모든 교사 호출로 확장 — 참여 중인 오늘 주제(자동 등록·원클릭 모두 mine에 잡힘)를
  //   todaySupply로 저장해 [🏆 전국 랭킹 보기] 진입점 재료로 쓴다. 원클릭 카드 노출 조건은 기존 그대로(OFF만).
  //   step614: 공급 원본 조회를 클라이언트 직접 SELECT(RLS top_select상 교사는 0행)에서 /api/supply-list(step611, service role)로 교체.
  //     isToday(published_at 오늘 KST 창)만 쓰므로 판정 기준은 그대로. 카드 노출 조건·클릭 동작·todaySupply 저장은 불변.
  //   step616: 목록은 checkAuth가 1회 받아 넘긴다(배너 "최근 주제" 줄과 공용) — 인자 없으면 직접 조회(동작 동일).
  const maybeShowSupplyCard = async (profile, listArg = null) => {
    try {
      const list = Array.isArray(listArg) ? listArg : await fetchSupplyList(supabase)
      const supplies = list.filter(s => s.isToday).map(s => ({ id: s.id, title: s.title, supply_grade: s.supply_grade }))
      const bands = supplyBands(profile.classes?.grade)
      const targets = (supplies || []).filter(s => bands.includes(s.supply_grade || '공통'))
      if (targets.length === 0) return
      const { data: mine } = await supabase.from('topics')
        .select('source_supply_id').eq('teacher_id', profile.id)
        .in('source_supply_id', targets.map(t => t.id))
      const joined = new Set((mine || []).map(m => m.source_supply_id))
      const participating = targets.find(t => joined.has(t.id))
      if (participating) setTodaySupply({ id: participating.id, title: participating.title })
      if (profile.classes?.auto_supply_enabled) return   // step544: ON 학급은 원클릭 카드 없음(기존 노출 조건 유지)
      const first = targets.find(t => !joined.has(t.id))
      if (first) setSupplyCard({ id: first.id, title: first.title, joined: false })
    } catch (e) { console.warn('공통 주제 카드 판정 실패(무시):', e?.message) }
  }

  // (step554: 조회·모달 렌더는 TeacherShowcaseModal 컴포넌트가 담당 — setShowcaseSid(sid)로 열기)

  // 원클릭 참여 — force: 토글 무관(서버가 교사 role·담임 학급 검증)
  const joinSupplyTopic = async () => {
    if (supplyJoining) return
    setSupplyJoining(true)
    try {
      await adoptTodaySupply(supabase, { force: true })   // step611: 공용 호출(동작 동일)
      setSupplyCard(prev => prev ? { ...prev, joined: true } : prev)
    } catch (e) {
      alert('참여에 실패했어요: ' + (e?.message || ''))
    }
    setSupplyJoining(false)
  }

  // 🌏 step611: 챌린지 안내 배너(505)의 원클릭 — 학급 설정 토글과 같은 update + 오늘 발행분 즉시 등록 + 화면 갱신.
  //   (설정 패널 이동 대신 바로 켬. 주제 관리 카드의 ②와 같은 경로.)
  const enableAutoSupplyFromBanner = async () => {
    if (!assertWritable()) return
    if (!classInfo?.id || supplyJoining) return
    setSupplyJoining(true)
    try {
      const { error } = await supabase.from('classes').update({ auto_supply_enabled: true }).eq('id', classInfo.id)
      if (error) throw error
      setClassInfo(prev => prev ? { ...prev, auto_supply_enabled: true } : prev)
      setSupplyCard(null)   // ON 학급은 원클릭 카드 없음(step544 조건과 일치)
      await checkAuth()     // 토글 ON 직후 lazy 등록(maybeSupplyAdopt) + 참여 중 표시 갱신 — ClassSettings onUpdate와 동일
    } catch (e) {
      alert('저장 실패: ' + (e?.message || ''))
    }
    setSupplyJoining(false)
  }

  // 🆕 다음 걸음 카드 판정 — 교사의 막힌 지점(학생 0명·주제 0개·수업 0회·후기 대상)에 맞는 카드 1장.
  //   card_type별 평생 1회(onboarding_responses에 행 있으면 재노출 안 함). 비차단, 실패는 조용히.
  //   쿼리: 응답 이력 1회 + (주제 있을 때만) 주제 id·제출 소량 2회.
  const maybeShowNextStepCard = async (profile, { students, topics }) => {
    try {
      const { data: resp, error } = await supabase.from('onboarding_responses')
        .select('card_type').eq('teacher_id', profile.id)
      if (error) return  // 테이블 미생성 등 — 카드 자체를 포기
      const answered = new Set((resp || []).map(r => r.card_type))
      if (answered.size >= 4) return

      let type = null
      if (topics === 0) {
        // 주제 0개면 review/no_class_run 불가능 — 추가 쿼리 없이 판정
        type = students === 0 ? 'no_students' : 'no_topics'
      } else {
        const { data: tps } = await supabase.from('topics')
          .select('id').eq('teacher_id', profile.id)
          .is('supply_type', null).limit(100)   // step479: 공급 원본 제외
        const ids = (tps || []).map(t => t.id)
        if (ids.length === 0) return
        const { data: subs } = await supabase.from('submissions')
          .select('topic_id, total_score').in('topic_id', ids)
          .is('deleted_at', null).limit(1000)
        const gradedTopics = new Set((subs || []).filter(x => x.total_score != null).map(x => x.topic_id))
        if (gradedTopics.size >= 3) type = 'review'  // 채점완료 주제 3개 이상 → 후기 (step581: step564 유료 카드 문턱 hasThreeClassRuns는 카드 제거로 소멸)
        else if (students === 0) type = 'no_students'
        else if ((subs || []).length === 0) type = 'no_class_run'
        // 그 외(수업 1~2회)는 카드 없음
      }
      // step565: 오늘만 닫기 중이면 표시 안 함(내일 재등장)
      try { if (type && localStorage.getItem('lc-nextstep-hidden:' + type + ':' + profile.id) === todayStr()) return } catch {}
      if (type && !answered.has(type)) setNextStepCard(type)
    } catch (e) {
      console.warn('다음 걸음 카드 판정 실패(무시):', e?.message)
    }
  }

  // 🆕 다음 걸음 모달(막힌 3종) ESC 닫기 — ✕와 동일: 오늘만 닫기, '다시 보지 않기' 체크 시에만 dismissed 영구(step565)
  useEffect(() => {
    if (!nextStepCard || nextStepCard === 'review') return
    const onKey = (e) => { if (e.key === 'Escape') closeNextStepModal() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nextStepCard, nextStepNeverShow])

  // 🆕 step553: 오늘 제출 미리보기 lazy 조회 — count(todaySubmissions)와 동일 필터
  //   (KST 자정 창·deleted_at null·숨김 학생 제외)로 숫자와 명단이 어긋나지 않게 한다.
  const toggleTodayPreview = async () => {
    if (todayPreviewOpen) { setTodayPreviewOpen(false); return }
    setTodayPreviewOpen(true)
    if (todayPreview && !todayPreview.loading) return   // 재펼침은 캐시
    setTodayPreview({ loading: true, rows: [] })
    try {
      const { data: studs } = await supabase.from('profiles')
        .select('id, realname, nickname, username, number, is_hidden')
        .eq('class_id', classInfo?.id).eq('role', 'student')
        .or('is_hidden.is.null,is_hidden.eq.false')
      const ids = (studs || []).map(s => s.id)
      if (ids.length === 0) { setTodayPreview({ loading: false, rows: [] }); return }
      const kstMidnightUtc = new Date(todayStr() + 'T00:00:00+09:00').toISOString()
      const { data: subs } = await supabase.from('submissions')
        .select('id, user_id, topic_id, created_at, total_score, attempt, grade_status')   // step675: grade_status(채점 대기 표시용)
        .in('user_id', ids).gte('created_at', kstMidnightUtc).is('deleted_at', null)
        .order('created_at', { ascending: false })
      const profById = Object.fromEntries((studs || []).map(p => [p.id, p]))
      const topicIds = [...new Set((subs || []).map(s => s.topic_id).filter(Boolean))]
      // 주제 제목은 오늘 제출 주제가 2개 이상일 때만 표시(1개면 중복 정보라 생략)
      let titleById = {}
      if (topicIds.length >= 2) {
        const { data: tps } = await supabase.from('topics').select('id, title').in('id', topicIds)
        titleById = Object.fromEntries((tps || []).map(t => [t.id, t.title]))
      }
      // step655: 글 모음 ON이면 오늘 주제별로 "지금 보이는 글" 수를 읽어 합산(list만, 선정 규칙·API 불변. 실패는 0)
      let peerShown = null
      if (classInfo?.peer_share_enabled && topicIds.length > 0) {
        const counts = await Promise.all(topicIds.map(id =>
          fetchPeerShare(supabase, id).then(r => ({ id, n: Array.isArray(r?.items) ? r.items.length : 0 })).catch(() => ({ id, n: 0 }))))
        const total = counts.reduce((a, c) => a + c.n, 0)
        peerShown = { total, topicId: (counts.find(c => c.n > 0) || counts[0]).id, multi: topicIds.length >= 2 }
      }
      setTodayPreview({
        loading: false,
        rows: (subs || []).map(s => ({ ...s, profile: profById[s.user_id] })),
        multiTopic: topicIds.length >= 2,
        titleById,
        peerShown,
      })
    } catch (e) {
      console.warn('오늘 제출 미리보기 조회 실패(무시):', e?.message)
      setTodayPreview({ loading: false, rows: [] })
    }
  }

  // step553: 미리보기 시각 HH:mm (KST)
  const previewTime = (iso) => {
    try {
      return new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' }).format(new Date(iso))
    } catch { return '' }
  }

  // 🆕 step552: 학생 0명 배너 오늘 숨김 판정 — 저장값이 오늘(KST)과 같으면 숨김, 아니면 표시
  useEffect(() => {
    if (!user?.id) return
    try {
      setNoStudentsBannerHiddenToday(localStorage.getItem('lc-no-students-banner:' + user.id) === todayStr())
    } catch { setNoStudentsBannerHiddenToday(false) }
  }, [user?.id])

  const dismissNoStudentsBanner = () => {
    setNoStudentsBannerHiddenToday(true)
    try { if (user?.id && !isImpersonating) localStorage.setItem('lc-no-students-banner:' + user.id, todayStr()) } catch {}
  }

  // 다음 걸음 카드 응답 기록 — 한 번의 insert(RLS가 update 차단이라 저장은 1회로 끝). 실패해도 카드만 숨김.
  //   keepOpen: review good 경로처럼 카드를 유지한 채 기록만 할 때 true(닫기는 호출부 책임).
  const recordOnboarding = async (cardType, response, comment, keepOpen = false) => {
    if (!keepOpen) setNextStepCard(null)
    if (isImpersonating) return  // step568: 엿보기 = 화면만 닫고 기록·alert 없음 (기존 assertWritable은 반환값 미검사라 무방비였음)
    try {
      assertWritable()
      await supabase.from('onboarding_responses').insert({
        teacher_id: user?.id, card_type: cardType, response, comment: comment || null,
      })
    } catch (e) {
      console.warn('온보딩 응답 저장 실패(무시):', e?.message)
    }
  }

  // 🆕 step565: 다음 걸음 모달 공통 닫기(✕·ESC) — 기본은 오늘만 숨김(KST 날짜 키, step552 배너 관행).
  //   '다시 보지 않기' 체크 시에만 dismissed 영구(DB). dismissed 의미가 '실수 포함 닫음'→'명시적 거부'로 변경.
  const closeNextStepModal = () => {
    if (nextStepNeverShow) { recordOnboarding(nextStepCard, 'dismissed'); return }
    setNextStepCard(null)
    try { if (user?.id && !isImpersonating) localStorage.setItem('lc-nextstep-hidden:' + nextStepCard + ':' + user.id, todayStr()) } catch {}
  }

  const checkAuth = async () => {
    // step639: 진입 체감 지표 — 학생 홈과 같은 [perf] console 로그(profile · 1라운드 · 2라운드 · 총계). 설정 저장 후 재호출 때도 찍힌다.
    const tStart = performance.now()
    // 🆕 임퍼소네이션 고려한 profile 조회
    const { profile, isImpersonating: imp, reason: entryReason, entryRes } = await getEffectiveProfile(
      '*, classes:class_id(id, name, code, grade, ranking_enabled, board_scope, login_hint_enabled, login_username_prefix, login_default_password, tutor_chat_enabled, self_signup_enabled, auto_supply_enabled, showcase_enabled, allow_paste, peer_share_enabled, peer_share_show_score)'   // step620: 글 모음 설정 2컬럼
    )
    if (!profile) {
      // step637: 튕김 기록. 401 재시도(1회)는 getEffectiveProfile 안. step641: 서버 API 경로라 세션 없음(no_session)도 기록(삭제 계정만 제외).
      if (entryReason !== 'deleted') await logAuthBounce({ screen: '/teacher', reason: entryReason || 'profile_null', res: entryRes })
      router.push('/teacher/login'); return
    }
    if (profile.role !== 'teacher' && profile.role !== 'admin') {
      await logAuthBounce({ screen: '/teacher', reason: 'role_mismatch', extra: { role: profile.role } })   // step637(step641: 서버 API 경로, 즉시 반환)
      await supabase.auth.signOut({ scope: 'local' }); router.push('/teacher/login'); return
    }
    console.log(`[perf] profile 조회: ${Math.round(performance.now() - tStart)}ms${entryRes?.retried ? ' (세션 갱신 후 재시도)' : ''}`)
    setIsImpersonating(imp)
    setUser(profile)
    setClassInfo(profile.classes)

    // 🆕 step453: 초기화된 계정은 닫기 불가 설정 모달(새 비번+이메일) 우선 — step161 모달과 배타
    if (profile.must_setup_at && !imp) {
      setMustSetup(true)
    } else if (profile.must_change_password && !imp) {
      // 🆕 step161: 비번 초기화된 계정이면 변경 모달 자동 노출 (임퍼소네이션 중엔 제외)
      setMustChangePw(true)
      setShowPwModal(true)
    }

    // 🆕 step505: 챌린지 안내 배너를 이 교사가 이미 닫았는지 복원 (교사별 키)
    try {
      if (profile?.id && localStorage.getItem('lc-challenge-intro-dismissed:' + profile.id) === '1') {
        setChallengeIntroDismissed(true)
      }
    } catch {}

    // 🆕 step163: 표준학교코드가 없는 기존 교사면 "학교 다시 선택" 배너 1회 노출
    //   (임퍼소네이션 중엔 쓰기 불가하므로 제외 / "나중에" 누르면 localStorage로 끔)
    if (!imp && profile.role === 'teacher' && !profile.school_code) {
      const dismissed = typeof window !== 'undefined' &&
        localStorage.getItem('lc-school-banner-dismissed-' + profile.id) === '1'
      setShowSchoolBanner(!dismissed)
    } else {
      setShowSchoolBanner(false)
    }

    if (profile.classes?.id) {
      // step637-B: 1라운드 병렬 — 종전 3건(학생 수·주제 수·username 5명)에 독립 조회 2건(학생 id 전원·API 키 존재)을 합침.
      //   조회별 실패는 각자 null(safe)로 끝나 다른 조회·화면에 영향 없음(종전엔 try 하나에 묶여 뒤 조회가 통째로 생략됐음).
      const safe = (p) => Promise.resolve(p).then(r => r, () => null)
      const tRound1 = performance.now()
      const [s, t, samples, studentIdsRes, keyRes] = await Promise.all([
        // step685: 학생 수·주제 수·학생 id는 재시도 1회(조건 불변). 실패는 { error }로 돌아온다(던지지 않음)
        retryOnce(() => supabase.from('profiles').select('id', { count: 'exact', head: true })
          .eq('class_id', profile.classes.id).eq('role', 'student')
          .or('is_hidden.is.null,is_hidden.eq.false')),
        retryOnce(() => supabase.from('topics').select('id', { count: 'exact', head: true }).eq('teacher_id', profile.id).is('supply_type', null)),   // step479: 공급 원본 제외(수치 왜곡 방지)
        // 🆕 안내 카드용 학생 username 일부 (최대 5명)
        safe(supabase.from('profiles').select('username').eq('class_id', profile.classes.id).eq('role', 'student')
          .or('is_hidden.is.null,is_hidden.eq.false').limit(5)),
        // 학생 id 전원(셋업 체크리스트 학생 수 + 아래 2라운드 in 절 재료)
        retryOnce(() => supabase.from('profiles')
          .select('id').eq('class_id', profile.classes.id).eq('role', 'student')
          .or('is_hidden.is.null,is_hidden.eq.false')),
        // 🆕 셋업 체크리스트용 API 키 존재 여부 (값은 안 가져옴 - 보안)
        // 키 서버격리(step153~): class_secrets 기준 (교사는 RLS로 본인 학급 조회 가능)
        safe(supabase.from('class_secrets')
          .select('class_id').eq('class_id', profile.classes.id).maybeSingle()),
      ])
      console.log(`[perf] 1라운드(학생 수·주제 수·샘플·학생 id·키) 조회: ${Math.round(performance.now() - tRound1)}ms`)
      setStudentSamples(samples?.data || [])
      // 🆕 다음 걸음 카드 — 비차단(await 안 함). API키 불필요.
      //   step568: 엿보기에서도 호출(조회 전용 함수 — 화면 일치). 쓰기는 recordOnboarding 첫머리 가드가 차단.
      // step685: 조회 성공 여부. 모르는 숫자(실패)를 0으로 읽어 판정하지 않는다.
      const okRes = (r) => !!r && !r.error
      const sOk = okRes(s) && typeof s.count === 'number', tOk = okRes(t) && typeof t.count === 'number', idsOk = okRes(studentIdsRes) && Array.isArray(studentIdsRes.data)
      let todayOk = false
      if (sOk && tOk) maybeShowNextStepCard(profile, { students: s.count, topics: t.count })
      // 🆕 step477: 전국 글쓰기 챌린지 — lazy 등록·원클릭 카드 판정 (비차단, 실패 무시)
      //   step507: adopt는 토글 무관 상시 호출(OFF면 서버가 청소만 하고 disabled 반환), 원클릭 카드는 OFF일 때만
      // step616: 발행 목록 1회 조회(비차단) — 배너 "최근 주제" 줄(엿보기 포함, 읽기 전용) + 원클릭 카드 판정에 공용.
      const supplyListPromise = fetchSupplyList(supabase)
        .then(list => { setLatestSupply(pickLatestSupply(list, profile.classes?.grade)); return list })
        .catch(e => { console.warn('전국 주제 목록 조회 실패(무시):', e?.message); return null })
      if (!imp && profile.role === 'teacher') {
        // step544: adopt 완료 후 판정 — ON 학급의 오늘 자동 등록이 반영된 뒤 참여 중(todaySupply)을 잡는다.
        //   실패해도 판정은 시도(비차단 체인). 원클릭 카드 노출 조건은 함수 내부에서 기존 그대로 유지.
        const judge = () => supplyListPromise.then(list => maybeShowSupplyCard(profile, list))
        maybeSupplyAdopt().then(judge).catch(judge)
      }
      // 신고된 제출물 수 (우리 학급 학생들의 것만, 숨김 제외)
      let reportCount = 0
      // 오늘 API 호출 추정량 (오늘 제출 수 × 2)
      let todayApiCalls = 0
      let todaySubmissions = 0  // 🆕 step315: 오늘 제출 수(새 쿼리 없이 subCount 재사용)

      const studentIds = idsOk ? studentIdsRes.data : null
      // 🆕 셋업 체크리스트용 학생 수 — step685: 실패면 앞 값 유지(0으로 덮어쓰지 않음)
      if (idsOk) setStudentCountTotal(studentIds.length)

      // 🆕 셋업 체크리스트용 주제 수 — step637-B: 위 t(동일 쿼리)를 재사용, 중복 조회 제거
      if (tOk) setTopicCount(t.count)   // step685: 실패면 앞 값 유지

      // 🆕 셋업 체크리스트용 API 키 존재 여부 — step637-B: 1라운드 결과(keyRes) 사용. 조회 실패(null)면 없음으로.
      {
        const keyCheck = keyRes?.data || null
        setHasApiKey(!!keyCheck)
        // 🆕 교사 아침 브리핑: 본인 세션(비임퍼소네이션)+키 있을 때만 lazy 생성(비차단, await 안 함)
        if (!imp && !!keyCheck) maybeGenerateBriefing(profile)
      }

      // 🆕 step280: 맛보기(샘플 피드백) 노출 판정
      //   안 닫음 + 아직 실제 AI 피드백 0건(feedback_overall 존재하는 제출 없음)
      //   step568: 엿보기에서도 판정(읽기 1회 — 화면 일치). 닫기의 localStorage 기록만 엿보기 시 생략.
      const tasteDismissed = typeof window !== 'undefined' &&
        localStorage.getItem('lc-taste-feedback-dismissed:' + profile.id) === '1'
      if (tasteDismissed) setShowTaste(false)

      if (studentIds && studentIds.length > 0) {
        const ids = studentIds.map(x => x.id)

        // ※ step545: 이 PT 창은 "오늘 AI 사용량" 추정(todayApiCalls) 전용 — Gemini 무료 한도가 PT 자정 리셋이라 PT가 맞다.
        //   카드의 "오늘 N건 제출"(todaySubmissions)은 여기가 아니라 아래 KST 자정 카운트(step319)를 쓴다. 혼동 주의.
        // PT는 PST/PDT 자동 전환되므로 Intl API로 정확히 계산
        // PT 자정 = 한국 시간 오후 4시 (PDT, 3~11월) / 오후 5시 (PST, 11~3월)
        const getPTMidnightUTC = () => {
          const now = new Date()
          // 현재 PT 시간 컴포넌트 추출
          const ptFormatter = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Los_Angeles',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
            hour12: false
          })
          const parts = ptFormatter.formatToParts(now)
          const get = (type) => parts.find(p => p.type === type).value
          const ptYear = parseInt(get('year'))
          const ptMonth = parseInt(get('month'))
          const ptDay = parseInt(get('day'))
          const ptHour = parseInt(get('hour'))
          const ptMin = parseInt(get('minute'))
          const ptSec = parseInt(get('second'))

          // PT 기준으로 "오늘 00:00"이 UTC로 몇 시인지 역산
          // 현재 PT 시각과 PT 00:00의 차이를 계산
          const ptElapsedSec = ptHour * 3600 + ptMin * 60 + ptSec
          // 현재 UTC에서 ptElapsedSec만큼 빼면 PT 자정의 UTC
          return new Date(now.getTime() - ptElapsedSec * 1000)
        }

        const todayStartIso = getPTMidnightUTC().toISOString()
        // 🆕 step319: 카드용 "오늘 제출 수"는 한국(KST) 자정 기준으로 따로 카운트 (step545: todayStr 공용화 — 동작 동일)
        const kstMidnightUtc = new Date(todayStr() + 'T00:00:00+09:00').toISOString()

        // step637-B: 2라운드 병렬 — 학생 id에 의존하는 5건(맛보기 존재·신고 수·수정 요청·PT 제출 수·KST 제출 수)을 한 번에.
        //   각 쿼리 조건·limit 종전 그대로. 실패는 각자 null → 종전 try 분기와 같은 기본값(0·null·"피드백 없음").
        const tRound2 = performance.now()
        const [fbRes, repRes, reqRes, ptRes, kstRes] = await Promise.all([
          // 맛보기: 존재 여부만 — limit 1, 무거운 집계 금지(이미 닫았으면 조회 자체 생략 — 종전과 동일)
          tasteDismissed ? Promise.resolve(null) : safe(supabase.from('submissions')
            .select('id')
            .in('user_id', ids)
            .not('feedback_overall', 'is', null)
            .is('deleted_at', null)
            .limit(1)),
          safe(supabase.from('submissions')
            .select('id', { count: 'exact', head: true })
            .in('user_id', ids).eq('reported', true)
            .is('deleted_at', null)),
          // 🆕 step512→532: 미처리 수정 기회 요청 수 + 가장 최근 요청의 주제(배너 직행용) — 같은 조회 1회(실패 무시)
          //   주제가 1개뿐이든 여러 개든 목적지는 "가장 최근 요청의 주제"라 최근 1행만 받으면 충분.
          safe(supabase.from('submissions')
            .select('topic_id', { count: 'exact' })
            .in('user_id', ids)
            .not('rewrite_requested_at', 'is', null)
            .or('extra_rewrite_allowed.is.null,extra_rewrite_allowed.eq.false')
            .is('deleted_at', null)
            .order('rewrite_requested_at', { ascending: false })
            .limit(1)),
          safe(supabase.from('submissions')
            .select('id', { count: 'exact', head: true })
            .in('user_id', ids)
            .gte('created_at', todayStartIso)
            .is('deleted_at', null)),
          retryOnce(() => supabase.from('submissions')   // step685: 카드의 오늘 제출 수는 재시도 1회(조건 불변)
            .select('id', { count: 'exact', head: true })
            .in('user_id', ids)
            .gte('created_at', kstMidnightUtc)
            .is('deleted_at', null)),
        ])
        console.log(`[perf] 2라운드(맛보기·신고·수정 요청·오늘 제출 2) 조회: ${Math.round(performance.now() - tRound2)}ms`)

        if (!tasteDismissed) setShowTaste(!(fbRes?.data && fbRes.data.length > 0))
        reportCount = repRes?.count || 0
        if (reqRes) {
          setRewriteRequestCount(reqRes.count || 0)
          setRewriteRequestTopicId(reqRes.data?.[0]?.topic_id || null)
        }
        // 각 제출 = 채점(1) + 예시 생성(1) = 약 2회 호출 (Gemini 한도 추정 — PT 자정 기준 유지)
        todayApiCalls = (ptRes?.count || 0) * 2
        todayOk = okRes(kstRes) && typeof kstRes.count === 'number'   // step685
        todaySubmissions = todayOk ? kstRes.count : 0
      } else if (idsOk) {
        todayOk = true   // step685: 학생 0명이 확인됨 → 오늘 제출 0건도 확인된 값
        if (!tasteDismissed) setShowTaste(true)   // 학생 0명 = 피드백 본 적 없음(종전 seenFeedback=false 경로)
      }
      // step685: 실패한 숫자는 앞 값을 유지한다(0으로 덮어쓰지 않음). 신고 수·AI 사용량은 종전 그대로.
      setStats(prev => ({
        students: sOk ? s.count : prev.students,
        topics: tOk ? t.count : prev.topics,
        reports: reportCount, todayApiCalls,
        todaySubmissions: todayOk ? todaySubmissions : prev.todaySubmissions,
      }))
      setKnown(prev => ({ students: prev.students || (sOk && idsOk), topics: prev.topics || tOk, today: prev.today || todayOk }))
      setHomeFail({ students: !(sOk && idsOk), topics: !tOk, today: !todayOk })
    } else {
      // step685: 학급이 아직 없으면 조회할 것이 없다 → 0이 확인된 값(첫 설정 안내가 종전처럼 뜬다)
      setKnown({ students: true, topics: true, today: true })
      setHomeFail({ students: false, topics: false, today: false })
    }
    console.log(`[perf] 교사 진입 총계: ${Math.round(performance.now() - tStart)}ms`)
    setLoading(false)
  }

  const logout = async () => {
    // 임퍼소네이션 중에는 로그아웃 대신 관리자 페이지로 (실제 로그아웃 방지)
    if (isImpersonating) { router.push('/admin'); return }
    await supabase.auth.signOut({ scope: 'local' }); router.push('/')
  }

  const regenerateClassCode = async () => {
    if (!classInfo) return
    if (!confirm(`학급 가입 코드를 재발급할까요?\n\n현재: ${classInfo.code}\n\n⚠️ 재발급하면 기존 코드는 사용할 수 없어요. 학생들에게 새 코드를 알려야 해요!`)) return
    
    try {
      // step149 RLS: 타 학급 코드는 안 보이므로 중복확인은 서버 라우트로
      let newCode, attempts = 0
      while (attempts < 10) {
        newCode = String(Math.floor(1000 + Math.random() * 9000))
        const dupRes = await fetch('/api/class-lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkCode: newCode })
        })
        const { exists } = await dupRes.json()
        if (!exists) break
        attempts++
      }
      
      const { error } = await supabase.from('classes').update({ code: newCode }).eq('id', classInfo.id)
      if (error) throw error
      
      setClassInfo({ ...classInfo, code: newCode })
      alert(`✅ 새 학급 코드: ${newCode}\n\n학생들에게 새 코드를 알려주세요!`)
    } catch(e) {
      alert('재발급 실패: ' + e.message)
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="text-gray-500">로딩 중...</div></div>

  // 현재 시즌 기준 한국 리셋 시간 계산 (PT 자정 = 한국 오후 4시 PDT / 오후 5시 PST)
  // Intl API로 자동 계산하므로 매년 서머타임 전환 자동 반영
  const getKoreanResetTime = () => {
    // 오늘 PT 00:00이 한국 시간으로 몇 시인지
    const now = new Date()
    const ptFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    })
    const parts = ptFormatter.formatToParts(now)
    const ptHour = parseInt(parts.find(p => p.type === 'hour').value)
    const ptMin = parseInt(parts.find(p => p.type === 'minute').value)
    const ptSec = parseInt(parts.find(p => p.type === 'second').value)
    const ptElapsedSec = ptHour * 3600 + ptMin * 60 + ptSec
    const ptMidnightUtc = new Date(now.getTime() - ptElapsedSec * 1000)
    // 한국 시간으로 표시
    const kFormatter = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false
    })
    const kr = kFormatter.format(ptMidnightUtc) // "16:00" or "17:00"
    const [h] = kr.split(':')
    return `오후 ${parseInt(h) - 12}시`
  }

  // 🆕 step315: 신규/정착 판정 (SetupChecklist 5단계 done 조건과 동일)
  const setupDone =
    !!classInfo &&
    hasApiKey &&
    studentCountTotal > 0 &&
    topicCount > 0 &&
    !!(classInfo?.login_hint_enabled && classInfo?.login_username_prefix)

  // 🆕 step568: 엿보기 표식 — 화면 일치 모드로 새로 보이게 된 온보딩 UI 상단에 공통 삽입(엿보기 중에만)
  const peekNote = isImpersonating ? (
    <div className="text-[11px] text-gray-400 mb-1">👁 엿보기 표시 — 조작해도 기록되지 않아요</div>
  ) : null

  // 🆕 step335: 순서 재배치용 — 심의/동의 배너·메뉴 grid만 const로 추출(내부 로직·props 불변). setupDone에 따라 위치만 다름.
  const bannersBlock = (
    <div className="grid sm:grid-cols-2 gap-3">
      {/* ① 학교운영위 심의 */}
      <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <button type="button" onClick={() => setOpenGuide(openGuide === 'simui' ? null : 'simui')}
          className="w-full text-left flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-gray-800">🏛️ 학교운영위원회 심의가 궁금하신가요?</span>
          <span className="text-xs text-gray-400 flex-shrink-0">{openGuide === 'simui' ? '▲' : 'ⓘ'}</span>
        </button>
        <div className={`${openGuide === 'simui' ? 'block' : 'hidden'} sm:group-hover:block mt-2 text-xs text-gray-600 leading-relaxed`}>
          학급에서 선생님 재량으로 쓰는 건 심의 대상이 아니에요. 학교운영위원회 심의는 학교가 이 도구를 정규 교육과정 교재로 공식 채택할 때만 해당돼요. 다만 학교마다 기준이 조금 다를 수 있으니, 걱정되면 소속 학교에 한번 확인해 보세요.
        </div>
      </div>
      {/* ② 학부모 동의 (+ 액션 2개) */}
      <div className="group relative bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <button type="button" onClick={() => setOpenGuide(openGuide === 'consent' ? null : 'consent')}
          className="w-full text-left flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-gray-800">👨‍👩‍👧 학부모 동의가 궁금하신가요?</span>
          <span className="text-xs text-gray-400 flex-shrink-0">{openGuide === 'consent' ? '▲' : 'ⓘ'}</span>
        </button>
        <div className={`${openGuide === 'consent' ? 'block' : 'hidden'} sm:group-hover:block mt-2 text-xs text-gray-600 leading-relaxed space-y-2`}>
          <p>학부모 동의는 선택이에요. 안 받으셔도 모든 기능을 그대로 쓸 수 있어요. 다만 학생 실명을 쓰시려면 동의가 필요한데, 만 14세 미만은 개인정보보호법 때문이에요. 동의 전까지는 닉네임으로 운영되고, 동의를 받으면 실명으로 바뀌어요. 학급 명렬표(나이스)로 등록하는 것도 안전해요. 실명은 선생님 화면에만 보이고 외부로 나가지 않아요.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href={withImpersonation("/teacher/students?mode=register")} className="text-xs bg-primary text-white px-3 py-1.5 rounded-lg font-medium hover:bg-primary-dark">📋 학생 등록하러 가기</Link>
            <Link href={withImpersonation("/teacher/students/consent")} className="text-xs bg-white border border-primary text-primary px-3 py-1.5 rounded-lg font-medium hover:bg-primary-light">✍️ 학부모 온라인 동의서 받기</Link>
          </div>
        </div>
      </div>
    </div>
  )

  const menuGrid = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <Link href={withImpersonation("/teacher/topics")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📚</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">주제 관리</h3>
          <p className="text-xs text-gray-500">오늘의 글쓰기 주제 등록</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/students")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">👥</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">학생 관리</h3>
          <p className="text-xs text-gray-500">학급 명렬표 일괄 등록 · 학부모 동의 관리</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/status")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📋</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">제출 현황</h3>
          <p className="text-xs text-gray-500">오늘 누가 냈는지 한눈에</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/submissions")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📝</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">학생 글 보기</h3>
          <p className="text-xs text-gray-500">주제별 학생 글 + 피드백</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/student-growth")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📊</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">학생 성장 그래프</h3>
          <p className="text-xs text-gray-500">학급/학생별 점수 추이</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/ranking")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">🏆</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">우리 반 랭킹</h3>
          <p className="text-xs text-gray-500">평균 점수·제출 수·성장도 순위</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/record")} className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📝</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">생기부 평어 도우미</h3>
          <p className="text-xs text-gray-500">학생 글 기반 평어 초안 생성</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/feedback-reports")} className={`lg:hidden bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border ${
        stats.reports > 0 ? 'border-amber-300 ring-2 ring-amber-200' : 'border-gray-100'
      } relative flex items-center gap-3`}>
        <div className="text-2xl flex-shrink-0">🚨</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">피드백 신고함
            {stats.reports > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {stats.reports}
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-500">학생이 신고한 AI 피드백</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/grammar-backfill")} className="lg:hidden bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📝</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">맞춤법 일괄 적용</h3>
          <p className="text-xs text-gray-500">과거 글에 빨간 밑줄 추가</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/trash")} className="lg:hidden bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">🗑️</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">쓰레기통</h3>
          <p className="text-xs text-gray-500">삭제한 글 복원 / 영구 삭제</p>
        </div>
      </Link>
      <Link href={withImpersonation("/teacher/help")} className="lg:hidden bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3">
        <div className="text-2xl flex-shrink-0">📖</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">도움말 / FAQ</h3>
          <p className="text-xs text-gray-500">사용 방법 + 문제 해결</p>
        </div>
      </Link>
      {/* step630: 운영자에게 쪽지 — 헤더 "💬 의견"과 같은 FeedbackModal(feedback 테이블) 재사용. 엿보기는 assertWritable이 막음(쪽지가 admin id로 저장되는 것 방지). */}
      <button type="button"
        onClick={() => { if (!assertWritable()) return; setShowFeedback(true) }}
        className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-gray-100 flex items-center gap-3 text-left">
        <div className="text-2xl flex-shrink-0">✉️</div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm">운영자에게 쪽지</h3>
          <p className="text-xs text-gray-500">궁금한 점, 불편한 점 바로 전달</p>
        </div>
      </button>
    </div>
  )

  return (
    <>
      <Head><title>선생님 화면 - 다온클래스</title></Head>
      <div className="min-h-screen bg-gray-50">
        {isImpersonating && <ImpersonationBanner targetName={user.realname} targetSchool={user.school} />}
        <Header user={user} onLogout={logout} />
        <CongestionBanner />
        {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} replyHint />}
        <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
          {/* 🆕 step161: 비번 초기화된 계정 — 변경 강하게 유도 */}
          {mustChangePw && !showPwModal && (
            <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm text-red-900 font-medium">
                🔐 임시 비밀번호(123456)로 로그인했어요. 보안을 위해 비밀번호를 꼭 바꿔주세요.
              </p>
              <button onClick={() => setShowPwModal(true)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 flex-shrink-0">
                지금 변경하기
              </button>
            </div>
          )}
          {/* 🆕 step205-C: 내 의견에 달린 운영자 답변 알림 (안 읽은 게 있거나 펼친 상태일 때) */}
          {!isImpersonating && replyNotifs.length > 0 && (replyNotifs.some(r => !r.reply_read_at) || showReplies) && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold text-blue-900">
                  💬 보내주신 의견에 답변이 도착했어요
                  {(() => {
                    const n = replyNotifs.filter(r => !r.reply_read_at).length
                    return n > 0 ? <span className="ml-1 text-blue-700">({n}건)</span> : null
                  })()}
                </p>
                {!showReplies ? (
                  <button onClick={() => { setShowReplies(true); markRepliesRead() }}
                    className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 flex-shrink-0">
                    답변 보기
                  </button>
                ) : (
                  <button onClick={() => setShowReplies(false)}
                    className="text-xs text-blue-700 underline flex-shrink-0">접기</button>
                )}
              </div>
              {showReplies && (
                <div className="mt-3 space-y-3">
                  {replyNotifs.map(r => (
                    <div key={r.id} className="bg-white rounded-lg p-3 border border-blue-100">
                      <p className="text-xs text-gray-500 mb-1">내 의견</p>
                      <p className="text-sm text-gray-700 whitespace-pre-wrap mb-2">{r.content}</p>
                      <p className="text-xs text-blue-700 font-medium mb-1">
                        💬 운영자 답변{r.replied_at && <span className="text-gray-400 font-normal ml-1">· {toKST(r.replied_at)}</span>}
                      </p>
                      <p className="text-sm text-blue-900 whitespace-pre-wrap bg-blue-50 rounded p-2">{r.reply_text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 🆕 step512→532: 수정 기회 요청 알림 1줄 — 가장 최근 요청 주제의 학생 목록으로 직행(submissions ?topic= 자동 진입) */}
          {rewriteRequestCount > 0 && (
            <Link href={withImpersonation('/teacher/submissions' + (rewriteRequestTopicId ? `?topic=${rewriteRequestTopicId}` : ''))}
              className="block bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-900 font-medium hover:bg-amber-100 transition">
              ✋ 수정 기회 요청 {rewriteRequestCount}건 — 확인하기 →
            </Link>
          )}

          {/* 🆕 step552: 학생 0명 재방문 배너 — 깔때기 병목(학생 등록 11%) 대응. 닫으면 그날 하루 숨김, 다음 날(KST) 재표시.
              스타일은 step512 요청 배너 관행(amber 1줄) 통일. 배너 전면 우선순위 정리는 §13 백로그 별도. */}
          {/* step568: 엿보기에도 표시(화면 일치) — 닫기는 dismissNoStudentsBanner가 엿보기 시 저장 생략 */}
          {/* step685: 숫자를 못 불러왔으면 무엇을 못 불러왔는지 한 줄과 [다시 시도] */}
          {!loading && classInfo && (homeFail.students || homeFail.topics || homeFail.today) && (
            <LoadFailNotice
              text={`${[homeFail.students && '학생 수', homeFail.topics && '주제 수', homeFail.today && '오늘 제출 수'].filter(Boolean).join(', ')}를 불러오지 못했어요. 다시 시도해 주세요.`}
              onRetry={() => { setLoading(true); checkAuth() }} />
          )}
          {!loading && known.students && studentCountTotal === 0 && !noStudentsBannerHiddenToday && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center gap-3 flex-wrap">
              {peekNote && <div className="w-full">{peekNote}</div>}
              <p className="text-sm text-amber-900 font-medium flex-1 min-w-0">
                👋 아직 학생이 없어요 — 명렬표를 올리면 1분 만에 시작할 수 있어요
              </p>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Link href={withImpersonation('/teacher/students?mode=register')}
                  className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-semibold hover:bg-amber-700">
                  📋 명렬표 올리러 가기
                </Link>
                <button onClick={dismissNoStudentsBanner} aria-label="오늘 하루 닫기"
                  className="text-amber-400 hover:text-amber-700 text-lg leading-none">✕</button>
              </div>
            </div>
          )}

          {/* 🆕 step505: 챌린지 신기능 안내 배너 — 교사별 1회 닫기, 자동 받기 켠 학급 미노출, 노출 중엔 원클릭 카드 숨김 */}
          {/* 신규(가치 체감 전)에게 유료·챌린지 노출 제외 — step564. !loading은 step552 배너의 깜빡임 방지 관행 */}
          {/* step568: 엿보기에도 표시(화면 일치) — 닫기의 localStorage 저장만 엿보기 시 생략 */}
          {(() => {
            const showChallengeIntro = user?.role === 'teacher' &&
              !challengeIntroDismissed && classInfo && !classInfo.auto_supply_enabled &&
              !loading && studentCountTotal > 0
            const dismissChallengeIntro = () => {
              setChallengeIntroDismissed(true)
              try { if (user?.id && !isImpersonating) localStorage.setItem('lc-challenge-intro-dismissed:' + user.id, '1') } catch {}
            }
            if (!showChallengeIntro) return null
            return (
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5">
                {peekNote}
                {/* step616: 제목 "새 기능" 제거 + 최근 주제 1줄(없으면 생략) + 설명 교체 — 조건·동작·계측 불변 */}
                <h3 className="font-bold text-sky-900">🌏 전국 글쓰기 챌린지</h3>
                {latestSupply && (
                  <p className="text-sm text-sky-900 mt-1">
                    최근 주제: &lsquo;{latestSupply.title}&rsquo; ({shortMd(latestSupply.publishedYmd)})
                  </p>
                )}
                {/* step617: 좋은 점 2줄 앞세우기(각 한 줄) + 지난 주제 안내는 회색 작은 글씨 — 문구만 */}
                <div className="text-sm text-sky-800/90 mt-1 leading-relaxed space-y-0.5">
                  <p>✅ 주제를 직접 만들지 않아도 돼요. 새 주제가 나오면 우리 반 주제 목록에 자동으로 들어와요.</p>
                  <p>✅ 아이들이 다른 학교 친구들의 잘 쓴 글을 읽어볼 수 있어요 (닉네임으로 소개돼요).</p>
                  <p className="text-xs text-gray-500">지난 주제는 주제 관리에서 언제든 가져다 쓸 수 있어요.</p>
                </div>
                <div className="flex gap-2 mt-3">
                  <button onClick={enableAutoSupplyFromBanner} disabled={supplyJoining}
                    className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-semibold hover:bg-sky-700 disabled:opacity-50">
                    {supplyJoining ? '처리 중...' : '🔔 새 주제 자동으로 받기'}
                  </button>
                  <button onClick={dismissChallengeIntro}
                    className="px-4 py-2 bg-white border border-sky-300 text-sky-800 rounded-lg text-sm hover:bg-sky-100">
                    나중에
                  </button>
                </div>
              </div>
            )
          })()}

          {/* 🆕 step477: 전국 글쓰기 챌린지 원클릭 카드 — 자동 받기 OFF 교사에게, 오늘 발행분 미참여일 때 (step505: 안내 배너와 동시 노출 금지) */}
          {!isImpersonating && supplyCard && !(user?.role === 'teacher' && !challengeIntroDismissed && classInfo && !classInfo.auto_supply_enabled) && (
            <div className="bg-white border-2 border-sky-200 rounded-2xl p-5">
              {supplyCard.joined ? (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <p className="text-sm font-semibold text-sky-900">✅ 우리 반 주제로 등록했어요. 학생들이 오늘 바로 쓸 수 있어요.</p>
                  <div className="flex gap-2 flex-shrink-0">
                    {/* step544: 교사용 전국 랭킹 진입점(원클릭 참여 직후) */}
                    <button onClick={() => setShowcaseSid(supplyCard.id)}
                      className="px-3 py-1.5 bg-white border border-sky-300 text-sky-800 rounded-lg text-xs font-semibold hover:bg-sky-100">
                      🏆 전국 랭킹 보기
                    </button>
                    <Link href={withImpersonation('/teacher/topics')}
                      className="px-3 py-1.5 bg-sky-600 text-white rounded-lg text-xs font-semibold hover:bg-sky-700">
                      주제 관리로 가기
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="font-bold text-sky-900">🌏 오늘의 전국 글쓰기 챌린지: {supplyCard.title}</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    전국 학생들이 오늘 함께 쓰는 챌린지 주제예요. 자동 받기를 켜두면 새 주제가 나오는 날 자동으로 등록돼요.
                  </p>
                  <button onClick={joinSupplyTopic} disabled={supplyJoining}
                    className="mt-3 px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-semibold hover:bg-sky-700 disabled:opacity-50">
                    {supplyJoining ? '등록 중...' : '우리 반도 참여하기'}
                  </button>
                </>
              )}
            </div>
          )}

          {/* 🆕 step544: 참여 중 학급용 슬림 진입점 — 원클릭 카드가 없을 때(자동 ON·이미 참여 OFF)만 */}
          {!isImpersonating && !supplyCard && todaySupply && (
            <div className="bg-white border border-sky-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm font-semibold text-sky-900 min-w-0 truncate">
                🌏 오늘의 전국 글쓰기 챌린지 진행 중 — {todaySupply.title}
              </p>
              <button onClick={() => setShowcaseSid(todaySupply.id)}
                className="px-3 py-1.5 bg-white border border-sky-300 text-sky-800 rounded-lg text-xs font-semibold hover:bg-sky-100 flex-shrink-0">
                🏆 전국 랭킹 보기
              </button>
            </div>
          )}

          <div className="flex items-start justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xl font-bold">{user.realname} 선생님 환영합니다!</h2>
              <p className="text-sm text-gray-600 mt-1">
                {user.role === 'admin' ? '👑 관리자' : '👩‍🏫 담임 교사'}
                {user.school && <span className="ml-2 text-gray-500">· {user.school}</span>}
              </p>
              <div className="flex gap-2 mt-2">
                {!isImpersonating && (
                  <>
                    <button onClick={() => setShowProfileModal(true)} className="text-xs text-gray-600 hover:text-primary px-3 py-1 rounded-full border border-gray-200">
                      ✏️ 내 정보 수정
                    </button>
                    <button onClick={() => setShowPwModal(true)} className="text-xs text-gray-600 hover:text-primary px-3 py-1 rounded-full border border-gray-200">
                      🔐 비밀번호 변경
                    </button>
                  </>
                )}
              </div>
            </div>
            {user.role === 'admin' && (
              <Link href="/admin" className="text-sm bg-purple-100 text-purple-700 px-4 py-2 rounded-lg font-medium hover:bg-purple-200">
                🛡️ 관리자 모드
              </Link>
            )}
          </div>

          {/* 🆕 첫 셋업 체크리스트 (신규 선생님 안내 — 정착이면 숨김). step566: 미완료자의 홈 주인공 — 환영 바로 아래로 이동
              step568: 엿보기에도 표시(화면 일치) — readOnly로 닫기 저장만 생략 */}
          {/* step685: 학생 수·주제 수를 아직 모르면 첫 설정 안내를 띄우지 않는다(0으로 읽어 처음 단계로 돌아가 보이는 것 방지) */}
          {!setupDone && known.students && known.topics && (
            <SetupChecklist
              classInfo={classInfo}
              teacherId={user?.id}
              hasApiKey={hasApiKey}
              studentCount={studentCountTotal}
              topicCount={topicCount}
              hasLoginHint={!!(classInfo?.login_hint_enabled && classInfo?.login_username_prefix)}
              onScrollToApi={scrollToApiKey}
              onScrollToLoginHint={scrollToLoginHint}
              readOnly={isImpersonating}
            />
          )}

          {/* 🆕 다음 걸음 카드(review만 인라인 배너 — '부탁'이라 모달 반감 방지. 막힌 3종은 하단 모달)
              step581: good 응답 후 사전 신청 이어묻기('ask') 제거 — 바로 감사 문구('thanks')로 */}
          {/* step568: 엿보기에도 표시(화면 일치) — recordOnboarding이 엿보기 시 기록 없이 종료 */}
          {nextStepCard === 'review' && (
            <div className="relative bg-white border-2 border-indigo-200 rounded-2xl p-5">
              {peekNote}
              {reviewFollowup === 'thanks' ? (
                <p className="text-sm font-semibold text-indigo-900">🙏 감사해요! 남겨주신 의견이 큰 힘이 돼요.</p>
              ) : (
                <>
                  <button onClick={() => recordOnboarding('review', 'dismissed')} aria-label="닫기"
                    className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 transition text-lg leading-none">✕</button>
                  <h3 className="font-bold text-indigo-900 pr-6">💬 다온클래스, 써보니 어떠세요?</h3>
                  <p className="text-sm text-gray-600 mt-1">벌써 여러 번 수업하셨어요. 선생님 의견이 큰 힘이 돼요.</p>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {[['good', '😀 좋아요'], ['soso', '🙂 보통이에요'], ['bad', '😐 아쉬워요']].map(([v, label]) => (
                      <button key={v} onClick={() => setReviewPick(v)}
                        className={`text-sm px-3.5 py-2 rounded-xl border-2 transition ${reviewPick === v
                          ? 'border-indigo-400 bg-indigo-50 font-semibold'
                          : 'border-gray-200 hover:bg-gray-50'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {reviewPick && (
                    <div className="flex gap-2 mt-3">
                      <input type="text" value={reviewComment} onChange={e => setReviewComment(e.target.value)}
                        placeholder="한 줄 의견 (선택)" maxLength={200}
                        className="flex-1 text-sm border border-gray-200 rounded-xl px-3 py-2" />
                      <button onClick={() => {
                          const comment = reviewComment.trim()
                          if (reviewPick === 'good') {
                            recordOnboarding('review', 'good', comment, true)   // 카드 유지한 채 기록
                            setReviewFollowup('thanks')                         // step581: 이어묻기 없이 바로 감사
                            setTimeout(() => setNextStepCard(null), 2500)
                          } else {
                            recordOnboarding('review', reviewPick, comment)     // soso/bad: 후속 없이 닫힘
                          }
                        }}
                        className="text-sm bg-indigo-600 text-white font-semibold px-4 py-2 rounded-xl hover:bg-indigo-700 transition shrink-0">
                        보내기
                      </button>
                    </div>
                  )}
                  {reviewPick && (
                    <p className="text-[11px] text-gray-400 mt-1.5">남겨주신 소감은 학교·성함을 가린 익명으로 서비스 소개에 인용될 수 있어요</p>
                  )}
                </>
              )}
            </div>
          )}

          {/* 심의/동의 배너 (원래 위치: 학급 카드 위, 항상 표시) */}
          {bannersBlock}

          {/* 🆕 step386: 복구용 이메일 등록 배너 (합성 이메일 교사에게만, 등록 기능은 내 정보 수정에) */}
          {/* 🆕 step453: 강제 모달 대상(must_setup_at)은 배너 생략(중복 방지). 닫기=7일 뒤 재노출 */}
          {user?.role === 'teacher' && !isImpersonating && recoveryEmailMissing && !recoveryBannerHidden && !mustSetup && (
            <div className="relative bg-blue-50 border border-blue-200 rounded-2xl p-4">
              <button onClick={dismissRecoveryBanner} aria-label="닫기"
                className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 transition text-lg leading-none">✕</button>
              <p className="text-sm text-blue-900 break-keep pr-6 mb-2">
                📧 이메일을 등록하면 비밀번호를 잊어도 스스로 바로 재설정할 수 있어요.
              </p>
              <button onClick={() => setShowProfileModal(true)}
                className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-blue-700 transition">
                1분 만에 등록하기
              </button>
            </div>
          )}

          {/* step581: 유료 사전 신청 카드(step380·382·564) 제거 — 공과금형 전환, 제품 내 수익화 메시지 0.
              preorders 데이터·admin 명단은 보존. 이미 응답한 교사 '가장 좋은 조건 우선 안내' 약속은 유료화 공지 시 이행. */}

          {/* 학급 정보 카드 */}
          {classInfo && (
            <div className="bg-primary-light border-2 border-primary rounded-2xl p-5">
              <div className="text-xs text-primary-dark font-semibold mb-1">📋 우리 학급</div>
              <div className="text-2xl font-bold text-primary-dark mb-3">{classInfo.name}</div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs text-primary-dark mb-1">학생 가입 코드</div>
                  <div className="text-3xl font-mono font-bold tracking-widest text-primary-dark">{classInfo.code}</div>
                </div>
                <div className="text-right text-sm">
                  <div className="text-primary-dark">학생 <strong>{known.students ? stats.students : '–'}</strong>명</div>
                  <div className="text-primary-dark">주제 <strong>{known.topics ? stats.topics : '–'}</strong>개</div>
                </div>
              </div>
              {/* 🆕 step345: 학년 미설정 유도 — 학년 평균 비교(성장 그래프)를 보려면 학년 필요 */}
              {!classInfo.grade && (
                <button onClick={() => togglePanel('settings')}
                  className="mt-3 w-full text-left text-xs text-primary-dark bg-white/60 hover:bg-white rounded-lg px-3 py-2">
                  🎓 학년을 설정하면 학년 평균 비교를 볼 수 있어요. <span className="underline font-medium">학급 설정에서 입력</span>
                </button>
              )}
              <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
                <p className="text-xs text-gray-700">👇 아래 학생 안내 카드에 QR · 로그인 방법이 함께 있어요</p>
                <div className="flex gap-2">
                  {!isImpersonating && (
                    <button onClick={regenerateClassCode}
                      className="text-xs bg-white border border-primary text-primary px-3 py-1 rounded-full hover:bg-primary-light">
                      🔄 코드 재발급
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 🆕 step315: 정착 교사용 오늘 현황 카드 (신규 쿼리 없이 stats 재사용) */}
          {setupDone && (
            <div className="bg-white border-2 border-primary rounded-2xl p-5">
              <div className="text-xs text-primary-dark font-semibold mb-1">📅 오늘 우리 반</div>
              {!known.today ? (
                <p className="text-sm text-gray-700 mt-1">오늘 제출 수를 불러오지 못했어요. 다시 시도해 주세요.</p>
              ) : stats.todaySubmissions === 0 ? (
                <p className="text-sm text-gray-700 mt-1">아직 오늘 제출이 없어요. 학생들에게 오늘 주제를 안내해 보세요.</p>
              ) : (
                <>
                  {/* step553: 숫자 줄 클릭 → 오늘 제출 학생 미리보기(최근 5명) 펼침 */}
                  <button onClick={toggleTodayPreview}
                    className="text-base font-bold text-gray-900 mt-1 text-left hover:text-primary-dark transition">
                    오늘 {stats.todaySubmissions}건 제출 · 학생 {stats.students}명
                    <span className="ml-1.5 text-xs font-normal text-gray-400">{todayPreviewOpen ? '▲ 접기' : '▼ 누가 냈는지 보기'}</span>
                  </button>
                  {todayPreviewOpen && (
                    <div className="mt-2 space-y-1">
                      {(!todayPreview || todayPreview.loading) ? (
                        <p className="text-xs text-gray-400 py-1">불러오는 중...</p>
                      ) : todayPreview.rows.length === 0 ? (
                        <p className="text-xs text-gray-400 py-1">목록을 불러오지 못했어요. 제출 현황에서 확인해 주세요.</p>
                      ) : (
                        <>
                          {todayPreview.rows.slice(0, 5).map(row => {
                            const t = todayPreview.multiTopic ? (todayPreview.titleById[row.topic_id] || '') : ''
                            const shortTitle = t ? `「${t.length > 8 ? t.slice(0, 8) + '…' : t}」` : ''
                            return (
                              <Link key={row.id}
                                href={withImpersonation(`/teacher/submissions?topic=${row.topic_id}&student=${row.user_id}`)}
                                className="flex items-center gap-2 text-sm bg-gray-50 hover:bg-primary-light rounded-lg px-2.5 py-1.5 transition">
                                <span className="font-medium text-gray-800 min-w-0 truncate">
                                  {displayStudentName(row.profile)}
                                  {shortTitle && <span className="ml-1 text-xs font-normal text-gray-500">{shortTitle}</span>}
                                </span>
                                <span className="ml-auto text-xs text-gray-400 flex-shrink-0">{previewTime(row.created_at)}</span>
                                <span className="text-xs font-semibold text-primary flex-shrink-0">
                                  {row.total_score != null ? `${row.total_score}점` : noScoreLabel(row, '채점 중')}
                                  {(row.attempt || 1) > 1 && <span className="font-normal text-gray-500"> (다시 쓰기)</span>}
                                </span>
                              </Link>
                            )
                          })}
                          {todayPreview.rows.length > 5 && (
                            <Link href={withImpersonation('/teacher/status')}
                              className="block text-xs text-primary font-medium px-2.5 py-1 hover:underline">
                              외 {todayPreview.rows.length - 5}명 · 오늘 제출 전체 보기 →
                            </Link>
                          )}
                          {/* 📚 step655: ON 학급 — 오늘 주제에서 지금 반 친구들에게 보이는 글 수 + 학생 글 보기 직행 */}
                          {classInfo?.peer_share_enabled && todayPreview.peerShown && (
                            <Link href={withImpersonation(todayPreview.peerShown.multi ? '/teacher/submissions' : `/teacher/submissions?topic=${todayPreview.peerShown.topicId}`)}
                              className="block text-xs text-emerald-700 font-medium px-2.5 py-1 hover:underline">
                              📚 친구들에게 보이는 글 {todayPreview.peerShown.total}편 → 학생 글 보기
                            </Link>
                          )}
                          {/* 📚 step620: 글 모음 안내 한 줄 — OFF 학급만 */}
                          {!classInfo?.peer_share_enabled && (
                            <Link href={withImpersonation('/teacher/submissions')}
                              className="block text-xs text-emerald-700 font-medium px-2.5 py-1 hover:underline">
                              📚 잘 쓴 글을 반 친구들에게 보여줄 수 있어요 → 학생 글 보기
                            </Link>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
              {stats.reports > 0 && (
                <p className="text-sm font-semibold text-rose-600 mt-2">🚨 신고된 피드백 {stats.reports}건 확인이 필요해요</p>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <Link href={withImpersonation('/teacher/status')} className="text-sm bg-primary text-white px-3 py-1.5 rounded-lg font-medium hover:bg-primary-dark">제출 현황 보기</Link>
                <Link href={withImpersonation('/teacher/submissions')} className="text-sm bg-white border border-primary text-primary px-3 py-1.5 rounded-lg font-medium hover:bg-primary-light">학생 글 보기</Link>
                {known.today && stats.todaySubmissions === 0 && (
                  <Link href={withImpersonation('/teacher/topics')} className="text-sm bg-white border border-primary text-primary px-3 py-1.5 rounded-lg font-medium hover:bg-primary-light">주제 관리</Link>
                )}
              </div>
            </div>
          )}

          {/* 🆕 step280: 신규 교사용 맛보기 — 실제 피드백을 한 번도 못 본 교사에게만(설정 전 가치 체감) */}
          {/* step281: 점선 프레임 + "예시" 뱃지로 실제 데이터 카드와 시각적으로 명확히 구분 */}
          {/* step568: 엿보기에도 표시(화면 일치) — 닫기는 dismissTaste가 엿보기 시 저장 생략 */}
          {showTaste && (
            <div className="rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/60 p-3 sm:p-4 space-y-2">
              {peekNote}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full">
                  👀 예시 미리보기
                </span>
                <button onClick={dismissTaste}
                  className="text-xs text-gray-500 hover:bg-white/70 px-2 py-1 rounded flex-shrink-0">
                  ✖ 닫기
                </button>
              </div>
              <p className="text-xs text-violet-800/80">학생이 글을 쓰면 이런 피드백이 자동으로 달려요. (아래는 예시예요)</p>
              <StudentFeedbackCard
                sub={SAMPLE_TASTE.sub}
                topic={SAMPLE_TASTE.topic}
                headerLabel="📋 맛보기 — AI가 이렇게 채점·피드백해요"
              />
            </div>
          )}

          {/* 🆕 step163: 학교 다시 선택 안내 배너 (표준학교코드 없는 기존 교사) */}
          {showSchoolBanner && (
            <div className="rounded-2xl p-4 shadow-sm border bg-blue-50 border-blue-300">
              <div className="flex items-start gap-3">
                <div className="text-2xl flex-shrink-0">🏫</div>
                <div className="flex-1">
                  <h3 className="font-bold text-sm text-blue-900">학교를 공식 명칭으로 다시 선택해주세요</h3>
                  <p className="text-xs text-blue-800 mt-1">
                    아이디·비밀번호 찾기가 정확히 되려면 학교를 목록에서 한 번 골라주시면 돼요. 1분이면 끝나요!
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => setShowProfileModal(true)}
                      className="px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700">
                      지금 선택하기
                    </button>
                    <button
                      onClick={() => {
                        if (typeof window !== 'undefined' && user?.id) {
                          localStorage.setItem('lc-school-banner-dismissed-' + user.id, '1')
                        }
                        setShowSchoolBanner(false)
                      }}
                      className="px-3 py-2 border border-blue-200 text-blue-700 rounded-lg text-xs font-medium">
                      나중에
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 🆕 step290: 보조 패널 묶음 — <lg 인라인(현행 유지) / lg+ 우측 드로어(툴바로 열기) */}
          {/* step291: <lg 인라인(3개 다 보임) / lg+ 드로어(activePanel 1개만 보임). 단일 마운트, 가시성만 CSS 제어 */}
          <aside className={`space-y-5 lg:fixed lg:top-0 lg:right-0 lg:h-screen lg:w-[420px] lg:max-w-[90vw] lg:bg-white lg:shadow-xl lg:overflow-y-auto lg:z-40 lg:p-5 lg:space-y-4 lg:transition-transform ${activePanel ? 'lg:translate-x-0' : 'lg:translate-x-full'}`}>
            {/* 드로어 헤더(데스크탑만) */}
            <div className="hidden lg:flex items-center justify-between">
              <span className="text-sm font-bold text-gray-700">
                {activePanel === 'api' ? '🔑 Gemini 키' : activePanel === 'settings' ? '⚙️ 학급 설정' : '📋 학생 로그인 안내'}
              </span>
              <button onClick={() => setActivePanel(null)}
                className="text-gray-500 hover:bg-gray-100 rounded p-1 text-sm">✖ 닫기</button>
            </div>

            {/* 🆕 학생 로그인 안내 카드 (와이프 피드백: 학생이 "선생님 아이디 뭐예요?" 안 물어보게) */}
            {classInfo && (
              <div ref={loginHintRef} className={`rounded-2xl transition-all relative ${activePanel === 'login' ? 'lg:block' : 'lg:hidden'}`}>
                {guideTarget === 'loginHint' && <div className="guide-pointer">👇</div>}
                <StudentLoginInfoCard
                  classInfo={classInfo}
                  students={studentSamples}
                  isImpersonating={isImpersonating}
                  onUpdate={checkAuth}
                  openSignal={loginHintOpenSignal}
                />
              </div>
            )}

            {/* API 키 관리 (임퍼소네이션 중 가림 — 다른 선생님 키를 건드리면 안 됨) */}
            {!isImpersonating && (
              <div ref={apiKeyRef} className={`rounded-2xl transition-all relative ${activePanel === 'api' ? 'lg:block' : 'lg:hidden'}`}>
                {guideTarget === 'api' && <div className="guide-pointer">👇</div>}
                <ApiKeyManager classId={classInfo?.id} openSignal={apiOpenSignal} />
              </div>
            )}

            {/* 학급 설정 (랭킹/게시판) */}
            {classInfo && !isImpersonating && (
              <div ref={settingsRef} className={`rounded-2xl transition-all relative ${activePanel === 'settings' ? 'lg:block' : 'lg:hidden'}`}>
                <ClassSettings classInfo={classInfo} onUpdate={checkAuth} autoSupplySpotlight={settingsSpotlightSignal} />
              </div>
            )}
          </aside>

          {/* 오늘 API 사용량 (추정) */}
          {/* 사용량 카드: 진짜 한도 임박할 때만 표시
             합계 한도 약 560 RPD 기준
             - 300회 이상: 절반 이상 사용 (주황 경계)
             - 450회 이상: 80% 사용 (빨강 위험) */}
          {stats.todayApiCalls >= 300 && (() => {
            const dangerThreshold = 450
            const isDanger = stats.todayApiCalls >= dangerThreshold
            return (
              <div className={`rounded-2xl p-4 shadow-sm border ${
                isDanger ? 'bg-red-50 border-red-300' : 'bg-amber-50 border-amber-300'
              }`}>
                <div className="flex items-start gap-3">
                  <div className="text-2xl flex-shrink-0">
                    {isDanger ? '🚨' : '⚠️'}
                  </div>
                  <div className="flex-1">
                    <h3 className={`font-bold text-sm ${
                      isDanger ? 'text-red-900' : 'text-amber-900'
                    }`}>
                      오늘 AI 사용량 — 약 {stats.todayApiCalls}회
                    </h3>
                    <p className={`text-xs mt-1 ${
                      isDanger ? 'text-red-800' : 'text-amber-800'
                    }`}>
                      {isDanger
                        ? `한도에 가까워졌어요. 자정(한국 시간 ${getKoreanResetTime()})에 자동으로 리셋돼요.`
                        : '사용량이 많아지고 있어요. 자정에 리셋되니 너무 걱정 마세요.'}
                    </p>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* 메뉴 (원래 위치: 페이지 하단, 항상 표시) */}
          {menuGrid}

          {/* step581: 사전 신청 재진입 링크 제거(카드와 함께 소멸) */}
        </main>

        {/* 🆕 step291: 우측 세로 툴바 (데스크탑 lg+ 전용) — 아이콘+라벨. 모바일은 위 인라인 패널/메뉴 유지 */}
        <div className="hidden lg:flex flex-col gap-1.5 fixed right-3 top-1/2 -translate-y-1/2 z-30">
          {!isImpersonating && (
            <button onClick={() => togglePanel('api')} title="Gemini 키 등록·관리"
              className={`w-24 py-1.5 rounded-xl bg-white shadow-md border hover:bg-gray-50 flex flex-col items-center gap-0.5 ${activePanel === 'api' ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200'}`}>
              <span className="text-lg leading-none">🔑</span><span className="text-[10px] text-gray-600 text-center leading-tight">API 키 관리</span>
            </button>
          )}
          <button onClick={() => togglePanel('login')} title="학생 로그인 안내"
            className={`w-24 py-1.5 rounded-xl bg-white shadow-md border hover:bg-gray-50 flex flex-col items-center gap-0.5 ${activePanel === 'login' ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200'}`}>
            <span className="text-lg leading-none">📋</span><span className="text-[10px] text-gray-600 text-center leading-tight">학생 로그인 안내</span>
          </button>
          {!isImpersonating && (
            <button onClick={() => togglePanel('settings')} title="학급 설정"
              className={`w-24 py-1.5 rounded-xl bg-white shadow-md border hover:bg-gray-50 flex flex-col items-center gap-0.5 ${activePanel === 'settings' ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200'}`}>
              <span className="text-lg leading-none">⚙️</span><span className="text-[10px] text-gray-600 text-center leading-tight">학급 설정</span>
            </button>
          )}
          <Link href={withImpersonation("/teacher/feedback-reports")} title="피드백 신고함"
            className="relative w-24 py-1.5 rounded-xl bg-white shadow-md border border-gray-200 hover:bg-gray-50 flex flex-col items-center gap-0.5">
            <span className="text-lg leading-none">🚨</span><span className="text-[10px] text-gray-600 text-center leading-tight">오류 신고함</span>
            {stats.reports > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{stats.reports}</span>
            )}
          </Link>
          <Link href={withImpersonation("/teacher/grammar-backfill")} title="맞춤법 일괄 적용"
            className="w-24 py-1.5 rounded-xl bg-white shadow-md border border-gray-200 hover:bg-gray-50 flex flex-col items-center gap-0.5">
            <span className="text-lg leading-none">📝</span><span className="text-[10px] text-gray-600 text-center leading-tight">맞춤법 일괄 검사</span>
          </Link>
          <Link href={withImpersonation("/teacher/trash")} title="쓰레기통"
            className="w-24 py-1.5 rounded-xl bg-white shadow-md border border-gray-200 hover:bg-gray-50 flex flex-col items-center gap-0.5">
            <span className="text-lg leading-none">🗑️</span><span className="text-[10px] text-gray-600 text-center leading-tight">삭제된 글 확인</span>
          </Link>
          <Link href={withImpersonation("/teacher/help")} title="도움말 / FAQ"
            className="w-24 py-1.5 rounded-xl bg-white shadow-md border border-gray-200 hover:bg-gray-50 flex flex-col items-center gap-0.5">
            <span className="text-lg leading-none">📖</span><span className="text-[10px] text-gray-600 text-center leading-tight">도움말</span>
          </Link>
        </div>
        {/* 드로어 오버레이 (데스크탑만) */}
        {activePanel && <div className="hidden lg:block fixed inset-0 bg-black/30 z-30" onClick={() => setActivePanel(null)} />}

        {showPwModal && (
          <PasswordChangeModal
            onClose={() => setShowPwModal(false)}
            onSuccess={async () => {
              if (!mustChangePw) return
              try {
                await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id)
                setMustChangePw(false)
              } catch (e) { /* 플래그 해제 실패해도 변경은 성공 */ }
            }}
          />
        )}
        {showProfileModal && <ProfileEditModal user={user} onClose={() => setShowProfileModal(false)} onUpdate={checkAuth} />}

        {/* 🆕 step453: 비번 초기화 후 강제 설정 모달 — 닫기 불가(✕·배경 클릭·ESC 없음). 완료해야 해제 */}
        {mustSetup && !isImpersonating && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full">
              <h3 className="text-lg font-bold mb-2">🔐 새 비밀번호와 이메일을 설정해주세요</h3>
              <p className="text-sm text-gray-600 break-keep mb-4">
                임시 비밀번호로 로그인하셨어요. 새 비밀번호를 정하고, 다음부터 스스로 재설정할 수 있게 이메일을 등록해 주세요.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1">새 비밀번호</label>
                  <PasswordInput value={setupPw} onChange={e => setSetupPw(e.target.value)}
                    placeholder="6자 이상" autoComplete="new-password"
                    className="w-full p-3 border border-gray-200 rounded-lg" />
                  {setupPw && (setupPw.length >= 6
                    ? <p className="text-xs text-green-600 mt-1">✓ 6자 이상</p>
                    : <p className="text-xs text-gray-400 mt-1">6자 이상 입력해주세요</p>)}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">새 비밀번호 확인</label>
                  <PasswordInput value={setupPw2} onChange={e => setSetupPw2(e.target.value)}
                    autoComplete="new-password"
                    className="w-full p-3 border border-gray-200 rounded-lg" />
                  {setupPw2 && (setupPw2 === setupPw
                    ? <p className="text-xs text-green-600 mt-1">✓ 새 비밀번호와 일치해요</p>
                    : <p className="text-xs text-red-600 mt-1">새 비밀번호가 일치하지 않아요</p>)}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">이메일</label>
                  {hasRealEmail ? (
                    <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">등록됨 ✓ 새 비밀번호만 정하면 돼요</p>
                  ) : (
                    <input type="email" value={setupEmail} onChange={e => setSetupEmail(e.target.value)}
                      placeholder="예: kim@naver.com" autoComplete="email"
                      className="w-full p-3 border border-gray-200 rounded-lg" />
                  )}
                </div>
                {setupError && <div className="text-sm text-red-600 bg-red-50 p-2 rounded whitespace-pre-wrap">{setupError}</div>}
                <button onClick={submitSetup} disabled={setupSaving}
                  className="w-full py-2.5 bg-primary text-white rounded-xl font-semibold text-sm disabled:opacity-50">
                  {setupSaving ? '저장 중...' : '설정 완료'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🆕 step544→554: 교사용 전국 챌린지 랭킹 모달 — TeacherShowcaseModal로 공용화(랭킹 화면과 공유) */}
        {showcaseSid && <TeacherShowcaseModal supplyId={showcaseSid} onClose={() => setShowcaseSid(null)} />}

        {/* 🆕 다음 걸음 모달 — 막힌 분기 3종(no_students·no_topics·no_class_run). '도움'이라 모달 정당(수업 0회라 방해할 작업 없음).
            오버레이 클릭 닫힘 제거(step563). ✕·ESC=오늘만 닫기. '다시 보지 않기' 체크 시에만 dismissed 영구 — step565.
            dismissed 의미가 '실수 포함 닫음'→'명시적 거부'로 변경. review는 위 인라인 배너. 패턴=PasswordChangeModal */}
        {/* step568: 엿보기에도 표시(화면 일치) — recordOnboarding·closeNextStepModal이 엿보기 시 기록 없이 닫기만 */}
        {nextStepCard && nextStepCard !== 'review' && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="relative bg-white rounded-2xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
              {peekNote}
              <button onClick={closeNextStepModal} aria-label="닫기"
                className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 transition text-lg leading-none">✕</button>

              {nextStepCard === 'no_students' && (
                <div>
                  {/* step552: 설문형 3버튼 → 직행형 교체(깔때기 병목 11% 대응). card_type 'no_students' 불변 —
                      버튼 클릭은 'clicked'(no_topics·no_class_run과 동일 = 따라감 계측), 닫음은 기존 dismissed. */}
                  <h3 className="font-bold text-indigo-900 pr-6">학생 등록, 딱 2단계면 끝나요</h3>
                  <div className="text-sm text-gray-600 mt-2 leading-relaxed">
                    <p>① 나이스에서 학급명렬표(엑셀) 내려받기</p>
                    <p>② 그대로 올리기 — 아이디 자동 생성, 첫 비밀번호는 모두 123456</p>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                    동의서는 나중에 천천히 받으셔도 돼요. 그 전까지 학생은 닉네임으로 모든 기능을 써요.
                  </p>
                  <button onClick={() => { recordOnboarding('no_students', 'clicked'); router.push(withImpersonation('/teacher/students?mode=register')) }}
                    className="mt-3 w-full py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition">
                    📋 명렬표 올리러 가기 (1분)
                  </button>
                </div>
              )}

              {nextStepCard === 'no_topics' && (
                <div>
                  <h3 className="font-bold text-indigo-900 pr-6">✏️ 무슨 주제로 시작할지 고민되시죠?</h3>
                  <p className="text-sm text-gray-600 mt-1">다른 선생님들이 검증한 추천 주제로 1분 만에 등록할 수 있어요.</p>
                  <button onClick={() => { recordOnboarding('no_topics', 'clicked'); router.push(withImpersonation('/teacher/topics')) }}
                    className="mt-3 text-sm bg-indigo-600 text-white font-semibold px-4 py-2 rounded-xl hover:bg-indigo-700 transition">
                    ✨ 추천 주제로 바로 시작하기
                  </button>
                </div>
              )}

              {nextStepCard === 'no_class_run' && (
                <div>
                  <h3 className="font-bold text-indigo-900 pr-6">🕐 언제 쓰면 좋을지 고민되시죠?</h3>
                  <div className="text-sm text-gray-600 mt-2 space-y-1">
                    <p>🌅 아침 활동: 주 1~2회, 등교 후 10분 글쓰기 루틴으로</p>
                    <p>📖 수업 시간: 국어·도덕 글쓰기 활동을 공책 대신 여기서</p>
                  </div>
                  <p className="text-sm text-gray-600 mt-2">검사는 AI가 먼저 해두니, 선생님은 확인만 하시면 돼요.</p>
                  <button onClick={() => { recordOnboarding('no_class_run', 'clicked'); scrollToLoginHint() }}
                    className="mt-3 text-sm bg-indigo-600 text-white font-semibold px-4 py-2 rounded-xl hover:bg-indigo-700 transition">
                    📄 학생 로그인 안내 보기
                  </button>
                </div>
              )}

              {/* step565: 세 카드 공통 — 체크 ON일 때만 ✕·ESC가 dismissed 영구 기록 */}
              <label className="flex items-center gap-1.5 mt-3 text-xs text-gray-400 cursor-pointer select-none">
                <input type="checkbox" checked={nextStepNeverShow}
                  onChange={e => setNextStepNeverShow(e.target.checked)} className="rounded" />
                다시 보지 않기
              </label>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
