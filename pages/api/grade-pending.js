// ============================================
// step696: 점수 대기 글을 담임·관리자가 채점 — 평소 방식(첫 글 채점·앞 글과 견주는 수정본 채점, 메인 모델만)
// ============================================
// 교사 "한 번에 채점하기"와 관리자 "지금 채점하기"(components/PendingGradeBatch.js)가 글마다 한 번씩 부른다.
//   POST { accessToken, submissionId }
//   → 권한: 그 글을 쓴 학생의 반 담임 또는 관리자만. 학생은 이 경로를 쓰지 않는다(학생 화면은 pages/api/grade-backfill.js).
//   → 대기 글(grade_status 'pending' | 'failed')만 받는다. 그 밖의 글은 현 상태만 돌려주고 아무것도 하지 않는다.
//   → 선점(90초)·학급 60초 4건 상한·채점·저장·학생 알림은 lib/gradePending.server.js가 한다
//     (step701: 서버가 알아서 채점하는 길과 같이 쓰려고 본체를 그 파일로 옮겼다. 로직은 그대로다).
// 응답에 키·모델명·글 본문은 싣지 않는다.
import { createClient } from '@supabase/supabase-js'
import { GRADE_PENDING } from '../../lib/gradeStatus'
import { gradeWaitingSubmission, WAITING_SUB_COLS } from '../../lib/gradePending.server'

export const config = { maxDuration: 120 }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const { accessToken, submissionId } = req.body || {}
  if (!accessToken) return res.status(401).json({ error: '로그인이 필요해요. 페이지를 새로고침 해주세요.' })
  if (!submissionId || typeof submissionId !== 'string') return res.status(400).json({ error: '글 정보가 필요해요' })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' })
  const anon = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

  try {
    const { data: userData, error: userErr } = await anon.auth.getUser(accessToken)
    if (userErr || !userData?.user) return res.status(401).json({ error: '인증 정보가 유효하지 않아요. 다시 로그인해주세요.' })
    const callerId = userData.user.id
    const { data: me } = await admin.from('profiles').select('role').eq('id', callerId).maybeSingle()
    if (!me) return res.status(403).json({ error: '사용자 정보를 찾을 수 없어요.' })
    if (me.role !== 'admin' && me.role !== 'teacher') return res.status(403).json({ error: '선생님만 쓸 수 있어요' })

    const { data: sub } = await admin.from('submissions').select(WAITING_SUB_COLS).eq('id', submissionId).maybeSingle()
    if (!sub || sub.deleted_at) return res.status(404).json({ error: '글을 찾을 수 없어요' })

    // 권한: 관리자 또는 그 학생 반의 담임
    const { data: owner } = await admin.from('profiles').select('class_id').eq('id', sub.user_id).maybeSingle()
    const classId = owner?.class_id || null
    if (me.role !== 'admin') {
      const { data: cls } = classId ? await admin.from('classes').select('teacher_id').eq('id', classId).maybeSingle() : { data: null }
      if (!cls?.teacher_id || cls.teacher_id !== callerId) return res.status(403).json({ error: '이 글을 채점할 권한이 없어요' })
    }

    return res.status(200).json(await gradeWaitingSubmission(admin, sub, classId))
  } catch (e) {
    console.error('grade-pending 오류:', e?.message || e)
    return res.status(200).json({ status: GRADE_PENDING, reason: 'error' })
  }
}
