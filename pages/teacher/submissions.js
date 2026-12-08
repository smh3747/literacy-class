import Head from 'next/head'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { sendNotification } from '../../lib/notify'   // step686: 알림 생성 실패를 기록(종전에는 { error }를 보지 않아 조용히 사라짐)
import Header from '../../components/Header'
import useGrammarTooltip from '../../lib/useGrammarTooltip'
import { regradeSubmission } from '../../lib/regrade'
import { findOriginalRange } from '../../lib/koreanRules'
import { GRAMMAR_NOTICE_TEACHER } from '../../lib/notices'
import { pickStr } from '../../lib/pickStr'
import { escapeHtml } from '../../lib/escapeHtml'
import { callAI } from '../../lib/aiClient'
import { retryOnce } from '../../lib/loadRetry'   // step677: 조회 실패를 "미제출"로 보이지 않게(자동 재시도 1회)
import LoadFailNotice from '../../components/LoadFailNotice'  // step679
import PendingGradeBatch from '../../components/PendingGradeBatch'   // step693: 점수 대기 글 한 번에 채점
import { toKST } from '../../lib/timeFormat'
import { splitFeedbackItems } from '../../lib/feedbackFormat'
import { displayStudentName, displayStudentNameWithNumber } from '../../lib/displayName'
import { fetchPeerShare, setPeerShare as setPeerShareRemote } from '../../lib/peerShareClient'   // step620: 우리 반 글 모음(서버 API)
import PeerShareCard from '../../components/PeerShareCard'   // step655: "학생이 보는 화면 미리보기"(학생 카드와 같은 렌더, 닉네임만)
import { nicknameFromSeed } from '../../lib/nickname'       // step655: 서버(peer-share list)와 같은 닉네임 규칙
import { fetchShowcaseStatus } from '../../lib/showcaseStatusClient'   // step632: 전국 소개 상태(서버 API, 챌린지 주제만)
import { showcaseBadge } from '../../lib/showcaseStatus'               // step632: 배지 재료(순수)
import { STAMPS, stampLabel } from '../../lib/stamps'
import ImpersonationBanner from '../../components/ImpersonationBanner'
import CongestionBanner from '../../components/CongestionBanner'   // step700: 구글 혼잡 알림 띠(표시만)
import KeyNavHint from '../../components/KeyNavHint'
import { getEffectiveProfile, withImpersonation } from '../../lib/impersonation'
import { calcAddedRanges, emitWithAdded } from '../../lib/textDiff'   // step537: 인라인(step474)에서 공용화
import { isPendingGrade, isFailedGrade, noScoreLabel, noScoreHint, exportScoreCell, TEACHER_PENDING_LABEL, TEACHER_PENDING_HINT, TEACHER_FAILED_LABEL, TEACHER_FAILED_HINT } from '../../lib/gradeStatus'   // step669: 채점 보류 표식(표시만)
import { isBlockedSubmission, TEACHER_BLOCKED_HINT } from '../../lib/safetyBlock'   // step606: AI 안전 필터 차단 표식(표시만)

// step484: 동의 전 실명 잠금 판정 — students.js 배지·displayStudentName 폴백과 동일 규약(realname 빈값=동의 대기)
const isConsentLocked = (p) => !!p && !p.is_hidden && !(p.realname && p.realname.trim())

function FeedbackList({ text, color = 'gray' }) {
  if (!text) return null
  const items = splitFeedbackItems(text)
  
  const colorClasses = { green: 'text-green-900', amber: 'text-amber-900', blue: 'text-blue-900', gray: 'text-gray-700' }
  const dotClasses = { green: 'bg-green-600', amber: 'bg-amber-600', blue: 'bg-blue-600', gray: 'bg-gray-400' }
  
  if (items.length <= 1) {
    return <p className={`text-sm ${colorClasses[color]} break-keep leading-relaxed`}>{items[0] || text}</p>
  }
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <span className={`flex-shrink-0 w-1.5 h-1.5 rounded-full ${dotClasses[color]} mt-2`}></span>
          <span className={`text-sm ${colorClasses[color]} break-keep leading-relaxed flex-1`}>{item}</span>
        </li>
      ))}
    </ul>
  )
}


// (step537: calcAddedRanges·emitWithAdded는 lib/textDiff.js로 공용화 — 관리자 학생 글 탭과 공유)

function applyGrammar(essayText, corrections, addedRanges) {
  if (!essayText) return ''
  if (!corrections?.length) return emitWithAdded(essayText, 0, addedRanges).replace(/\n/g,'<br>')
  const matches = []
  corrections.forEach(c => {
    const orig = pickStr(c.original, c.error, c.wrong)   // step427: 비문자열 방어(깨진 항목 조용히 제외)
    const corr = pickStr(c.correction, c.fixed)
    const reason = pickStr(c.reason, c.type)
    if (!orig) return
    let from = 0
    let placed = false
    while (true) {
      const idx = essayText.indexOf(orig, from)
      if (idx === -1) break
      const overlap = matches.some(m => idx < m.end && idx + orig.length > m.start)
      if (!overlap) { matches.push({ start: idx, end: idx + orig.length, orig, corr, reason }); placed = true; break }
      from = idx + 1
    }
    // 🆕 정확 일치 실패 시 공백 허용 매칭 (위치 불확실하면 긋지 않음)
    if (!placed) {
      const range = findOriginalRange(essayText, orig)
      if (range && !range.exact) {
        const overlap = matches.some(m => range.start < m.end && range.end > m.start)
        if (!overlap) { matches.push({ start: range.start, end: range.end, orig: essayText.slice(range.start, range.end), corr, reason }) }
      }
    }
  })
  matches.sort((a,b) => a.start - b.start)
  let result = '', last = 0
  matches.forEach(m => {
    if (m.start > last) result += emitWithAdded(essayText.slice(last, m.start), last, addedRanges)
    const tip = m.corr ? `${m.corr}${m.reason ? ' (' + m.reason + ')' : ''}` : '오류'
    result += `<span class="grammar-error" data-correction="${escapeHtml(tip)}">${emitWithAdded(m.orig, m.start, addedRanges)}</span>`
    last = m.end
  })
  if (last < essayText.length) result += emitWithAdded(essayText.slice(last), last, addedRanges)
  return result.replace(/\n/g, '<br>')
}

// 두 텍스트의 유사도 계산 (베껴쓰기 의심 감지용)
// 5글자 이상 연속 일치하는 부분의 비율 측정
function calcSimilarity(textA, textB) {
  if (!textA || !textB) return { score: 0, matchedChars: 0, longestMatch: '' }
  const a = textA.replace(/\s+/g, '').toLowerCase()
  const b = textB.replace(/\s+/g, '').toLowerCase()
  if (a.length < 10 || b.length < 10) return { score: 0, matchedChars: 0, longestMatch: '' }

  // 5글자 이상 연속 일치 부분 찾기
  const minLen = 5
  const matched = new Set() // 학생 글에서 일치한 인덱스
  let longest = ''
  for (let i = 0; i < a.length - minLen; i++) {
    let bestLen = 0
    for (let j = 0; j < b.length - minLen; j++) {
      let k = 0
      while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++
      if (k >= minLen && k > bestLen) bestLen = k
    }
    if (bestLen >= minLen) {
      for (let m = 0; m < bestLen; m++) matched.add(i + m)
      const snippet = textA.slice(i, i + bestLen).replace(/\s+/g, ' ').trim()
      if (snippet.length > longest.length) longest = snippet
      i += bestLen - 1 // 이미 매칭된 부분 건너뛰기 (성능)
    }
  }
  return {
    score: matched.size / a.length, // 0~1
    matchedChars: matched.size,
    longestMatch: longest.slice(0, 30) // 최대 30자만
  }
}

export default function TeacherSubmissions() {
  const router = useRouter()
  useGrammarTooltip()
  const [user, setUser] = useState(null)
  const [classInfo, setClassInfo] = useState(null)
  const [hasApiKey, setHasApiKey] = useState(false)  // 키 서버격리(step153~): class_secrets 기준
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [topicsLoadError, setTopicsLoadError] = useState(false)   // step679: 주제 목록 조회 실패(빈 목록과 구분)
  const [view, setView] = useState('topics') // topics / topicStudents / studentDetail / allFinal
  const [topicFilter, setTopicFilter] = useState('all') // step493: all / class / challenge(source_supply_id 유무)
  const [selectedTopic, setSelectedTopic] = useState(null)
  const [topicStudents, setTopicStudents] = useState([])
  const [expandedEssays, setExpandedEssays] = useState({})  // 🆕 전체 최종본 뷰: 학생별 본문 더보기 토글
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [isImpersonating, setIsImpersonating] = useState(false)  // 🆕
  // 🆕 step436: 교사 점수 조정(병기형) — AI 점수(total_score)는 불변, teacher_score만 별도 기록
  const [editingScoreId, setEditingScoreId] = useState(null)
  // 📚 step620: 우리 반 글 모음 상태(서버 응답 그대로) — null이면 조회 실패·미적용(카드·버튼은 classInfo 기준으로만 표시)
  const [peerShare, setPeerShare] = useState(null)
  const [peerBusy, setPeerBusy] = useState(false)
  // 🌏 step632: 전국 소개 상태(서버 응답 그대로) — null이면 챌린지 주제 아님·조회 실패(배지·요약 미표시)
  const [showcaseStatus, setShowcaseStatus] = useState(null)
  const [scoreDraft, setScoreDraft] = useState('')
  const scorePopoverRef = useRef(null)  // 🆕 step437: 팝오버 바깥 클릭 판정용

  // 🆕 step437: 점수 조정 팝오버 닫기 — 바깥 클릭·ESC (기존 모달/드롭다운 패턴)
  useEffect(() => {
    if (!editingScoreId) return
    const onKey = (e) => { if (e.key === 'Escape') setEditingScoreId(null) }
    const onDown = (e) => {
      if (scorePopoverRef.current && !scorePopoverRef.current.contains(e.target)) setEditingScoreId(null)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [editingScoreId])

  // router.isReady 전엔 router.query가 비어 있어 URL 복원(?topic=&student=)이 안 됨
  useEffect(() => { if (router.isReady) checkAuth() }, [router.isReady])

  const checkAuth = async () => {
    const { profile, isImpersonating: imp } = await getEffectiveProfile('*, classes:class_id(id, name, code, peer_share_enabled, peer_share_show_score)')   // step620: 글 모음 설정
    if (!profile) { router.push('/teacher/login'); return }
    if (profile.role !== 'teacher' && profile.role !== 'admin') {
      await supabase.auth.signOut({ scope: 'local' }); router.push('/teacher/login'); return
    }
    setIsImpersonating(imp)
    setUser(profile)
    setClassInfo(profile.classes)

    // 키 서버격리(step153~): 키 등록 여부만 확인. AI 호출은 서버가 학급 키 조회.
    if (profile.classes?.id) {
      try {
        const { data: keyCheck } = await supabase.from('class_secrets')
          .select('class_id').eq('class_id', profile.classes.id).maybeSingle()
        setHasApiKey(!!keyCheck)
      } catch (e) { setHasApiKey(false) }
    }

    const { data, error: topicsErr } = await retryOnce(() => supabase.from('topics').select('*').eq('teacher_id', profile.id).is('supply_type', null).order('date', { ascending: false }).limit(30))   // step479: 공급 원본 격리
    setTopicsLoadError(!!topicsErr)   // step679: 실패를 "등록된 주제가 없어요"로 보이지 않게
    setTopics(data || [])
    setLoading(false)

    // URL query로 자동 진입 (?topic=ID 또는 ?topic=ID&student=ID)
    const { topic: qTopic, student: qStudent } = router.query
    if (qTopic && data) {
      const t = data.find(x => x.id === qTopic)
      if (t) {
        // classInfo가 아직 state에 안 반영됐을 수 있으므로 직접 전달
        await openTopicWithClass(t, profile.classes, qStudent)
      }
    }
  }

  const LOAD_FAIL_SUBS = '학생 글을 불러오지 못했어요. 다시 시도해 주세요.'   // step677

  // classInfo state 의존하지 않는 버전 (URL query 자동 진입용)
  const openTopicWithClass = async (topic, cls, autoStudentId = null) => {
    setSelectedTopic(topic)
    // step677: 조회가 실패하면 멈춘다. 종전에는 실패가 "학급에 학생이 없어요"나 전원 "미제출"로 보였다.
    const { data: students, error: stuErr } = await retryOnce(() => supabase.from('profiles')
      .select('id, realname, nickname, username, number, is_hidden')
      .eq('class_id', cls.id).eq('role', 'student'))
    if (stuErr) { alert(LOAD_FAIL_SUBS); return }
    const visibleStudents = (students || []).filter(s => !s.is_hidden)
    const studentIds = visibleStudents.map(s => s.id)
    if (studentIds.length === 0) { setTopicStudents([]); setView('topicStudents'); return }

    const { data: subs, error: subErr } = await retryOnce(() => supabase.from('submissions').select('*').eq('topic_id', topic.id).in('user_id', studentIds).is('deleted_at', null)
      .order('created_at', { ascending: true }))   // step579: 시간순 단일 기준(attempt 중복행 대비)
    if (subErr) { alert(LOAD_FAIL_SUBS); return }   // step677: 실패를 전원 "미제출"로 보이지 않게

    const byStudent = {}
    visibleStudents.forEach(s => { byStudent[s.id] = { profile: s, items: [] } })
    ;(subs || []).forEach(s => {
      if (byStudent[s.user_id]) byStudent[s.user_id].items.push(s)
    })

    // 미제출 학생까지 모두 포함, 번호순 정렬
    const groups = Object.values(byStudent).sort((a, b) => {
      const na = parseInt(a.profile.number) || 999
      const nb = parseInt(b.profile.number) || 999
      if (na !== nb) return na - nb
      return displayStudentName(a.profile).localeCompare(displayStudentName(b.profile))
    })
    setTopicStudents(groups)
    loadPeerShare(topic.id)   // step620: 글 모음 상태(비차단)
    loadShowcaseStatus(topic)   // step632: 전국 소개 상태(비차단, 챌린지 주제만)

    // 학생 자동 선택? (제출한 학생만 자동 진입)
    if (autoStudentId) {
      const target = groups.find(g => g.profile.id === autoStudentId && g.items.length > 0)
      if (target) {
        setSelectedStudent(target)
        setView('studentDetail')
        return
      }
    }
    setView('topicStudents')
  }

  const logout = async () => {
    if (isImpersonating) { router.push('/admin'); return }
    await supabase.auth.signOut({ scope: 'local' }); router.push('/')
  }

  // 화면 상태를 URL에 반영 — 새로고침해도 같은 화면 유지
  const syncUrl = (topicId = null, studentId = null) => {
    const q = {}
    if (router.query.as) q.as = router.query.as   // step533: 엿보기(?as=) 보존 — shallow 갱신이 임퍼소네이션을 풀지 않게
    if (topicId) q.topic = topicId
    if (studentId) q.student = studentId
    router.replace({ pathname: router.pathname, query: q }, undefined, { shallow: true })
  }

  const openTopic = async (topic, keepStudentId = null) => {
    setSelectedTopic(topic)
    
    // 같은 학급 학생들의 이 주제 제출본 (숨김 학생 제외)
    // step677: 조회가 실패하면 멈춘다(위 openTopicWithClass와 같은 처리)
    const { data: students, error: stuErr } = await retryOnce(() => supabase.from('profiles')
      .select('id, realname, nickname, username, number, is_hidden')
      .eq('class_id', classInfo.id).eq('role', 'student'))
    if (stuErr) { alert(LOAD_FAIL_SUBS); return }
    const visibleStudents = (students || []).filter(s => !s.is_hidden)
    const studentIds = visibleStudents.map(s => s.id)
    if (studentIds.length === 0) { setTopicStudents([]); setView('topicStudents'); return }
    
    const { data: subs, error: subErr } = await retryOnce(() => supabase.from('submissions').select('*').eq('topic_id', topic.id).in('user_id', studentIds).is('deleted_at', null)
      .order('created_at', { ascending: true }))   // step579: 시간순 단일 기준(attempt 중복행 대비)
    if (subErr) { alert(LOAD_FAIL_SUBS); return }   // step677: 실패를 전원 "미제출"로 보이지 않게

    const byStudent = {}
    visibleStudents.forEach(s => { byStudent[s.id] = { profile: s, items: [] } })
    ;(subs || []).forEach(s => {
      if (byStudent[s.user_id]) byStudent[s.user_id].items.push(s)
    })
    
    // 미제출 학생까지 모두 포함, 번호순 정렬
    const groups = Object.values(byStudent).sort((a, b) => {
      const na = parseInt(a.profile.number) || 999
      const nb = parseInt(b.profile.number) || 999
      if (na !== nb) return na - nb
      return displayStudentName(a.profile).localeCompare(displayStudentName(b.profile))
    })
    setTopicStudents(groups)
    loadPeerShare(topic.id)   // step620: 글 모음 상태(비차단)
    loadShowcaseStatus(topic)   // step632: 전국 소개 상태(비차단, 챌린지 주제만)

    // 🆕 특정 학생 화면을 유지해야 하면(재평가 등) 그 학생 상세로 복귀
    if (keepStudentId) {
      const keep = groups.find(g => g.profile.id === keepStudentId)
      if (keep && keep.items.length > 0) {
        setSelectedStudent(keep)
        setView('studentDetail')
        syncUrl(topic.id, keepStudentId)
        return
      }
    }
    setView('topicStudents')
    syncUrl(topic.id)
  }

  // ============================================
  // 📚 step620: 우리 반 글 모음 — 교사 켜기·추가/제외 (서버 /api/peer-share, 선정 규칙은 서버 단독)
  // ============================================
  const [peerPreviewOpen, setPeerPreviewOpen] = useState(false)   // step655: 학생이 보는 화면 미리보기 펼침
  const loadPeerShare = async (topicId) => {
    setPeerPreviewOpen(false)
    try {
      const r = await fetchPeerShare(supabase, topicId)
      setPeerShare({
        enabled: !!r.enabled, showScore: !!r.showScore, settingsOk: r.settingsOk !== false,
        items: Array.isArray(r.items) ? r.items : [],
        autoIds: r.autoIds || [], excludedAutoIds: r.excludedAutoIds || [], addedIds: r.addedIds || [],
      })
    } catch (e) {
      console.warn('글 모음 상태 조회 실패(무시):', e?.message)
      setPeerShare(null)
    }
  }

  // 🌏 step632: 전국 소개 상태 — 챌린지 복사본 주제(source_supply_id)만 조회. 실패·비챌린지는 null(표시 없음).
  const loadShowcaseStatus = async (topic) => {
    if (!topic?.source_supply_id) { setShowcaseStatus(null); return }
    try {
      const r = await fetchShowcaseStatus(supabase, topic.id)
      setShowcaseStatus(r.challenge ? { items: r.items || {}, counts: r.counts || { showing: 0, pending: 0, held: 0 } } : null)
    } catch (e) {
      console.warn('전국 소개 상태 조회 실패(무시):', e?.message)
      setShowcaseStatus(null)
    }
  }

  // 원클릭 켜기 — 학급 설정 토글과 같은 update 문장(학급 전체 ON). 엿보기 차단.
  const enablePeerShare = async () => {
    if (isImpersonating) return
    if (!classInfo?.id || !selectedTopic?.id || peerBusy) return
    setPeerBusy(true)
    try {
      const { error } = await supabase.from('classes').update({ peer_share_enabled: true }).eq('id', classInfo.id)
      if (error) throw error
      setClassInfo(prev => prev ? { ...prev, peer_share_enabled: true } : prev)
      await loadPeerShare(selectedTopic.id)
    } catch (e) {
      alert('켜지 못했어요: ' + (e?.message || '') + '\n(학급 설정 SQL(step619)이 적용됐는지 확인해 주세요)')
    }
    setPeerBusy(false)
  }

  // 글 하나 보이기/빼기 — 서버가 자동/추가 상태에 따라 override를 정한다. 엿보기 차단.
  const togglePeerShare = async (s, show) => {
    if (isImpersonating) return
    if (!selectedTopic?.id || !s?.id || peerBusy) return
    setPeerBusy(true)
    try {
      const r = await setPeerShareRemote(supabase, selectedTopic.id, s.id, show)
      setPeerShare({
        enabled: !!r.enabled, showScore: !!r.showScore, settingsOk: r.settingsOk !== false,
        items: Array.isArray(r.items) ? r.items : [],
        autoIds: r.autoIds || [], excludedAutoIds: r.excludedAutoIds || [], addedIds: r.addedIds || [],
      })
    } catch (e) {
      alert('저장하지 못했어요: ' + (e?.message || ''))
    }
    setPeerBusy(false)
  }

  const openStudent = (student) => {
    setSelectedStudent(student)
    setView('studentDetail')
    syncUrl(selectedTopic?.id, student.profile.id)
  }

  // 🆕 일일 워크플로우: 이전/다음 학생 이동 (제출한 학생만 대상)
  const submittedStudents = topicStudents.filter(g => g.items.length > 0)
  const currentStudentIdx = selectedStudent
    ? submittedStudents.findIndex(g => g.profile.id === selectedStudent.profile.id)
    : -1

  const goPrevStudent = () => {
    if (currentStudentIdx > 0) {
      const prev = submittedStudents[currentStudentIdx - 1]
      setSelectedStudent(prev)
      syncUrl(selectedTopic?.id, prev.profile.id)
      window.scrollTo({ top: 0 })
    }
  }
  const goNextStudent = () => {
    if (currentStudentIdx >= 0 && currentStudentIdx < submittedStudents.length - 1) {
      const next = submittedStudents[currentStudentIdx + 1]
      setSelectedStudent(next)
      syncUrl(selectedTopic?.id, next.profile.id)
      window.scrollTo({ top: 0 })
    }
  }

  // 🆕 키보드 ←/→ (입력 중일 땐 무시)
  useEffect(() => {
    if (view !== 'studentDetail') return
    const onKey = (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return
      if (e.key === 'ArrowLeft') goPrevStudent()
      if (e.key === 'ArrowRight') goNextStudent()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, currentStudentIdx, submittedStudents.length])

  const downloadExcel = async () => {
    // 다운로드 사유 선택 (개인정보 보호 차원에서 목적 명시)
    const purpose = prompt(
      `📥 학생 글 일괄 다운로드\n\n` +
      `⚠️ 학생 개인정보가 포함된 자료입니다.\n` +
      `다운로드 후 외부 공유·유출은 금지됩니다.\n\n` +
      `사용 목적을 입력해주세요 (취소하려면 빈칸):\n` +
      `예: 학기말 평가 자료, 포트폴리오, 학부모 상담 자료 등`,
      ''
    )
    if (!purpose || !purpose.trim()) return

    const includeFeedback = confirm(
      `AI 피드백(잘한 점/발전 점)도 포함할까요?\n\n` +
      `[확인] 글 + 점수 + 피드백 (전체)\n` +
      `[취소] 글 + 점수만 (간소)`
    )
    
    const XLSX = (await import('xlsx')).default || (await import('xlsx'))
    
    const rows = []
    const baseHeader = ['번호', '이름', '아이디', '시도', '점수', '총점', '제출시각', '복붙', '글 내용']
    const fullHeader = [...baseHeader, '종합 의견', '잘한 점', '발전 점']
    rows.push(includeFeedback ? fullHeader : baseHeader)
    
    topicStudents.forEach((g, gIdx) => {
      const sorted = [...g.items].sort((a,b) => (a.attempt||1) - (b.attempt||1))
      sorted.forEach(s => {
        const baseRow = [
          g.profile.number || (gIdx + 1),
          g.profile.realname,
          g.profile.username,
          (s.attempt||1) === 1 ? '첫 글' : `수정본 ${(s.attempt||1) - 1}차`,
          exportScoreCell(s),   // step669: 채점 보류·실패 글은 빈칸 대신 '채점 대기'·'채점 실패'
          s.max_score,
          toKST(s.created_at),
          s.paste_detected ? `Y(${s.paste_count})` : 'N',
          s.essay_text || ''
        ]
        if (includeFeedback) {
          baseRow.push(
            s.feedback_overall || '',
            s.feedback_good || '',
            s.feedback_improve || ''
          )
        }
        rows.push(baseRow)
      })
    })
    
    const ws = XLSX.utils.aoa_to_sheet(rows)
    // 컬럼 너비
    if (includeFeedback) {
      ws['!cols'] = [
        { wch: 5 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 6 }, { wch: 6 },
        { wch: 18 }, { wch: 7 }, { wch: 50 }, { wch: 30 }, { wch: 30 }, { wch: 30 }
      ]
    } else {
      ws['!cols'] = [
        { wch: 5 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 6 }, { wch: 6 },
        { wch: 18 }, { wch: 7 }, { wch: 60 }
      ]
    }
    
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '학생글')
    
    // 사유를 두 번째 시트에 기록 (다운로드 이력)
    const meta = [
      ['항목', '내용'],
      ['주제', selectedTopic.title],
      ['날짜', selectedTopic.date],
      ['다운로드 일시', new Date().toLocaleString('ko-KR')],
      ['다운로드 사유', purpose.trim()],
      ['다운로드한 교사', user.realname],
      ['포함 항목', includeFeedback ? '글 + 점수 + AI 피드백' : '글 + 점수만'],
      ['※ 주의', '학생 개인정보 포함. 외부 유출/공유 금지']
    ]
    const ws2 = XLSX.utils.aoa_to_sheet(meta)
    ws2['!cols'] = [{ wch: 18 }, { wch: 50 }]
    XLSX.utils.book_append_sheet(wb, ws2, '다운로드정보')
    
    const filename = `${selectedTopic.title}_${selectedTopic.date}.xlsx`
    XLSX.writeFile(wb, filename)
  }

  // 🔔 step515: 추가 수정 허용 → 학생 종 알림(비차단, 실패 warn — stamp/코멘트 알림과 동일 패턴).
  //   type 'rewrite_allowed'는 notifications_type_check 제약에 추가돼야 생성됨(미적용 시 이 알림만 조용히 미생성).
  const notifyRewriteAllowed = async (sub) => {
    try {
      await sendNotification({
        p_recipient: sub.user_id,
        p_type: 'rewrite_allowed',
        p_title: '✏️ 선생님이 수정 기회를 주셨어요!',
        p_body: '글을 다시 고칠 수 있어요',
        p_link: '/student?topic=' + sub.topic_id + '&action=rewrite',   // step513 URL 복원 + step516 다시 쓰기 버튼 직행
      })
    } catch (e) { console.warn('수정 기회 알림 발송 실패:', e?.message) }
  }

  const allowExtraRewrite = async (sub) => {
    if (!confirm('이 학생에게 추가 수정을 허용하시겠어요?\n허용하면 학생이 한 번 더 글을 고칠 수 있어요.')) return
    const { error } = await supabase.from('submissions').update({ extra_rewrite_allowed: true }).eq('id', sub.id)
    if (error) return alert('실패: ' + error.message)
    notifyRewriteAllowed(sub)   // step515: 비차단
    alert('✅ 추가 수정이 허용되었어요!')
    // step473: 전체 리로드(openTopic) 대신 로컬 패치 — 화면 그 자리 유지(patchLocalCorrections 패턴)
    const patch = (it) => (it.id === sub.id ? { ...it, extra_rewrite_allowed: true } : it)
    setTopicStudents(prev => prev.map(g => ({ ...g, items: g.items.map(patch) })))
    setSelectedStudent(prev => (prev ? { ...prev, items: prev.items.map(patch) } : prev))
  }

  // 🗑️ 쓰레기통으로 이동 (soft delete, 30일 후 자동 영구 삭제)
  const moveToTrash = async (subId, studentName) => {
    const reason = prompt(
      `🗑️ "${studentName}" 학생의 글을 쓰레기통으로 보낼까요?\n\n` +
      `· 30일 동안 보관 후 자동 영구 삭제\n` +
      `· 그 전에 학급 설정 > 쓰레기통에서 복원 가능\n` +
      `· 학생/통계/랭킹에서 사라짐\n\n` +
      `삭제 사유를 입력해주세요 (선택, 메모용):`,
      ''
    )
    if (reason === null) return // 취소
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      const { error } = await supabase.from('submissions').update({
        deleted_at: new Date().toISOString(),
        deleted_by: authUser?.id || null,
        delete_reason: reason.trim() || null
      }).eq('id', subId)
      if (error) return alert('실패: ' + error.message)
      alert('🗑️ 쓰레기통으로 이동되었어요.\n학급 설정 > 쓰레기통에서 복원 가능합니다.')
      openTopic(selectedTopic) // 새로고침
    } catch (e) {
      // step499: 예외도 표시 — 조용한 먹통 방지
      alert('실패: ' + (e?.message || '알 수 없는 오류'))
    }
  }

  // 🔄 단일 글 재평가
  const [regrading, setRegrading] = useState(null) // subId
  const [regradeResult, setRegradeResult] = useState(null) // { oldScore, newScore, maxScore } 화면 내 안내용
  const regradeOne = async (sub, studentName) => {
    if (!confirm(
      `🔄 "${studentName}" 학생의 글을 다시 평가할까요?\n\n` +
      `· AI가 현재 평가기준으로 새로 채점합니다\n` +
      `· 이전 점수/피드백은 자동 백업됩니다\n` +
      `· AI 호출 1회 사용`
    )) return

    if (!hasApiKey) return alert('AI 기능이 활성화되지 않았어요')

    setRegrading(sub.id)
    setRegradeResult(null)
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      const result = await regradeSubmission(sub, selectedTopic, authUser?.id, { withExample: true })
      if (!result.success) {
        alert('재평가 실패: ' + result.error)
      } else {
        // 🆕 현재 보고 있던 학생 ID 기억해서 재진입 후 그대로 유지 (와이프 피드백)
        const currentStudentId = selectedStudent?.profile?.id
        await openTopic(selectedTopic, currentStudentId)
        // 화면 내 결과 안내 (alert 대신 — 와이프 피드백: 화면 그대로 유지)
        setRegradeResult({
          subId: sub.id,
          oldScore: result.oldScore,
          newScore: result.newScore,
          maxScore: result.maxScore
        })
        // 5초 후 자동 사라짐
        setTimeout(() => setRegradeResult(prev => prev?.subId === sub.id ? null : prev), 5000)
      }
    } catch (e) {
      alert('실패: ' + e.message)
    }
    setRegrading(null)
  }

  // 🔄 학급 전체 일괄 재평가
  const [bulkRegrading, setBulkRegrading] = useState(false)
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0, current: '', failed: [] })
  const regradeAll = async () => {
    if (!selectedTopic) return
    // 대상: 쓰레기통 제외, 평가기준 변경 반영 위해 모든 attempt 다 재평가
    const allSubs = []
    topicStudents.forEach(g => {
      g.items.forEach(s => allSubs.push({ sub: s, student: g.profile }))
    })
    if (allSubs.length === 0) return alert('재평가할 글이 없어요')

    if (!confirm(
      `🔄 이 주제의 글 ${allSubs.length}개를 모두 다시 평가할까요?\n\n` +
      `· AI가 현재 평가기준으로 새로 채점\n` +
      `· 이전 점수는 자동 백업\n` +
      `· AI 호출 ${allSubs.length}회 사용 (수 분 소요)\n` +
      `· 일일 한도 부족 시 중간에 멈출 수 있음`
    )) return

    if (!hasApiKey) return alert('AI 기능이 활성화되지 않았어요')

    setBulkRegrading(true)
    setBulkProgress({ done: 0, total: allSubs.length, current: '', failed: [] })

    const { data: { user: authUser } } = await supabase.auth.getUser()
    const failed = []
    for (let i = 0; i < allSubs.length; i++) {
      const { sub, student } = allSubs[i]
      setBulkProgress({
        done: i,
        total: allSubs.length,
        current: `${student.realname} (${(sub.attempt||1) === 1 ? '첫 글' : `수정본 ${(sub.attempt||1) - 1}차`})`,
        failed
      })
      const result = await regradeSubmission(sub, selectedTopic, authUser?.id)
      if (!result.success) {
        failed.push({ name: student.realname, attempt: sub.attempt, error: result.error })
        // 일일 한도 도달이면 중단
        if (result.error && (result.error.includes('일일 한도') || result.error.includes('per day') || result.error.includes('PerDay'))) {
          alert(
            `⚠️ AI 일일 한도 도달!\n\n` +
            `${i}/${allSubs.length}개 완료\n` +
            `한국 시간 오후 5시 이후 다시 시도해주세요.`
          )
          break
        }
      }
    }

    setBulkProgress({ done: allSubs.length, total: allSubs.length, current: '', failed })
    setBulkRegrading(false)

    const successCount = allSubs.length - failed.length
    alert(
      `✅ 재평가 완료!\n\n` +
      `성공: ${successCount}개\n` +
      (failed.length > 0 ? `실패: ${failed.length}개\n  · ${failed.slice(0, 5).map(f => f.name).join(', ')}${failed.length > 5 ? ` 외 ${failed.length - 5}명` : ''}` : '')
    )

    await openTopic(selectedTopic) // 새로고침
  }

  // 🆕 step293: 맞춤법 일괄 검사 (백그라운드 + 우하단 토스트). 로직은 grammar-backfill 재사용.
  //   대상=현재 주제 글 중 corrections 비어있는 것. 점수·의견 불변, corrections만 추가.
  const [grammarBusy, setGrammarBusy] = useState(false)
  const [grammarProg, setGrammarProg] = useState({ done: 0, total: 0 })
  const [grammarToast, setGrammarToast] = useState(null)
  const [grammarOneId, setGrammarOneId] = useState(null)  // 🆕 step295: 단일 글 맞춤법 재검사 중인 글 id
  const [showDiffAdded, setShowDiffAdded] = useState(true)  // 🆕 step474: 수정본 "바뀐 부분" 초록 형광펜 (화면당 1개, 기본 켬)
  const grammarToastTimer = useRef(null)  // 🆕 step301: 토스트 자동 해제 타이머(겹침 방지)
  const gSleep = (ms) => new Promise(r => setTimeout(r, ms))
  // 🆕 step300: 토스트 = { msg, targetStudentId }. targetStudentId 있으면 클릭 시 그 학생 글로 이동
  const flashGrammarToast = (msg, targetStudentId = null) => {
    if (grammarToastTimer.current) clearTimeout(grammarToastTimer.current)  // 🆕 step301: 이전 타이머 취소 → 조기 소멸 방지
    setGrammarToast({ msg, targetStudentId })
    grammarToastTimer.current = setTimeout(() => { setGrammarToast(null); grammarToastTimer.current = null }, 8000)
  }
  // 로컬 상태만 갱신(재로드·뷰 점프 없이 본 자리에서 빨간 밑줄 반영)
  const patchLocalCorrections = (id, corrections) => {
    const patch = (it) => (it.id === id ? { ...it, corrections } : it)
    setTopicStudents(prev => prev.map(g => ({ ...g, items: g.items.map(patch) })))
    setSelectedStudent(prev => (prev ? { ...prev, items: prev.items.map(patch) } : prev))
  }
  // 🆕 담임 확인 도장 토글 — 코멘트 저장과 동일 경로(클라이언트 update)·가드(isImpersonating). key만 저장.
  const toggleStamp = async (s, key) => {
    if (isImpersonating) return
    const next = (s.teacher_stamp === key) ? null : key   // 같은 도장이면 해제, 다르면 교체
    try {
      const { error } = await supabase.from('submissions').update({ teacher_stamp: next }).eq('id', s.id)
      if (error) throw error
      // 🔔 step358: 알림 센터 2차 — 도장을 새로 찍거나 교체할 때만 학생에게 알림(해제는 제외).
      // 비차단: 실패해도 저장 무관. 임퍼소네이션은 위 조기 return으로 이미 차단됨.
      if (next) {
        try {
          await sendNotification({
            p_recipient: s.user_id,
            p_type: 'stamp',
            p_title: '선생님이 내 글에 도장을 찍었어요',
            p_body: stampLabel(next),
            p_link: '/student/history'
          })
        } catch (e) { console.warn('도장 알림 발송 실패:', e?.message) }
      }
      await openTopic(selectedTopic, selectedStudent.profile.id)   // 코멘트 onUpdated와 동일 재조회
    } catch (e) { alert('도장 저장에 실패했어요: ' + (e?.message || '')) }
  }

  // 🆕 step436: 교사 점수 조정 저장 — 도장과 동일 경로(클라 update, RLS sub_update)·가드(isImpersonating).
  //   AI 점수(total_score)는 절대 건드리지 않음. 0~100 정수만 허용.
  const saveTeacherScore = async (s) => {
    if (isImpersonating) return
    const v = Number(scoreDraft)
    if (!Number.isInteger(v) || v < 0 || v > 100) {
      alert('0에서 100 사이의 정수만 입력할 수 있어요.')
      return
    }
    try {
      const { error } = await supabase.from('submissions')
        .update({ teacher_score: v, teacher_score_at: new Date().toISOString() })
        .eq('id', s.id)
      if (error) throw error
      setEditingScoreId(null)
      await openTopic(selectedTopic, selectedStudent.profile.id)   // 도장과 동일 재조회
    } catch (e) { alert('점수 저장에 실패했어요: ' + (e?.message || '')) }
  }
  const revertTeacherScore = async (s) => {
    if (isImpersonating) return
    if (!confirm('조정 점수를 되돌릴까요? AI 채점 점수만 표시돼요.')) return
    try {
      const { error } = await supabase.from('submissions')
        .update({ teacher_score: null, teacher_score_at: null })
        .eq('id', s.id)
      if (error) throw error
      await openTopic(selectedTopic, selectedStudent.profile.id)
    } catch (e) { alert('되돌리기에 실패했어요: ' + (e?.message || '')) }
  }

  // 🆕 step300: 단일 맞춤법 검사 완료 토스트 클릭 → 그 학생 글로 이동(topicStudents는 patchLocalCorrections로 최신 corrections 보유)
  const goToGrammarTarget = (studentId) => {
    const group = topicStudents.find(g => g.profile.id === studentId)
    if (group) { openStudent(group); window.scrollTo({ top: 0 }) }
    setGrammarToast(null)
  }
  const runGrammarBatch = async () => {
    if (isImpersonating || grammarBusy || !selectedTopic) return
    const targets = topicStudents.flatMap(g => g.items)
      .filter(s => !(Array.isArray(s.corrections) && s.corrections.length > 0))
    if (targets.length === 0) { flashGrammarToast('이미 모든 글에 맞춤법 정보가 있어요'); return }
    if (!hasApiKey) return alert('AI 기능이 활성화되지 않았어요')
    if (!confirm(
      `🔍 맞춤법 일괄 검사\n\n` +
      `대상: ${targets.length}개 글 (맞춤법 정보 없는 글)\n` +
      `※ AI 호출 ${targets.length}회 · 점수·의견은 그대로, 빨간 밑줄만 추가\n\n` +
      `검사하는 동안 다른 글을 계속 보실 수 있어요. 계속할까요?`
    )) return

    setGrammarBusy(true)
    setGrammarProg({ done: 0, total: targets.length })
    let glassed = 0, added = 0, errors = 0
    for (let i = 0; i < targets.length; i++) {
      const sub = targets[i]
      try {
        const result = await callAI('grammarOnly', { essay: sub.essay_text })
        // 규칙 병합은 서버(pages/api/ai.js)에서 완료 — result.corrections 그대로 사용
        const corrections = Array.isArray(result.corrections) ? result.corrections : []
        const { error } = await supabase.from('submissions').update({ corrections }).eq('id', sub.id)
        if (error) throw error
        if (corrections.length > 0) { glassed++; added += corrections.length }
        patchLocalCorrections(sub.id, corrections)
      } catch (e) {
        errors++
        if (String(e?.message || '').includes('429')) await gSleep(30000)  // 한도 초과 → 30초 대기 후 재개
      }
      setGrammarProg({ done: i + 1, total: targets.length })
      if (i < targets.length - 1) await gSleep(1500)  // rate limit 보호
    }
    setGrammarBusy(false)
    flashGrammarToast(`✅ 맞춤법 검사 완료 — ${glassed}개 글에 교정 ${added}개 추가${errors ? ` · 실패 ${errors}개` : ''}`)
  }

  // 🆕 step295: 단일 글 "맞춤법만 다시 검사" — 점수·피드백 불변, corrections만. 보던 자리에서 갱신.
  const recheckGrammarOne = async (sub) => {
    if (isImpersonating || grammarOneId) return
    if (!hasApiKey) return alert('AI 기능이 활성화되지 않았어요')
    // 🆕 step297: 토스트에 학생(번호+표시이름, 동의 전이면 닉네임 자동) + 첫글/수정본 + 교정 변화량
    const before = Array.isArray(sub.corrections) ? sub.corrections.length : 0
    const num = (selectedStudent?.profile?.number != null && String(selectedStudent.profile.number).trim() !== '')
      ? `${String(selectedStudent.profile.number).trim()}번 ` : ''
    const who = num + displayStudentName(selectedStudent?.profile)
    const targetStudentId = selectedStudent?.profile?.id  // 🆕 step300: 검사 중 다른 학생으로 넘어가도 A로 되돌아올 대상 고정
    const attemptLabel = (sub.attempt || 1) === 1 ? '첫 글' : `수정본 ${(sub.attempt || 1) - 1}차`
    setGrammarOneId(sub.id)
    try {
      // 🆕 step299: 정식 검사와 동일 품질을 위해 grammarStrict 사용(정식 채점과 같은 규칙·모델·temperature)
      //    규칙 병합은 서버(pages/api/ai.js)에서 완료 — result.corrections 그대로 사용
      const result = await callAI('grammarStrict', { essay: sub.essay_text })
      const corrections = Array.isArray(result.corrections) ? result.corrections : []
      const { error } = await supabase.from('submissions').update({ corrections }).eq('id', sub.id)
      if (error) throw error
      patchLocalCorrections(sub.id, corrections)
      flashGrammarToast(`✅ ${who} (${attemptLabel}) 맞춤법 검사 완료 — 교정 ${before}개 → ${corrections.length}개`, targetStudentId)
    } catch (e) {
      alert('맞춤법 검사에 실패했어요: ' + (e?.message || ''))
    }
    setGrammarOneId(null)
  }

  // 일괄 추가 수정 허용
  const allowAllExtraRewrites = async () => {
    if (!selectedTopic) return
    // 대상: 각 학생의 최신 attempt 글 중 extra_rewrite_allowed가 아닌 것
    // topicStudents = [{profile, items: [submission, ...]}]
    const subsByStudent = {}
    topicStudents.forEach(g => {
      g.items.forEach(s => {
        const cur = subsByStudent[s.user_id]
        if (!cur || (s.attempt || 1) > (cur.attempt || 1)) subsByStudent[s.user_id] = s
      })
    })
    const latestSubs = Object.values(subsByStudent)

    const maxRewrites = selectedTopic?.max_rewrites !== undefined && selectedTopic?.max_rewrites !== null
      ? selectedTopic.max_rewrites : 1
    // 최대 횟수 도달 학생만 대상
    const targets = latestSubs.filter(s =>
      (s.attempt || 1) >= 1 + maxRewrites && !s.extra_rewrite_allowed
    )

    if (targets.length === 0) {
      alert(
        `일괄 허용 대상이 없어요.\n\n` +
        `최대 수정 횟수(${maxRewrites}회)에 도달한 학생이 없거나,\n` +
        `이미 추가 허용된 학생만 있어요.`
      )
      return
    }

    if (!confirm(
      `📝 "${selectedTopic.title}" 주제에 대해\n` +
      `${targets.length}명에게 추가 수정을 일괄 허용할까요?\n\n` +
      `허용 후 학생들이 한 번 더 글을 고칠 수 있어요.`
    )) return

    let success = 0, failed = 0
    for (const s of targets) {
      try {
        const { error } = await supabase.from('submissions')
          .update({ extra_rewrite_allowed: true }).eq('id', s.id)
        if (error) throw error
        notifyRewriteAllowed(s)   // step515: 학생 종 알림(비차단)
        success++
      } catch(e) { failed++ }
    }
    alert(`✅ 성공: ${success}명${failed > 0 ? `\n❌ 실패: ${failed}명` : ''}`)
    openTopic(selectedTopic)
  }

  // 🆕 step512: 요청 학생만 일괄 허용 — 최신 글에 rewrite_requested_at 있고 아직 미허용인 학생만.
  //   전원 대상 allowAllExtraRewrites와 용도 구분(요청자만 / 도달자 전원). 추후 알림 센터 통합 예정.
  const allowRequestedRewrites = async () => {
    if (!selectedTopic) return
    const subsByStudent = {}
    topicStudents.forEach(g => {
      g.items.forEach(s => {
        const cur = subsByStudent[s.user_id]
        if (!cur || (s.attempt || 1) > (cur.attempt || 1)) subsByStudent[s.user_id] = s
      })
    })
    const targets = Object.values(subsByStudent).filter(s => s.rewrite_requested_at && !s.extra_rewrite_allowed)
    if (targets.length === 0) return alert('수정 기회를 요청한 학생이 없어요.')
    if (!confirm(`✋ 요청한 ${targets.length}명에게 수정 기회를 줄까요?`)) return

    let success = 0, failed = 0
    for (const s of targets) {
      try {
        const { error } = await supabase.from('submissions')
          .update({ extra_rewrite_allowed: true }).eq('id', s.id)
        if (error) throw error
        notifyRewriteAllowed(s)   // step515: 학생 종 알림(비차단)
        success++
      } catch (e) { failed++ }
    }
    alert(`✅ ${success}명 허용 완료${failed > 0 ? `\n❌ 실패: ${failed}명` : ''}`)
    openTopic(selectedTopic)
  }

  // 🆕 일괄 격려 코멘트 — 코멘트 없는 학생의 최신 글에만 (기존 코멘트 안 건드림)
  const bulkEncourageComment = async () => {
    if (!selectedTopic || isImpersonating) return

    // 각 학생의 최신 글
    const subsByStudent = {}
    topicStudents.forEach(g => {
      g.items.forEach(s => {
        const cur = subsByStudent[s.user_id]
        if (!cur || (s.attempt || 1) > (cur.attempt || 1)) subsByStudent[s.user_id] = s
      })
    })
    // 이 주제에서 코멘트를 하나도 못 받은 학생의 최신 글만 대상
    const studentsWithComment = new Set()
    topicStudents.forEach(g => {
      if (g.items.some(s => s.teacher_comment)) studentsWithComment.add(g.profile.id)
    })
    const targets = Object.values(subsByStudent).filter(s => !studentsWithComment.has(s.user_id))

    if (targets.length === 0) {
      alert('모든 제출 학생이 이미 코멘트를 받았어요! 👏')
      return
    }

    const msg = prompt(
      `📣 일괄 격려 코멘트\n\n` +
      `아직 코멘트를 못 받은 ${targets.length}명의 최신 글에 같은 코멘트를 답니다.\n` +
      `(이미 코멘트 받은 학생은 건드리지 않아요)\n\n` +
      `코멘트 내용을 입력하세요:`,
      '오늘도 열심히 써줘서 고마워요! 꾸준히 쓰는 모습이 멋져요 💪'
    )
    if (!msg || !msg.trim()) return
    if (msg.length > 1000) { alert('코멘트는 1000자 이하로 해주세요'); return }

    if (!confirm(`${targets.length}명에게 아래 코멘트를 일괄 작성할까요?\n\n"${msg.trim()}"`)) return

    let success = 0, failed = 0
    for (const s of targets) {
      try {
        const { error } = await supabase.from('submissions')
          .update({
            teacher_comment: msg.trim(),
            teacher_comment_at: new Date().toISOString(),
            teacher_comment_read_at: null  // 학생에게 새 알림으로
          }).eq('id', s.id)
        if (error) throw error
        // 🔔 step358: 알림 센터 2차 — 일괄 코멘트도 학생별 알림(비차단, 실패해도 집계·저장 무관).
        // 내용 미포함·임퍼소네이션 차단은 개별 코멘트와 동일 원칙(진입부 조기 return).
        try {
          await sendNotification({
            p_recipient: s.user_id,
            p_type: 'teacher_comment',
            p_title: '선생님이 내 글에 코멘트를 남겼어요',
            p_link: '/student/history'
          })
        } catch (e2) { console.warn('일괄 코멘트 알림 발송 실패:', e2?.message) }
        success++
      } catch(e) { failed++ }
    }
    alert(`✅ ${success}명에게 코멘트 작성 완료${failed > 0 ? `\n❌ 실패: ${failed}명` : ''}`)
    openTopic(selectedTopic)
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center">로딩 중...</div>

  return (
    <>
      <Head><title>학생 글 보기 - 다온클래스</title></Head>
      <style>{`
        .grammar-error { text-decoration: underline wavy #dc2626; text-decoration-thickness: 2px; text-underline-offset: 3px; background: #fee2e2; padding: 0 2px; border-radius: 2px; cursor: pointer; }
        .diff-added { background: #dcfce7; border-radius: 2px; }
      `}</style>
      <div className="min-h-screen bg-gray-50">
        {isImpersonating && <ImpersonationBanner targetName={user.realname} targetSchool={user.school} />}
        <Header user={user} onLogout={logout} />
        <CongestionBanner />
        <main className={`mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-4 ${
          view === 'studentDetail' ? 'max-w-4xl xl:max-w-[1600px]' : 'max-w-[1400px]'
        }`}>
          
          {view === 'topics' && (
            <>
              <div className="flex items-center gap-3">
                <Link href={withImpersonation("/teacher")} className="text-gray-600">←</Link>
                <h1 className="text-xl font-bold">학생 글 보기</h1>
              </div>
              {/* step693: 우리 반의 점수 대기 글을 한 번에 채점(대기 글이 없으면 보이지 않는다). step696: 서버 경로 /api/grade-pending(평소 방식 채점) */}
              <PendingGradeBatch classId={classInfo?.id} disabled={isImpersonating || !hasApiKey || !classInfo?.id} />
              <div className="bg-white rounded-2xl p-5 shadow-sm">
                <h3 className="font-bold mb-3">📚 등록된 주제 ({topics.length}개)</h3>
                {/* step493: 학급 주제/챌린지 3단 필터 — source_supply_id 유무로 판정 */}
                <div className="bg-gray-50 rounded-xl p-1 flex gap-1 mb-3">
                  {[['all', '전체'], ['class', '학급 주제'], ['challenge', '🌏 전국 글쓰기 챌린지']].map(([k, label]) => (
                    <button key={k} onClick={() => setTopicFilter(k)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition ${
                        topicFilter === k ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'
                      }`}>
                      {label}
                    </button>
                  ))}
                </div>
                {topicsLoadError ? (
                  <LoadFailNotice text="주제 목록을 불러오지 못했어요. 다시 시도해 주세요." onRetry={() => { setLoading(true); checkAuth() }} />
                ) : topics.length === 0 ? (
                  <p className="text-sm text-gray-500 py-8 text-center">등록된 주제가 없어요. 먼저 주제를 등록해주세요.</p>
                ) : (() => {
                  const visible = topics.filter(t =>
                    topicFilter === 'all' ? true : topicFilter === 'challenge' ? !!t.source_supply_id : !t.source_supply_id)
                  if (visible.length === 0) {
                    return <p className="text-sm text-gray-500 py-8 text-center">이 필터에 해당하는 주제가 없어요.</p>
                  }
                  return (
                    <div className="space-y-2">
                      {visible.map(t => (
                        <button key={t.id} onClick={() => openTopic(t)}
                          className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition">
                          <div className="font-medium text-sm">
                            {t.title}
                            {t.source_supply_id && (
                              <span className="ml-2 text-xs bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full whitespace-nowrap">🌏 전국 글쓰기 챌린지</span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">{t.date}</div>
                        </button>
                      ))}
                    </div>
                  )
                })()}
              </div>
            </>
          )}

          {view === 'topicStudents' && selectedTopic && (
            <>
              <button onClick={() => { setView('topics'); syncUrl(); }} className="text-sm text-gray-600">← 주제 목록</button>
              {(() => {
                const submittedCount = topicStudents.filter(g => g.items.length > 0).length
                const absentCount = topicStudents.filter(g => g.items.length === 0).length
                const maxRewrites = selectedTopic?.max_rewrites !== undefined && selectedTopic?.max_rewrites !== null
                  ? selectedTopic.max_rewrites : 1
                // 일괄 허용 가능한 대상 수 계산
                const subsByStudent = {}
                topicStudents.forEach(g => {
                  g.items.forEach(s => {
                    const cur = subsByStudent[s.user_id]
                    if (!cur || (s.attempt || 1) > (cur.attempt || 1)) subsByStudent[s.user_id] = s
                  })
                })
                const needExtraCount = Object.values(subsByStudent).filter(s =>
                  (s.attempt || 1) >= 1 + maxRewrites && !s.extra_rewrite_allowed
                ).length
                // 🆕 step512: 수정 기회 요청 건수 (최신 글 기준, 미허용만)
                const rewriteReqCount = Object.values(subsByStudent).filter(s =>
                  s.rewrite_requested_at && !s.extra_rewrite_allowed
                ).length

                // 🆕 코멘트 못 받은 제출 학생 수
                const noCommentCount = topicStudents.filter(g =>
                  g.items.length > 0 && !g.items.some(s => s.teacher_comment)
                ).length

                return (
                  <div className="bg-primary-light rounded-2xl p-4 flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <div className="text-xs text-primary-dark">📅 {selectedTopic.date}</div>
                      <h2 className="text-lg font-bold text-primary-dark">{selectedTopic.title}</h2>
                      <div className="text-xs text-primary-dark mt-1 space-x-2">
                        <span>✅ {submittedCount}명 제출</span>
                        {absentCount > 0 && <span className="text-amber-700">🚨 {absentCount}명 미제출</span>}
                        {noCommentCount > 0 && <span className="text-yellow-700">💬 코멘트 전 {noCommentCount}명</span>}
                        {rewriteReqCount > 0 && <span className="text-amber-700 font-medium">✋ 수정 기회 요청 {rewriteReqCount}건</span>}
                        <span className="text-gray-600">
                          · 최소 {selectedTopic.min_length || 30}자 / 수정 {maxRewrites}회
                        </span>
                        {selectedTopic.deadline_date && (() => {
                          const dl = new Date(`${selectedTopic.deadline_date}T${selectedTopic.deadline_time || '23:59'}:00+09:00`)
                          const isPast = new Date() > dl
                          return (
                            <span className={isPast ? 'text-red-600 font-medium' : 'text-emerald-700'}>
                              · {isPast ? '⏰ 마감됨' : '📅 마감'} {selectedTopic.deadline_date.slice(5)} {selectedTopic.deadline_time || '23:59'}
                            </span>
                          )
                        })()}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {rewriteReqCount > 0 && (
                        <button onClick={allowRequestedRewrites}
                          className="bg-amber-200 border border-amber-400 text-amber-900 px-3 py-2 rounded-lg text-xs font-medium hover:bg-amber-300">
                          ✋ 요청 학생만 일괄 허용 ({rewriteReqCount}명)
                        </button>
                      )}
                      {needExtraCount > 0 && (
                        <button onClick={allowAllExtraRewrites}
                          className="bg-amber-100 border border-amber-300 text-amber-900 px-3 py-2 rounded-lg text-xs font-medium hover:bg-amber-200">
                          ✏️ 전체 추가 수정 허용 ({needExtraCount}명)
                        </button>
                      )}
                      {submittedCount > 0 && (
                        <>
                          <button onClick={() => setView('allFinal')}
                            className="bg-primary text-white px-3 py-2 rounded-lg text-xs font-semibold hover:bg-primary-dark">
                            📄 전체 최종본 한눈에 보기
                          </button>
                          {noCommentCount > 0 && !isImpersonating && (
                            <button onClick={bulkEncourageComment}
                              className="bg-yellow-100 border border-yellow-300 text-yellow-900 px-3 py-2 rounded-lg text-xs font-medium hover:bg-yellow-200">
                              📣 일괄 격려 코멘트 ({noCommentCount}명)
                            </button>
                          )}
                          <button onClick={regradeAll} disabled={bulkRegrading}
                            className="bg-blue-100 border border-blue-300 text-blue-900 px-3 py-2 rounded-lg text-xs font-medium hover:bg-blue-200 disabled:opacity-50">
                            🔄 전체 다시 평가 ({submittedCount}명)
                          </button>
                          {!isImpersonating && (
                            <button onClick={runGrammarBatch} disabled={grammarBusy}
                              className="bg-rose-100 border border-rose-300 text-rose-900 px-3 py-2 rounded-lg text-xs font-medium hover:bg-rose-200 disabled:opacity-50">
                              {grammarBusy ? `🔍 검사 중… ${grammarProg.done}/${grammarProg.total}` : '🔍 맞춤법 일괄 검사'}
                            </button>
                          )}
                          <button onClick={downloadExcel}
                            className="bg-white border border-primary text-primary px-3 py-2 rounded-lg text-xs font-medium hover:bg-primary-light">
                            📥 Excel 다운로드
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )
              })()}

              {/* 📚 step620: 우리 반 글 모음 — OFF면 채점 글 5편 이상일 때 켜기 카드, ON이면 상태 줄. 엿보기도 표시(버튼만 비활성) */}
              {(() => {
                const gradedCount = topicStudents.flatMap(g => g.items).filter(s => s.total_score != null).length
                const on = !!classInfo?.peer_share_enabled
                if (!on && gradedCount >= 5) {
                  return (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3">
                      <p className="text-sm text-emerald-900 leading-relaxed">
                        📚 이 주제 잘 쓴 글 5편을 반 친구들에게 보여줄까요? 닉네임으로만 보이고, 학생은 자기 글을 낸 뒤에만 볼 수 있어요.
                      </p>
                      <button onClick={enablePeerShare} disabled={peerBusy || isImpersonating}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 flex-shrink-0">
                        {peerBusy ? '켜는 중...' : '📚 우리 반 글 모음 켜기'}
                      </button>
                    </div>
                  )
                }
                if (on) {
                  const autoShown = (peerShare?.items || []).filter(x => x.source === 'auto').length
                  const added = (peerShare?.items || []).filter(x => x.source === 'added').length
                  // step655: 지금 반 친구들에게 보이는 글 묶음 — 서버 선정 결과(peerShare.items, 선정 규칙·API 불변)에 이 화면이 이미 가진
                  //   topicStudents(실명·닉네임·본문)를 붙여 한 줄씩. 실명은 교사 권한 범위, 미리보기는 학생 카드와 같은 렌더(닉네임만).
                  const subById = {}, profBySubId = {}
                  topicStudents.forEach(g => g.items.forEach(s => { subById[s.id] = s; profBySubId[s.id] = g.profile }))
                  const nickOf = (p) => String(p?.nickname == null ? '' : p.nickname).trim() || nicknameFromSeed(p?.username || p?.id)
                  const shownRows = (peerShare?.items || []).map((x, i) => ({
                    rank: i + 1, x, sub: subById[x.submissionId] || null, profile: profBySubId[x.submissionId] || null,
                  }))
                  const previewItems = shownRows.map(r => ({
                    key: r.rank, nickname: nickOf(r.profile), essay: r.sub?.essay_text || '', mine: false,
                    ...(classInfo?.peer_share_show_score ? { score: r.x.score } : {}),
                  }))
                  return (
                    <>
                      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        ✓ 우리 반 글 모음이 켜져 있어요. 자동 {autoShown}편 + 선생님 선택 {added}편. 학급 설정에서 끌 수 있어요.
                      </p>
                      <div className="bg-white rounded-2xl border border-emerald-200 p-4">
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                          <h3 className="font-bold text-emerald-900 text-sm">📚 지금 반 친구들에게 보이는 글 ({shownRows.length})</h3>
                          {shownRows.length > 0 && (
                            <button type="button" onClick={() => setPeerPreviewOpen(v => !v)}
                              className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1 rounded-full hover:bg-emerald-100">
                              {peerPreviewOpen ? '미리보기 닫기' : '👀 학생이 보는 화면 미리보기'}
                            </button>
                          )}
                        </div>
                        {peerShare === null ? (
                          <p className="text-xs text-gray-500">글 모음 상태를 불러오지 못했어요. 새로고침해 주세요.</p>
                        ) : shownRows.length === 0 ? (
                          <p className="text-xs text-gray-500">아직 보이는 글이 없어요. 점수가 있고 학부모 동의가 된 글이 생기면 잘 쓴 순서로 5편까지 자동으로 올라가요.</p>
                        ) : (
                          <div className="space-y-1">
                            {shownRows.map(r => (
                              <div key={r.x.submissionId} className="flex items-center gap-2 text-sm flex-wrap border-t border-gray-100 pt-1 first:border-t-0 first:pt-0">
                                <span className="text-xs font-bold text-emerald-700 w-6">#{r.rank}</span>
                                <span className="font-medium text-gray-900">{r.profile ? displayStudentNameWithNumber(r.profile) : '학생 정보 없음'}</span>
                                <span className="text-xs text-gray-500">({nickOf(r.profile)})</span>
                                <span className="text-xs text-gray-700 tabular-nums">{r.x.score != null ? `${r.x.score}점` : '점수 없음'}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${r.x.source === 'added' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{r.x.source === 'added' ? '선생님 선택' : '자동 선정'}</span>
                                {r.sub && !isImpersonating && (
                                  <button type="button" onClick={() => togglePeerShare(r.sub, false)} disabled={peerBusy}
                                    className="ml-auto text-xs text-gray-600 hover:text-red-600 hover:underline disabled:opacity-50">🙈 빼기</button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {peerPreviewOpen && shownRows.length > 0 && (
                          <div className="mt-3 border-t border-dashed border-emerald-200 pt-3">
                            <p className="text-[11px] text-gray-500 mb-2">학생 화면과 같은 카드예요. 닉네임만 보이고{classInfo?.peer_share_show_score ? ' 점수도 함께 보여요' : ' 점수는 안 보여요'}.</p>
                            <PeerShareCard items={previewItems} showScore={!!classInfo?.peer_share_show_score} />
                          </div>
                        )}
                      </div>
                    </>
                  )
                }
                return null
              })()}

              {/* 🌏 step632: 주제 요약 한 줄 — 전국 소개 N편(챌린지 주제만) · 반 친구들에게 N편(글 모음 ON만). 둘 다 없으면 미표시 */}
              {(() => {
                const parts = []
                if (showcaseStatus) parts.push(`🌏 전국 소개 ${showcaseStatus.counts.showing}편`)
                if (classInfo?.peer_share_enabled && peerShare) parts.push(`📚 반 친구들에게 ${peerShare.items.length}편`)
                if (parts.length === 0) return null
                return <p className="text-xs text-gray-600 px-1">{parts.join(' · ')}</p>
              })()}

              {/* step693: 점수 대기 글 한 번에 채점(반 전체 기준). 끝나면 이 주제 화면을 새로 불러온다 */}
              <PendingGradeBatch classId={classInfo?.id} disabled={isImpersonating || !hasApiKey || !classInfo?.id || bulkRegrading}
                onDone={() => openTopic(selectedTopic)} />

              {/* 🔄 일괄 재평가 진행 상황 */}
              {bulkRegrading && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-blue-900">🔄 학급 전체 재평가 진행 중...</span>
                    <span className="text-xs text-blue-700">{bulkProgress.done}/{bulkProgress.total}</span>
                  </div>
                  {/* 진행 바 */}
                  <div className="w-full bg-blue-100 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${bulkProgress.total > 0 ? (bulkProgress.done / bulkProgress.total) * 100 : 0}%` }} />
                  </div>
                  {bulkProgress.current && (
                    <p className="text-xs text-blue-800">처리 중: {bulkProgress.current}</p>
                  )}
                  {bulkProgress.failed.length > 0 && (
                    <p className="text-xs text-amber-700">
                      ⚠️ 실패 {bulkProgress.failed.length}개 (계속 진행 중)
                    </p>
                  )}
                </div>
              )}

              {topicStudents.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-500">
                  <p>학급에 학생이 없어요</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-5 shadow-sm space-y-2">
                  {topicStudents.map(g => {
                    // 미제출 학생
                    if (g.items.length === 0) {
                      return (
                        <div key={g.profile.id}
                          className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3 opacity-90">
                          {g.profile.number && (
                            <span className="text-xs text-gray-500 font-mono w-10 text-center shrink-0">{g.profile.number}번</span>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm text-gray-800">
                              {displayStudentName(g.profile)}
                              {isConsentLocked(g.profile) && (
                                <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-amber-100 text-amber-700"
                                  title="학부모 동의가 완료되면 실명으로 표시됩니다">🔒 동의 대기</span>
                              )}
                              <span className="ml-2 text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">미제출</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">@{g.profile.username}</div>
                          </div>
                          <div className="text-xs text-amber-700 w-32 text-right shrink-0">-</div>
                        </div>
                      )
                    }

                    // 제출 학생 — step579: attempt순 → 시간순(중복 attempt 행이 있어도 첫/최종이 자기모순 없게)
                    const sorted = [...g.items].sort((a,b) => new Date(a.created_at) - new Date(b.created_at))
                    const first = sorted[0]
                    const last = sorted[sorted.length - 1]
                    const isImproved = first.id !== last.id
                    const pasted = sorted.some(s => s.paste_detected)
                    const noComment = !sorted.some(s => s.teacher_comment)  // 🆕 코멘트 안 단 학생
                    return (
                      <button key={g.profile.id} onClick={() => openStudent(g)}
                        className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition flex items-center gap-3">
                        {g.profile.number && (
                          <span className="text-xs text-gray-500 font-mono w-10 text-center shrink-0">{g.profile.number}번</span>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">
                            {displayStudentName(g.profile)}
                            {isConsentLocked(g.profile) && (
                              <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-amber-100 text-amber-700"
                                title="학부모 동의가 완료되면 실명으로 표시됩니다">🔒 동의 대기</span>
                            )}
                            {pasted && <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">⚠️ 복붙</span>}
                            {sorted.some(s => s.is_fallback_graded) && (
                              <span className="ml-2 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full" title="메인 모델 한도로 보조 모델 채점됨 - 재평가 권장">
                                🔁 보조 채점
                              </span>
                            )}
                            {/* 🟣 step606: AI 안전 필터 차단으로 점수 없이 저장된 글 — 직접 읽고 코멘트 */}
                            {sorted.some(isBlockedSubmission) && (
                              <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full" title={TEACHER_BLOCKED_HINT}>
                                🟣 AI 평가 없음(필터)
                              </span>
                            )}
                            {/* step669: 채점 보류·실패 글 표식 */}
                            {sorted.some(isPendingGrade) && (
                              <span className="ml-2 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full" title={TEACHER_PENDING_HINT}>{TEACHER_PENDING_LABEL}</span>
                            )}
                            {sorted.some(isFailedGrade) && (
                              <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full" title={TEACHER_FAILED_HINT}>{TEACHER_FAILED_LABEL}</span>
                            )}
                            {noComment && (
                              <span className="ml-2 text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full" title="아직 담임 코멘트를 안 달았어요">
                                💬 코멘트 전
                              </span>
                            )}
                            {/* 🆕 step512: 수정 기회 요청·추가 기회 횟수 배지 */}
                            {last.rewrite_requested_at && !last.extra_rewrite_allowed && (
                              <span className="ml-2 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full"
                                title={`요청 시각: ${new Date(last.rewrite_requested_at).toLocaleString('ko-KR')}`}>
                                ✋ 수정 기회 요청
                              </span>
                            )}
                            {(() => {
                              const extraCount = g.items.filter(s => s.extra_rewrite_allowed).length
                              return extraCount > 0 && (
                                <span className="ml-2 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full"
                                  title="선생님이 추가로 준 수정 기회 횟수">
                                  ✚ 추가 기회 {extraCount}회
                                </span>
                              )
                            })()}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">@{g.profile.username}</div>
                        </div>
                        <div className="text-right text-xs w-32 shrink-0">
                          {/* step606: 점수 null(안전 필터 차단) 행은 "AI 평가 없음"으로 — "/100점"·null 비교 방지 */}
                          {isImproved ? (
                            <>
                              <div className="text-gray-500">첫 {first.total_score == null ? noScoreLabel(first, 'AI 평가 없음') : `${first.total_score}점`}</div>
                              <div className="font-bold">최종 {last.total_score == null ? <span className="text-purple-700">{noScoreLabel(last, 'AI 평가 없음')}</span> : `${last.total_score}/${last.max_score}점`}
                                {typeof last.total_score === 'number' && typeof first.total_score === 'number' && last.total_score > first.total_score && <span className="text-green-600 ml-1">↑{last.total_score - first.total_score}</span>}
                              </div>
                            </>
                          ) : (
                            last.total_score == null
                              ? <div className="font-bold text-purple-700">{noScoreLabel(last, 'AI 평가 없음')}</div>
                              : <div className="font-bold">{last.total_score}/{last.max_score}점</div>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {/* 🆕 전체 학생 최종본 한눈에 보기 (통독 모드) — 추가 fetch 없이 topicStudents 재사용 */}
          {view === 'allFinal' && selectedTopic && (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <button onClick={() => setView('topicStudents')} className="text-sm text-gray-600">← 학생 목록</button>
                <span className="hidden sm:inline text-xs text-gray-500">학생 이름을 누르면 상세(고쳐쓰기 기록)로 이동해요</span>
              </div>
              <div className="bg-primary-light rounded-2xl p-4">
                <div className="text-xs text-primary-dark">📅 {selectedTopic.date}</div>
                <h2 className="text-lg font-bold text-primary-dark">📄 전체 최종본 한눈에 보기</h2>
                <div className="text-xs text-primary-dark mt-1">
                  {selectedTopic.title} · ✅ {submittedStudents.length}명 최종본
                </div>
              </div>

              <div className="space-y-4">
                {topicStudents.map(g => {
                  // 미제출 학생
                  if (g.items.length === 0) {
                    return (
                      <div key={g.profile.id}
                        className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-2 flex-wrap">
                        {g.profile.number && (
                          <span className="text-xs text-gray-500 font-mono w-10 text-center">{g.profile.number}번</span>
                        )}
                        <span className="font-semibold text-gray-800">{displayStudentName(g.profile)}</span>
                        <span className="text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">미제출</span>
                      </div>
                    )
                  }
                  // 최종본 = 최대 attempt (기존 max-attempt 패턴 재사용)
                  const sorted = [...g.items].sort((a,b) => (a.attempt||1) - (b.attempt||1))
                  const last = sorted[sorted.length - 1]
                  const attemptNo = last.attempt || 1
                  const expanded = !!expandedEssays[g.profile.id]
                  const isLong = (last.essay_text || '').length > 200
                  return (
                    <div key={g.profile.id} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                      {/* 헤더: 번호·이름(클릭→상세) + 점수 */}
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <button onClick={() => openStudent(g)} className="text-left group">
                          <div className="flex items-center gap-2 flex-wrap">
                            {g.profile.number && (
                              <span className="text-xs text-gray-500 font-mono">{g.profile.number}번</span>
                            )}
                            <span className="font-bold text-base text-gray-900 group-hover:text-primary group-hover:underline underline-offset-2">
                              {displayStudentName(g.profile)}
                            </span>
                            {attemptNo >= 2 && (
                              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">수정본 {attemptNo - 1}차</span>
                            )}
                          </div>
                          <div className="text-xs text-gray-400 mt-0.5">눌러서 상세 보기 →</div>
                        </button>
                        {typeof last.total_score === 'number' && (
                          <div className="font-bold text-lg text-gray-900 flex-shrink-0">
                            {last.total_score}<span className="text-sm text-gray-400">/{last.max_score}점</span>
                          </div>
                        )}
                      </div>

                      {/* 글 제목(주제) */}
                      <div className="text-sm font-semibold text-gray-700 mt-3">📝 {selectedTopic.title}</div>

                      {/* 본문 — 통독용 큰 글씨, 길면 line-clamp + 더보기 */}
                      <div className="mt-1 bg-gray-50 rounded-lg p-4 text-[15px] leading-7 text-gray-800 whitespace-pre-wrap"
                        style={{
                          overflowWrap: 'anywhere', wordBreak: 'break-word',
                          ...((!expanded && isLong) ? { display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {})
                        }}>
                        {last.essay_text}
                      </div>
                      {isLong && (
                        <button
                          onClick={() => setExpandedEssays(prev => ({ ...prev, [g.profile.id]: !expanded }))}
                          className="mt-1 text-xs text-primary hover:underline">
                          {expanded ? '접기 ▲' : '더보기 ▼'}
                        </button>
                      )}

                      {/* AI 피드백 — 기본 접기 */}
                      {last.feedback_overall && (
                        <details className="mt-2 group">
                          <summary className="cursor-pointer text-sm font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-1 py-2 px-2 bg-gray-50 rounded-lg select-none list-none">
                            <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                            🤖 AI 피드백 보기
                          </summary>
                          <div className="mt-2 bg-blue-50 rounded-lg p-3 border border-blue-100 text-sm text-blue-900 break-keep leading-relaxed whitespace-pre-wrap">
                            {last.feedback_overall}
                          </div>
                        </details>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {view === 'studentDetail' && selectedStudent && selectedTopic && (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <button onClick={() => { setView('topicStudents'); setSelectedStudent(null); syncUrl(selectedTopic?.id); }} className="text-sm text-gray-600">← 학생 목록</button>
                {/* 🆕 이전/다음 학생 네비게이션 (키보드 ←/→도 가능) */}
                {submittedStudents.length > 1 && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      onClick={goPrevStudent}
                      disabled={currentStudentIdx <= 0}
                      className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                      ← 이전 학생
                    </button>
                    <span className="text-gray-500 px-1">
                      {currentStudentIdx + 1} / {submittedStudents.length}
                    </span>
                    <button
                      onClick={goNextStudent}
                      disabled={currentStudentIdx >= submittedStudents.length - 1}
                      className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                      다음 학생 →
                    </button>
                    {/* 키보드 단축키 안내 (공용 컴포넌트 — 데스크톱 전용, 펄스/끄기/교사별 dismiss 포함) */}
                    <KeyNavHint label="학생 글 넘기기" storageKey="lc-essaynav-hint-dismissed" teacherId={user?.id} />
                  </div>
                )}
              </div>
              <div className="bg-primary-light rounded-2xl p-4">
                <h2 className="text-lg font-bold text-primary-dark">
                  {displayStudentNameWithNumber(selectedStudent.profile)}
                  {isConsentLocked(selectedStudent.profile) && (
                    <span className="ml-2 align-middle text-[10px] font-normal px-1 py-0.5 rounded bg-amber-100 text-amber-700"
                      title="학부모 동의가 완료되면 실명으로 표시됩니다">🔒 동의 대기</span>
                  )}
                  {/* 🆕 step512: 추가 기회 부여 횟수 */}
                  {(() => {
                    const extraCount = selectedStudent.items.filter(s => s.extra_rewrite_allowed).length
                    return extraCount > 0 && (
                      <span className="ml-2 align-middle text-xs font-normal px-2 py-0.5 rounded-full bg-gray-100 text-gray-600"
                        title="선생님이 추가로 준 수정 기회 횟수">✚ 추가 기회 {extraCount}회</span>
                    )
                  })()}
                </h2>
                <div className="text-xs text-primary-dark mt-1">{selectedTopic.title} · {selectedTopic.date}</div>
              </div>

              {/* 🆕 최신 2개를 위에 병렬(직전=왼쪽, 최신=오른쪽), 그 이전 글은 아래로 */}
              {(() => {
                // step579: attempt순 → 시간순 단일 기준 — attempt=1 중복행(578 사고)에도 직전/최신이 시간 역전 없게
                const ordered = [...selectedStudent.items].sort((a,b) => new Date(a.created_at) - new Date(b.created_at))
                const topTwo = ordered.slice(-2)   // 최신 2개 (직전, 최신)
                const older = ordered.slice(0, -2)  // 그 이전 글들

                // step579: 라벨도 시간순 서수 — 중복행이 있어도 "첫 번째 글"은 하나
                const labelFor = (s) => {
                  const i = ordered.findIndex(x => x.id === s.id)
                  return i === 0 ? '📝 첫 번째 글' : i === 1 ? '✨ 수정본 (1차)' : `✨ 수정본 ${i}차`
                }

                const renderCard = (s, idxInOrdered) => {
                  const isLast = s.id === ordered[ordered.length - 1].id   // step579: attempt 값 비교 → id 비교(동률 4장 전부 isLast 되던 문제)
                  const showAllowBtn = isLast && (s.attempt||1) >= 2 && !s.extra_rewrite_allowed
                  const prevSub = ordered[idxInOrdered - 1]
                  const isRewrite = (s.attempt || 1) >= 2 && !!prevSub  // 🆕 step474: 수정본 + 직전 글 존재
                  const prevExample = prevSub?.example_text
                  const similarity = prevExample
                    ? calcSimilarity(s.essay_text, prevExample)
                    : { score: 0, matchedChars: 0, longestMatch: '' }
                  const isSuspicious = similarity.score >= 0.3
                  const isHighlySuspicious = similarity.score >= 0.5
                  return (
                    <div key={s.id} className={`bg-white rounded-2xl p-5 shadow-sm space-y-3 h-full min-w-0 ${
                      isHighlySuspicious ? 'border-2 border-red-400' : isSuspicious ? 'border-2 border-amber-400' : ''
                    }`}>
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <h3 className="font-bold text-sm">{labelFor(s)}</h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          {s.paste_detected && <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">⚠️ 복붙 {s.paste_count || 1}회</span>}
                          {s.is_fallback_graded && (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full" title={`채점 모델: ${s.graded_with_model || '?'} - 메인 모델 한도로 보조 모델 사용. 재평가 권장.`}>
                              🔁 보조 채점
                            </span>
                          )}
                          {/* step663: 구글 혼잡(503/429)으로 다른 AI에 넘겨 채점한 글 — 학생 화면과 같은 문구 */}
                          {s.grading_path === 'congestion' && (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full" title="구글 AI가 혼잡해 보조 AI로 바로 넘겨 채점했어요. 재평가하면 주 AI로 다시 채점돼요.">
                              ⚡ 구글이 혼잡해서 다른 AI가 채점했어요
                            </span>
                          )}
                          {/* 🟣 step606: AI 안전 필터 차단 — 점수 없이 저장. 코멘트·도장은 그대로 가능 */}
                          {isBlockedSubmission(s) && (
                            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full" title={TEACHER_BLOCKED_HINT}>
                              🟣 AI 평가 없음(필터)
                            </span>
                          )}
                          {/* step669: 채점 보류·실패 글 표식 */}
                          {isPendingGrade(s) && (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full" title={TEACHER_PENDING_HINT}>{TEACHER_PENDING_LABEL}</span>
                          )}
                          {/* step675: 대기 배지 설명 1줄(눈에 보이게) */}
                          {isPendingGrade(s) && (
                            <span className="basis-full text-xs text-amber-800 break-keep">{TEACHER_PENDING_HINT}</span>
                          )}
                          {isFailedGrade(s) && (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full" title={TEACHER_FAILED_HINT}>{TEACHER_FAILED_LABEL}</span>
                          )}
                        {isHighlySuspicious && (
                          <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full font-bold">
                            🚨 예시 유사도 {Math.round(similarity.score * 100)}%
                          </span>
                        )}
                        {isSuspicious && !isHighlySuspicious && (
                          <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full">
                            ⚠️ 예시 유사도 {Math.round(similarity.score * 100)}%
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 🆕 채점 시각 (작게) — 모델명은 숨김 */}
                    <div className="text-[11px] text-gray-500 -mt-2">
                      {s.re_graded_at ? (
                        <>🔄 재평가: {toKST(s.re_graded_at)}</>
                      ) : (
                        <>🤖 AI 채점: {toKST(s.created_at)}</>
                      )}
                    </div>

                    {/* 베껴쓰기 의심 경고 */}
                    {isSuspicious && (
                      <div className={`rounded-lg p-3 text-xs ${
                        isHighlySuspicious
                          ? 'bg-red-50 border border-red-200 text-red-900'
                          : 'bg-amber-50 border border-amber-200 text-amber-900'
                      }`}>
                        <div className="font-bold mb-1">
                          {isHighlySuspicious ? '🚨 AI 예시를 거의 그대로 베낀 것으로 의심됨' : '⚠️ AI 예시와 일부 일치'}
                        </div>
                        <div>
                          이전에 제공된 AI 예시 작품과 {Math.round(similarity.score * 100)}%가 일치합니다.
                          {similarity.longestMatch && (
                            <span className="block mt-1">가장 긴 일치 부분: "<span className="font-mono bg-white px-1 rounded">{similarity.longestMatch}{similarity.longestMatch.length === 30 ? '...' : ''}</span>"</span>
                          )}
                        </div>
                      </div>
                    )}

                    {s.corrections?.length > 0 && (
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full inline-block">
                        맞춤법/띄어쓰기 {s.corrections.length}개
                      </span>
                    )}
                    {/* step601: 첫 글 전용 맞춤법 검사가 피크로 보류된 글 — 표시만(폴링 없음). 밑줄이 적어 보이는 이유 설명용 */}
                    {s.strict_status === 'pending' && (
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full inline-block ml-1" title="제출이 몰려 맞춤법 전용 검사를 잠시 뒤로 미뤘어요. 학생 화면이 열려 있으면 몇 분 안에, 아니면 다음 날 새벽에 보완돼요.">
                        ⏳ 맞춤법 보완 대기
                      </span>
                    )}
                    {/* 🆕 맞춤법 AI 보조 안내 + 다시 검사(재평가) 배너 — 기존 regradeOne 재사용 */}
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-start gap-2 flex-wrap">
                      <p className="text-sm text-amber-800 leading-snug flex-1 min-w-[140px]">{GRAMMAR_NOTICE_TEACHER}</p>
                      {!isImpersonating && (
                        <button onClick={() => recheckGrammarOne(s)}
                          disabled={grammarOneId === s.id || bulkRegrading || grammarBusy}
                          className="text-xs bg-white border border-rose-300 text-rose-700 px-2.5 py-1 rounded-lg hover:bg-rose-50 transition disabled:opacity-50 whitespace-nowrap">
                          {grammarOneId === s.id ? '🔍 검사 중...' : '🔍 맞춤법만 다시 검사'}
                        </button>
                      )}
                      <button onClick={() => regradeOne(s, displayStudentName(selectedStudent.profile))}
                        disabled={regrading === s.id || bulkRegrading}
                        className="text-xs bg-amber-600 text-white px-2.5 py-1 rounded-lg hover:bg-amber-700 transition disabled:opacity-50 whitespace-nowrap">
                        {regrading === s.id ? '🔄 평가 중...' : '🔄 다시 평가하기'}
                      </button>
                    </div>
                    {/* 🆕 step474: 수정본에만 "바뀐 부분" 초록 형광펜 토글 (첫 글·직전 글 없는 카드는 없음) */}
                    {isRewrite && (
                      <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer select-none flex-wrap">
                        <input type="checkbox" checked={showDiffAdded} onChange={e => setShowDiffAdded(e.target.checked)} />
                        <span>🔍 지난 글에서 바뀐 부분 표시</span>
                        <span className="text-gray-400">초록 형광펜 = 새로 쓰거나 바뀐 부분</span>
                      </label>
                    )}
                    <div className={`bg-gray-50 rounded-lg p-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      ordered.length >= 2 ? 'lg:h-[420px] lg:overflow-y-auto' : ''
                    }`}
                      style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                      dangerouslySetInnerHTML={{__html: applyGrammar(s.essay_text, s.corrections,
                        isRewrite && showDiffAdded ? calcAddedRanges(prevSub.essay_text, s.essay_text) : undefined)}} />

                    {/* 🆕 담임 코멘트 — 학생 글 바로 아래 (가까이) */}
                    <TeacherCommentBox
                      submission={s}
                      studentName={displayStudentName(selectedStudent.profile)}
                      onUpdated={() => openTopic(selectedTopic, selectedStudent.profile.id)}
                      disabled={isImpersonating}
                      maskNames={topicStudents.map(g => g.profile.realname).filter(Boolean)}
                      classStudentIds={topicStudents.map(g => g.profile.id).filter(Boolean)}
                    />

                    {/* 🆕 담임 확인 도장 (코멘트와 동일 경로·가드) */}
                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      <span className="text-xs text-gray-500 mr-1">도장</span>
                      {isImpersonating ? (
                        s.teacher_stamp
                          ? <span className="text-xs bg-primary-light text-primary-dark px-2 py-1 rounded-full">{stampLabel(s.teacher_stamp) || '없음'}</span>
                          : <span className="text-xs text-gray-400">없음</span>
                      ) : (
                        STAMPS.map(st => {
                          const active = s.teacher_stamp === st.key
                          return (
                            <button key={st.key} type="button" onClick={() => toggleStamp(s, st.key)}
                              className={`text-xs px-2 py-1 rounded-full border transition ${active ? 'bg-primary text-white border-primary' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}>
                              {st.label}
                            </button>
                          )
                        })
                      )}
                    </div>

                    {/* 🌏 step632: 전국 소개 배지(읽기 전용) — 글 모음 행이 있으면 그 줄 끝에, 없으면 챌린지 주제일 때만 별도 줄 */}
                    {(() => {
                      const b = showcaseBadge(showcaseStatus?.items?.[s.id])
                      if (!b) return null
                      const cls = b.tone === 'sky' ? 'bg-sky-100 text-sky-700' : b.tone === 'red' ? 'bg-red-100 text-red-700' : 'bg-gray-200 text-gray-600'
                      const badge = <span title={b.title} className={`text-xs px-2 py-0.5 rounded-full ${cls}`}>{b.text}</span>
                      const peerRowShown = !!classInfo?.peer_share_enabled && s.total_score != null && !isConsentLocked(selectedStudent.profile)
                      if (peerRowShown) return null   // 아래 글 모음 행 안에서 렌더
                      return <div className="flex items-center gap-2 flex-wrap mt-2">{badge}</div>
                    })()}

                    {/* 📚 step620: 글 모음 추가/빼기 — 학급 ON일 때만. 동의 전 글은 안내, 점수 없는 글은 버튼 없음. 엿보기는 배지만(도장 행 관행) */}
                    {!!classInfo?.peer_share_enabled && s.total_score != null && (() => {
                      const shown = (peerShare?.items || []).some(x => x.submissionId === s.id)
                      const isAuto = (peerShare?.autoIds || []).includes(s.id)
                      if (isConsentLocked(selectedStudent.profile)) {
                        return <p className="text-xs text-gray-400 mt-2">📚 학부모 동의 전이라 공유할 수 없어요</p>
                      }
                      const sb = showcaseBadge(showcaseStatus?.items?.[s.id])   // step632: 같은 줄 끝에 전국 소개 배지
                      const sbCls = sb ? (sb.tone === 'sky' ? 'bg-sky-100 text-sky-700' : sb.tone === 'red' ? 'bg-red-100 text-red-700' : 'bg-gray-200 text-gray-600') : ''
                      return (
                        <div className="flex items-center gap-2 flex-wrap mt-2">
                          <span className="text-xs text-gray-500">글 모음</span>
                          {shown && isAuto && <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">📚 자동 선정</span>}
                          {isImpersonating ? (
                            <span className="text-xs text-gray-400">{shown ? '보이는 중' : '안 보임'}</span>
                          ) : shown ? (
                            <button type="button" onClick={() => togglePeerShare(s, false)} disabled={peerBusy}
                              className="text-xs px-2 py-1 rounded-full border bg-white text-gray-600 border-gray-200 hover:bg-gray-50 disabled:opacity-50">
                              🙈 글 모음에서 빼기
                            </button>
                          ) : (
                            <button type="button" onClick={() => togglePeerShare(s, true)} disabled={peerBusy}
                              className="text-xs px-2 py-1 rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 disabled:opacity-50">
                              📌 글 모음에 추가
                            </button>
                          )}
                          {sb && <span title={sb.title} className={`text-xs px-2 py-0.5 rounded-full ${sbCls}`}>{sb.text}</span>}
                        </div>
                      )
                    })()}

                    {/* 🆕 AI 점수·피드백 — 열고 닫기 (기본 열림) */}
                    {/* 🆕 step437: relative 래퍼 — 점수 조정 팝오버를 details 밖에 절대배치(접힘 상태에서도 보이게) */}
                    <div className="relative">
                    <details className="group">
                      <summary className="cursor-pointer text-sm font-semibold text-gray-700 hover:text-gray-900 flex items-center gap-1 py-2 px-2 bg-gray-50 rounded-lg select-none list-none">
                        <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                        🤖 AI 점수·피드백 보기
                        {/* 🆕 step436: 조정 점수(teacher_score) 있으면 대표로, AI 점수는 작게 병기. AI 점수 컬럼은 불변 */}
                        <span className="ml-auto flex items-center gap-1.5">
                          {s.teacher_score != null ? (
                            <>
                              <span className="font-bold text-gray-900">{s.teacher_score}/{s.max_score}점</span>
                              <span className="text-xs font-normal text-gray-400">AI 채점 {s.total_score}점</span>
                            </>
                          ) : s.total_score == null ? (
                            <span className="font-bold text-purple-700" title={noScoreHint(s, TEACHER_BLOCKED_HINT)}>{noScoreLabel(s, 'AI 평가 없음(필터)')}</span>
                          ) : (
                            <span className="font-bold text-gray-900">{s.total_score}/{s.max_score}점</span>
                          )}
                          {!isImpersonating && s.total_score != null && (
                            <>
                              <button aria-label="점수 조정"
                                onClick={e => { e.preventDefault(); e.stopPropagation(); setEditingScoreId(s.id); setScoreDraft(String(s.teacher_score ?? s.total_score ?? '')) }}
                                className="text-xs p-1 rounded hover:bg-gray-200">✏️</button>
                              {s.teacher_score != null && (
                                <button aria-label="조정 점수 되돌리기"
                                  onClick={e => { e.preventDefault(); e.stopPropagation(); revertTeacherScore(s) }}
                                  className="text-xs p-1 rounded hover:bg-gray-200">↺</button>
                              )}
                            </>
                          )}
                        </span>
                      </summary>
                      <div className="space-y-3 mt-2">

                    {Array.isArray(s.scores) && (
                      <div className="space-y-2">
                        {s.scores.map((sc, idx) => {
                          const r = selectedTopic.rubrics[idx] || { name: `기준 ${idx+1}`, score: 25 }
                          const pct = Math.round((sc / r.score) * 100)
                          const isFull = sc >= r.score
                          const reason = Array.isArray(s.rubric_reasons) ? s.rubric_reasons[idx] : null
                          const barColor = pct >= 80 ? 'bg-green-500' : pct >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                          return (
                            <div key={idx} className="bg-gray-50 rounded-lg p-3 border border-gray-100 lg:min-h-[150px]">
                              <div className="flex justify-between text-sm mb-1">
                                <span className="text-gray-800 font-semibold">
                                  {r.name}
                                  {isFull && <span className="ml-1 text-green-600">✓</span>}
                                </span>
                                <span className={`font-bold ${isFull ? 'text-green-700' : 'text-gray-700'}`}>
                                  {sc}/{r.score}점
                                </span>
                              </div>
                              {r.hint && <div className="text-xs text-gray-500 mb-1.5">📌 {r.hint}</div>}
                              <div className="bg-gray-200 rounded-full h-2 overflow-hidden">
                                <div className={`${barColor} h-full transition-all`} style={{width: pct + '%'}} />
                              </div>
                              {/* 🆕 점수 근거 (와이프 피드백: 왜 감점됐는지) */}
                              {reason ? (
                                <p className="text-xs text-gray-700 leading-relaxed break-keep bg-white rounded p-2 border border-gray-200 mt-2">
                                  <span className="font-semibold text-gray-800">💡 이유: </span>
                                  {reason}
                                </p>
                              ) : !isFull ? (
                                <p className="text-xs text-amber-700 leading-relaxed bg-amber-50 rounded p-2 border border-amber-200 mt-2">
                                  ⚠️ 점수 근거가 기록되지 않았어요. 재평가하면 채워집니다.
                                </p>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div className="space-y-2 text-sm pt-3 border-t">
                      <div className="bg-blue-50 rounded-lg p-3 border border-blue-100">
                        <h4 className="font-bold mb-1 text-blue-900 text-sm">💬 종합 의견</h4>
                        <p className="text-blue-900 break-keep leading-relaxed">{s.feedback_overall}</p>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3 border border-green-100">
                        <h4 className="font-bold mb-1 text-green-900 text-sm">⭐ 잘한 점</h4>
                        <FeedbackList text={s.feedback_good} color="green" />
                      </div>
                      <div className="bg-amber-50 rounded-lg p-3 border border-amber-100">
                        <h4 className="font-bold mb-1 text-amber-900 text-sm">🌱 발전시킬 점</h4>
                        <FeedbackList text={s.feedback_improve} color="amber" />
                      </div>

                      {/* 🆕 발전점 구체 예시 (와이프 피드백: 어떻게 고치면 좋을지) */}
                      {Array.isArray(s.improve_examples) && s.improve_examples.length > 0 && (
                        <div className="bg-purple-50 rounded-lg p-3 border-2 border-purple-200">
                          <h4 className="font-bold mb-2 text-purple-900 text-sm">✏️ 이렇게 바꿔보면 어떨까요?</h4>
                          <p className="text-xs text-purple-700 mb-2">학생이 보는 화면에 함께 표시되는 예시예요.</p>
                          <div className="space-y-2">
                            {s.improve_examples.map((ex, exIdx) => (
                              <div key={exIdx} className="bg-white rounded-lg border border-purple-200 overflow-hidden">
                                <div className="px-3 py-2 bg-red-50 border-b border-red-100">
                                  <div className="text-[11px] text-red-700 font-semibold mb-0.5">현재</div>
                                  <p className="text-sm text-gray-800 break-keep">{ex.original}</p>
                                </div>
                                <div className="px-3 py-2 bg-green-50 border-b border-green-100">
                                  <div className="text-[11px] text-green-700 font-semibold mb-0.5">예시</div>
                                  <p className="text-sm text-gray-900 break-keep leading-relaxed">{ex.suggested}</p>
                                </div>
                                {ex.reason && (
                                  <div className="px-3 py-1.5 bg-purple-50 border-t border-purple-100">
                                    <p className="text-[11px] text-purple-700 break-keep">💡 {ex.reason}</p>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                      </div>
                    </details>
                    {/* 🆕 step437: 점수 조정 팝오버 — details 밖 절대배치라 접힘/펼침 무관하게 ✏️ 즉시 표시.
                        바깥 클릭·ESC 닫기(아래 useEffect). 저장·검증·재조회 로직은 step436 그대로 */}
                    {editingScoreId === s.id && (
                      <div ref={scorePopoverRef}
                        className="absolute right-0 top-10 z-20 w-72 bg-white border border-gray-200 rounded-xl shadow-lg p-3"
                        onClick={e => e.stopPropagation()}>
                        {/* step438: 2줄 구성 — 1줄 라벨+입력 / 2줄 안내(좌)+취소·저장(우) */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-600 shrink-0">조정 점수(0~100):</span>
                          <input type="number" min={0} max={100} step={1} value={scoreDraft} autoFocus
                            onChange={e => setScoreDraft(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveTeacherScore(s) }}
                            className="w-20 text-sm border border-gray-200 rounded-lg px-2 py-1" />
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-2.5">
                          <p className="text-[11px] text-gray-400 leading-snug">AI 점수는 그대로 남고 함께 표시돼요</p>
                          <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => setEditingScoreId(null)}
                              className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600">취소</button>
                            <button onClick={() => saveTeacherScore(s)}
                              className="text-xs bg-primary text-white font-semibold px-3 py-1.5 rounded-lg">저장</button>
                          </div>
                        </div>
                      </div>
                    )}
                    </div>

                    {/* 이 글이 학생에게 제공한 AI 예시 작품 */}
                    {s.example_text && (
                      <details className="pt-3 border-t">
                        <summary className="cursor-pointer text-sm font-bold text-purple-700 hover:text-purple-900">
                          📖 이 글에 대해 AI가 학생에게 보여준 예시 작품 보기
                        </summary>
                        <div className="mt-2 bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm whitespace-pre-wrap leading-relaxed text-purple-900">
                          {s.example_text}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          💡 다음 수정본이 이 예시와 비슷하다면 베껴 썼을 가능성이 있어요
                        </p>
                      </details>
                    )}

                    {/* 🆕 step512: 학생이 수정 기회를 요청한 글 표시 — 허용하면 자동 소멸 */}
                    {isLast && s.rewrite_requested_at && !s.extra_rewrite_allowed && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-2 rounded text-center"
                        title={`요청 시각: ${new Date(s.rewrite_requested_at).toLocaleString('ko-KR')}`}>
                        ✋ 학생이 수정 기회를 요청했어요
                      </div>
                    )}
                    {showAllowBtn && (
                      <button onClick={() => allowExtraRewrite(s)}
                        className="w-full py-2 bg-purple-100 text-purple-700 rounded-lg font-medium text-sm hover:bg-purple-200">
                        ✏️ 이 학생에게 추가 수정 허용
                      </button>
                    )}
                    {isLast && s.extra_rewrite_allowed && (
                      <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs p-2 rounded text-center">
                        ✓ 추가 수정 허용됨 (학생이 다시 쓰기 가능)
                      </div>
                    )}

                    {/* 🔄 재평가 + 🗑️ 쓰레기통 (선생님만) */}
                    <div className="flex gap-2">
                      <button onClick={() => regradeOne(s, displayStudentName(selectedStudent.profile))}
                        disabled={regrading === s.id || bulkRegrading}
                        className="flex-1 py-2 bg-blue-50 text-blue-700 rounded-lg text-xs hover:bg-blue-100 transition disabled:opacity-50">
                        {regrading === s.id ? '🔄 평가 중...' : '🔄 이 글 다시 평가'}
                      </button>
                      <button onClick={() => moveToTrash(s.id, displayStudentName(selectedStudent.profile))}
                        disabled={regrading === s.id || bulkRegrading}
                        className="flex-1 py-2 bg-gray-100 text-gray-600 rounded-lg text-xs hover:bg-red-100 hover:text-red-700 transition disabled:opacity-50">
                        🗑️ 쓰레기통으로
                      </button>
                    </div>

                    {/* 🆕 재평가 결과 안내 (와이프 피드백: 화면 그대로 유지) */}
                    {regradeResult && regradeResult.subId === s.id && (
                      <div className="bg-green-50 border-2 border-green-300 rounded-lg p-3 animate-pulse">
                        <div className="text-sm font-bold text-green-900 mb-1">✅ 재평가 완료!</div>
                        <div className="text-xs text-green-800 flex items-center gap-2 flex-wrap">
                          <span>이전: <strong>{regradeResult.oldScore ?? '-'}</strong>/{regradeResult.maxScore}</span>
                          <span className="text-green-600">→</span>
                          <span>새 점수: <strong>{regradeResult.newScore}</strong>/{regradeResult.maxScore}</span>
                          {typeof regradeResult.oldScore === 'number' && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              regradeResult.newScore > regradeResult.oldScore ? 'bg-green-200 text-green-900' :
                              regradeResult.newScore < regradeResult.oldScore ? 'bg-red-200 text-red-900' :
                              'bg-gray-200 text-gray-700'
                            }`}>
                              {regradeResult.newScore > regradeResult.oldScore ? '↑' :
                               regradeResult.newScore < regradeResult.oldScore ? '↓' : '='}
                              {regradeResult.newScore - regradeResult.oldScore !== 0 && (
                                ` ${regradeResult.newScore - regradeResult.oldScore > 0 ? '+' : ''}${regradeResult.newScore - regradeResult.oldScore}점`
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                      {/* 재평가된 글이면 이전 점수 표시 */}
                      {s.re_graded_at && s.previous_total_score !== null && s.previous_total_score !== undefined && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-gray-500 hover:text-gray-700">
                            📊 이전 평가 보기 ({s.previous_total_score}/{s.previous_max_score}점)
                          </summary>
                          <div className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2 text-gray-700">
                            <div className="text-xs">
                              이전 채점: <strong>{s.previous_total_score}/{s.previous_max_score}점</strong>
                              {s.re_graded_at && (
                                <span className="ml-2 text-gray-500">
                                  · {new Date(s.re_graded_at).toLocaleString('ko-KR')} 재평가
                                </span>
                              )}
                            </div>
                            {s.previous_feedback_overall && (
                              <div>
                                <div className="font-semibold text-xs mb-0.5">종합의견 (이전)</div>
                                <p className="whitespace-pre-wrap">{s.previous_feedback_overall}</p>
                              </div>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  )
                }

                return (
                  <>
                    {/* 최신 2개: 직전(왼쪽) vs 최신(오른쪽) 병렬 — 카드 라벨로 위치를 분명히(모호한 ← 제거) */}
                    {/* 1칸뿐(수정 안 한 학생)이면 비교 안내 자체를 숨김 */}
                    {topTwo.length >= 2 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600 mb-2 bg-blue-50 border border-blue-100 rounded-lg py-2 px-3">
                        <span className="text-gray-500">🔍 나란히 비교</span>
                        <span className="font-semibold text-gray-800">{labelFor(topTwo[0])}</span>
                        <span className="text-sm text-blue-400 font-bold">↔</span>
                        <span className="font-semibold text-gray-800">{labelFor(topTwo[1])}</span>
                        {older.length > 0 && (
                          <span className="text-gray-400 sm:ml-auto">더 이전 글은 아래 [📂 이전 글 더 보기]에 있어요</span>
                        )}
                      </div>
                    )}
                    <div className={`grid gap-4 items-stretch ${topTwo.length >= 2 ? 'lg:grid-cols-2' : ''}`}>
                      {topTwo.map(s => renderCard(s, ordered.indexOf(s)))}
                    </div>

                    {/* 그 이전 글들 — 아래에 세로로 (최신순) */}
                    {older.length > 0 && (
                      <details className="mt-4" open={false}>
                        <summary className="cursor-pointer text-sm font-semibold text-gray-600 hover:text-gray-900 py-2 px-2 bg-gray-50 rounded-lg select-none">
                          📂 이전 글 더 보기 ({older.length}개)
                        </summary>
                        <div className="space-y-4 mt-3">
                          {[...older].reverse().map(s => renderCard(s, ordered.indexOf(s)))}
                        </div>
                      </details>
                    )}
                  </>
                )
              })()}
            </>
          )}
        </main>
      </div>

      {/* 🆕 step293: 맞춤법 일괄 검사 우하단 토스트(비차단) — 진행 중 미니 진행바 / 완료 메시지 */}
      {(grammarBusy || grammarToast) && (
        <div className="fixed bottom-4 right-4 z-50 bg-white shadow-xl border border-gray-200 rounded-xl px-4 py-3 text-sm max-w-xs">
          {grammarBusy ? (
            <div>
              <div className="font-semibold text-gray-800">🔍 맞춤법 검사 중… {grammarProg.done}/{grammarProg.total}</div>
              <div className="h-1.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-rose-500 transition-all"
                  style={{ width: `${grammarProg.total > 0 ? (grammarProg.done / grammarProg.total) * 100 : 0}%` }} />
              </div>
              <p className="text-[11px] text-gray-500 mt-1.5">다른 글을 보셔도 계속 진행돼요.</p>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              {grammarToast.targetStudentId ? (
                <button
                  onClick={() => goToGrammarTarget(grammarToast.targetStudentId)}
                  className="flex-1 text-left text-gray-800 hover:text-primary-dark cursor-pointer"
                  title="이 학생 글로 이동"
                >
                  {grammarToast.msg} <span className="text-primary underline whitespace-nowrap">글 보기 →</span>
                </button>
              ) : (
                <span className="flex-1 text-gray-800">{grammarToast.msg}</span>
              )}
              <button onClick={() => setGrammarToast(null)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">✖</button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

// ============================================
// 🆕 담임 코멘트 박스 (와이프 피드백)
// 학생 글 1편당 코멘트 1개. 작성·수정·삭제 가능.
// 임퍼소네이션 중에는 작성 차단 (disabled prop).
// ============================================
function TeacherCommentBox({ submission, studentName, onUpdated, disabled, maskNames = [], classStudentIds = [] }) {
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(submission.teacher_comment || '')
  const [saving, setSaving] = useState(false)
  const [templates, setTemplates] = useState([])
  const [suggesting, setSuggesting] = useState(false)
  const [suggestions, setSuggestions] = useState([])

  // ✨ AI 추천: 내 기존 코멘트 말투를 학습해 이 글에 맞는 초안 생성
  const fetchSuggestions = async () => {
    // 키 서버격리(step153~): 키 미등록이면 서버가 명확한 에러 반환 → catch에서 안내
    setSuggesting(true)
    setSuggestions([])
    try {
      // 내가 쓴 최근 코멘트 15개 (말투 샘플) — RLS로 내 학급만 조회됨
      // step686: 학급 학생 id 조건을 건다. 종전에는 조건 없이 읽어 정책(RLS)만으로 걸러졌고, 그래서 표 전체를 훑었다(인덱스 미사용).
      //   id를 못 받은 경우(빈 배열)는 종전 조회 그대로.
      let recentQ = supabase.from('submissions')
        .select('teacher_comment')
        .not('teacher_comment', 'is', null)
        .neq('id', submission.id)
      if (classStudentIds.length > 0) recentQ = recentQ.in('user_id', classStudentIds)
      const { data: recent } = await recentQ
        .order('teacher_comment_at', { ascending: false })
        .limit(15)

      // 학생 이름 마스킹 (개인정보 — AI에 이름 안 보냄)
      const mask = (t) => {
        let out = t
        maskNames.forEach(n => {
          if (n && n.length >= 2) out = out.split(n).join('○○')
        })
        return out
      }
      const styleSamples = (recent || []).map(r => mask(r.teacher_comment)).filter(Boolean)

      const r = await callAI('commentSuggest', {
        styleSamples,
        essay: submission.essay_text,
        score: submission.total_score,
        max: submission.max_score,
        aiOverall: submission.feedback_overall,
        aiImprove: submission.feedback_improve,
      })
      setSuggestions(Array.isArray(r.comments) ? r.comments : [])
    } catch (e) {
      alert('추천 생성 실패: ' + (e.message || '잠시 후 다시 시도해주세요'))
    }
    setSuggesting(false)
  }

  // 자주 쓰는 코멘트 (localStorage)
  const TPL_KEY = 'teacher_comment_templates'
  const DEFAULT_TPLS = [
    '글이 점점 좋아지고 있어요! 꾸준히 쓰는 모습이 멋져요. 👍',
    '구체적인 표현이 정말 인상 깊었어요. 다음 글도 기대할게요!',
    'AI 피드백을 읽고 한 가지만 골라 고쳐쓰기에 도전해볼까요?',
    '솔직한 마음이 잘 느껴지는 글이었어요. 선생님이 감동했어요. 💛',
  ]
  useEffect(() => {
    try {
      const stored = localStorage.getItem(TPL_KEY)
      setTemplates(stored ? JSON.parse(stored) : DEFAULT_TPLS)
    } catch { setTemplates(DEFAULT_TPLS) }
  }, [])
  const saveTemplates = (next) => {
    setTemplates(next)
    try { localStorage.setItem(TPL_KEY, JSON.stringify(next)) } catch {}
  }
  const insertTemplate = (t) => {
    setContent(prev => prev.trim() ? prev.trimEnd() + '\n' + t : t)
  }
  const addCurrentAsTemplate = () => {
    const t = content.trim()
    if (!t) return alert('저장할 문구를 먼저 입력해주세요!')
    if (templates.includes(t)) return alert('이미 저장된 문구예요.')
    saveTemplates([...templates, t])
  }
  const removeTemplate = (idx) => {
    saveTemplates(templates.filter((_, i) => i !== idx))
  }

  // submission 바뀌면 초기값 동기화
  useEffect(() => {
    setContent(submission.teacher_comment || '')
    setEditing(false)
  }, [submission.id, submission.teacher_comment])

  const hasComment = !!submission.teacher_comment
  const updatedAt = submission.teacher_comment_at

  const save = async () => {
    if (disabled) return
    const trimmed = content.trim()
    if (!trimmed) return alert('코멘트를 입력해주세요!')
    setSaving(true)
    try {
      const { error } = await supabase.from('submissions').update({
        teacher_comment: trimmed,
        teacher_comment_at: new Date().toISOString()
      }).eq('id', submission.id)
      if (error) throw error
      // 🔔 step358: 알림 센터 2차 — 학생에게 코멘트 도착 알림(비차단, 실패해도 저장 무관).
      // 코멘트 내용은 p_body에 넣지 않음(알림함 노출 방지, 클릭해서 보게). 임퍼소네이션은 disabled 조기 return으로 차단됨.
      try {
        await sendNotification({
          p_recipient: submission.user_id,
          p_type: 'teacher_comment',
          p_title: '선생님이 내 글에 코멘트를 남겼어요',
          p_link: '/student/history'
        })
      } catch (e) { console.warn('코멘트 알림 발송 실패:', e?.message) }
      setEditing(false)
      if (onUpdated) await onUpdated()
    } catch (e) {
      alert('저장 실패: ' + e.message)
    }
    setSaving(false)
  }

  const remove = async () => {
    if (disabled) return
    if (!confirm(`${studentName} 학생의 코멘트를 지울까요?`)) return
    setSaving(true)
    try {
      const { error } = await supabase.from('submissions').update({
        teacher_comment: null,
        teacher_comment_at: null
      }).eq('id', submission.id)
      if (error) throw error
      setContent('')
      setEditing(false)
      if (onUpdated) await onUpdated()
    } catch (e) {
      alert('삭제 실패: ' + e.message)
    }
    setSaving(false)
  }

  // 작성 모드 — 데스크탑(lg+)은 하단 고정 패널, 모바일은 제자리 인라인
  // (모바일에서 fixed bottom은 가상 키보드에 가려지는 문제가 있어 인라인으로)
  if (editing) {
    const editorBody = (
      <>
        <div className="flex items-center justify-between flex-wrap gap-1">
          <h4 className="text-sm font-bold text-yellow-900">
            💬 {studentName} {(submission.attempt||1) === 1 ? '첫 글' : `수정본`} 코멘트 {hasComment ? '수정' : '작성'}
          </h4>
          <span className="text-[10px] text-yellow-700">학생에게 그대로 보입니다</span>
        </div>
        {/* 자주 쓰는 문구 + AI 추천 */}
        <div className="flex flex-wrap gap-1.5 items-center">
          <button
            onClick={fetchSuggestions}
            disabled={suggesting}
            className="inline-flex items-center gap-1 bg-primary/10 border border-primary/30 text-primary rounded-full px-2.5 py-0.5 text-[11px] font-semibold hover:bg-primary/20 disabled:opacity-50"
            title="내가 평소 쓰는 말투로, 이 글에 맞는 코멘트를 추천받아요">
            {suggesting ? '추천 만드는 중...' : '✨ 추천 받기'}
          </button>
          {templates.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-1 bg-yellow-100 border border-yellow-300 rounded-full pl-2.5 pr-1 py-0.5 text-[11px] text-yellow-900 max-w-[260px]">
              <button onClick={() => insertTemplate(t)} className="truncate hover:underline" title={t}>
                {t.length > 22 ? t.slice(0, 22) + '…' : t}
              </button>
              <button onClick={() => removeTemplate(i)} className="text-yellow-500 hover:text-red-600 px-0.5" title="이 문구 삭제">×</button>
            </span>
          ))}
        </div>
        {/* AI 추천 결과 — 클릭하면 삽입 */}
        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            {suggestions.map((sug, i) => (
              <button key={i}
                onClick={() => { insertTemplate(sug); }}
                className="w-full text-left text-xs text-gray-800 bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-lg px-3 py-2 transition-colors leading-relaxed break-keep">
                {sug}
              </button>
            ))}
            <p className="text-[10px] text-gray-400">초안이에요 — 선생님 마음을 담아 다듬어 주세요.</p>
          </div>
        )}
        <textarea
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={`${studentName} 학생에게 하고 싶은 말을 적어주세요...\n(예: 비유 표현이 정말 좋았어요! 다음엔 결말을 좀 더 자세히 써보면 어떨까요?)`}
          rows="3"
          className="w-full p-2 border border-yellow-300 rounded text-sm leading-relaxed bg-white"
        />
        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <span className={`text-[11px] ${content.length > 1000 ? 'text-red-600' : 'text-gray-500'}`}>
              {content.length}자 {content.length > 1000 && '(너무 길어요)'}
            </span>
            <button
              onClick={addCurrentAsTemplate}
              disabled={!content.trim()}
              className="text-[11px] text-yellow-700 hover:text-yellow-900 underline disabled:opacity-40"
              title="지금 쓴 문구를 자주 쓰는 문구로 저장">
              + 문구 저장
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setContent(submission.teacher_comment || ''); setEditing(false) }}
              disabled={saving}
              className="text-xs px-3 py-1.5 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50">
              취소
            </button>
            <button
              onClick={save}
              disabled={saving || !content.trim() || content.length > 1000}
              className="text-xs px-4 py-1.5 bg-yellow-600 text-white rounded font-semibold hover:bg-yellow-700 disabled:opacity-50">
              {saving ? '저장 중...' : '💾 저장'}
            </button>
          </div>
        </div>
      </>
    )

    return (
      <>
        {/* 모바일: 제자리 인라인 편집 */}
        <div className="lg:hidden bg-yellow-50 border-2 border-yellow-300 rounded-lg p-3 space-y-2">
          {editorBody}
        </div>

        {/* 데스크탑: 제자리 안내 + 하단 고정 패널 */}
        <div className="hidden lg:block bg-yellow-50 border-2 border-dashed border-yellow-300 rounded-lg p-3 text-sm text-yellow-800">
          ✍️ 화면 아래에서 코멘트 작성 중... 위아래 스크롤하며 AI 피드백을 참고하세요.
        </div>
        <div className="hidden lg:block fixed bottom-0 left-0 right-0 z-50 bg-yellow-50 border-t-2 border-yellow-400 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]">
          <div className="max-w-3xl mx-auto p-3 space-y-2">
            {editorBody}
          </div>
        </div>
      </>
    )
  }

  // 코멘트 있음 - 표시 모드
  if (hasComment) {
    return (
      <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-3 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-1">
          <h4 className="text-sm font-bold text-yellow-900">💬 선생님 코멘트</h4>
          <div className="flex items-center gap-2">
            {updatedAt && (
              <span className="text-[10px] text-yellow-700">
                {new Date(updatedAt).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {!disabled && (
              <>
                <button
                  onClick={() => setEditing(true)}
                  className="text-[11px] text-yellow-800 hover:bg-yellow-200 px-2 py-0.5 rounded">
                  ✏️ 수정
                </button>
                <button
                  onClick={remove}
                  disabled={saving}
                  className="text-[11px] text-gray-500 hover:bg-gray-200 px-2 py-0.5 rounded disabled:opacity-50">
                  🗑️ 지우기
                </button>
              </>
            )}
          </div>
        </div>
        <p className="text-sm text-yellow-900 whitespace-pre-wrap leading-relaxed break-keep">
          {submission.teacher_comment}
        </p>
      </div>
    )
  }

  // 코멘트 없음 - 작성 안내 (담임만)
  if (disabled) return null  // 임퍼소네이션 중엔 안 보임
  return (
    <button
      onClick={() => setEditing(true)}
      className="w-full py-2 border-2 border-dashed border-yellow-300 rounded-lg text-sm text-yellow-700 hover:bg-yellow-50 hover:border-yellow-400 transition">
      💬 이 글에 직접 코멘트 달기
    </button>
  )
}

