// step701: 하루 한 번 남은 대기 글 청소 cron — vercel.json에 매일 19:00 UTC(04:00 KST)로 등록.
//   Hobby 요금제는 지정한 시각부터 59분 안에 실행되므로 04:00~04:59 KST 사이에 돈다.
//   ① 남은 대기 글을 오래된 것부터 채점한다(한 번에 240초. 넘치면 남기고, 다음 날과 낮의 자동 채점이 이어서 한다).
//   ② 하루 넘게 점수를 못 받은 글이 있는 반의 담임에게 알림 1건(반마다 7일에 한 번).
//   표 grade_sweeps가 없으면 ①은 아무것도 하지 않는다. 둘 다 실패를 삼킨다.
import { createClient } from '@supabase/supabase-js'
import { runGradeSweep, sendStuckNotices } from '../../lib/gradeSweep.server'

export const config = { maxDuration: 300 }

export default async function handler(req, res) {
  // Vercel Cron만 호출 가능 — CRON_SECRET 미설정 시 무조건 거부(기존 크론과 같은 방식)
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return res.status(500).json({ error: '서버 설정 누락 (CRON_SECRET 없음)' })
  if (req.headers.authorization !== `Bearer ${cronSecret}`) return res.status(401).json({ error: 'Unauthorized' })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(500).json({ error: '서버 설정 누락 (SERVICE_ROLE_KEY 없음)' })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

  const sweep = await runGradeSweep(admin, { trigger: 'cron' })
  const notice = await sendStuckNotices(admin)
  return res.status(200).json({ ok: true, sweep, notice })
}
