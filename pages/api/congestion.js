// step700: 구글 혼잡 알림 띠가 묻는 가벼운 경로. GET만. 표시 전용이다.
//   돌려주는 값은 { state, since, clearedAt } 셋뿐이다. 건수·학급·학생·글 정보는 싣지 않는다.
//   그래서 로그인을 확인하지 않는다(엿보기 화면에서도 같은 답). 입력은 아무것도 읽지 않는다.
//   같은 서버 인스턴스에서는 1분 동안 같은 답을 돌려준다(lib/congestionNotice.server.js).
import { createClient } from '@supabase/supabase-js'
import { getCongestion } from '../../lib/congestionNotice.server'

const OK = { state: 'ok', since: null, clearedAt: null }

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return res.status(200).json(OK)
  try {
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    return res.status(200).json(await getCongestion(admin))
  } catch (_) {
    return res.status(200).json(OK)
  }
}
