// step701: 점수 대기 글을 서버가 알아서 채점하는 경로(보호됨).
//   CRON_SECRET이 맞는 요청만 받는다. 요청 본문은 읽지 않는다. 깨운 곳 이름(x-sweep-trigger)은 정해진 값만 기록에 쓴다.
//   lib/gradeSweepKick.server.js가 지나가는 김에 부른다. 나중에 바깥 예약 실행(검토만 한 안)이 불러도 같은 경로다.
//   하는 일은 lib/gradeSweep.server.js runGradeSweep 한 번. 전체 1분 1회, 표가 없으면 무동작, 실패는 삼킨다.
//   응답에는 편수만 싣는다(글·학생·학급 정보 없음).
import { createClient } from '@supabase/supabase-js'
import { runGradeSweep } from '../../lib/gradeSweep.server'

export const config = { maxDuration: 300 }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return res.status(500).json({ error: '서버 설정 누락 (CRON_SECRET 없음)' })
  if (req.headers.authorization !== `Bearer ${cronSecret}`) return res.status(401).json({ error: 'Unauthorized' })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

  const r = await runGradeSweep(admin, { trigger: String(req.headers['x-sweep-trigger'] || 'manual') })
  return res.status(200).json(r)
}
