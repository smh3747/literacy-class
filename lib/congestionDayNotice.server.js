// step701: 혼잡이 끝난 날 담임 안내 — 서버 전용(서비스 롤). pages/api/cron-ops-report.js(15:00 KST)가 보고를 만든 뒤 부른다.
//   지난 24시간 안에 구글 혼잡이 있었고 이미 풀렸으면, 그동안 점수 없이 받아 둔 글이 있었던 반의 담임에게 알림 센터 1건을 보낸다.
//   반마다 하루 1통(같은 제목을 20시간 안에 받았으면 건너뜀). 15:00에도 혼잡 중이면 보내지 않는다(다음 날 크론이 "어제"로 보낸다).
//   혼잡의 시작·끝은 교사 화면 띠와 같은 계산이다(lib/congestionNotice.js). 시험 반은 뺀다. 절대 던지지 않는다.
import { isTestClass } from './opsReport'
import { congestionEpisodeOf } from './congestionNotice'
import { readCongestionSignals } from './congestionNotice.server'
import { DAY_NOTICE_TITLE, DAY_NOTICE_EVERY_MS, dayNoticeBody } from './gradeSweep'

const LOOKBACK_MS = 24 * 3600 * 1000

export async function sendCongestionDayNotices(admin, nowMs = Date.now()) {
  try {
    const ep = congestionEpisodeOf(await readCongestionSignals(admin, nowMs, LOOKBACK_MS), nowMs)
    if (!ep || ep.ongoing || ep.clearedAt == null) return { sent: 0, reason: !ep ? 'none' : ep.ongoing ? 'ongoing' : 'quiet' }

    // 그 혼잡 동안(시작 10분 전부터 풀릴 때까지) 점수 없이 받아 둔 글
    const { data: subs, error } = await admin.from('submissions').select('user_id, grade_status')
      .not('grade_reason', 'is', null).is('deleted_at', null)
      .gte('created_at', new Date(ep.start - 10 * 60000).toISOString())
      .lte('created_at', new Date(ep.clearedAt).toISOString()).limit(2000)
    if (error) throw error
    if (!subs || subs.length === 0) return { sent: 0, reason: 'no_subs' }
    const { data: profs } = await admin.from('profiles').select('id, class_id').in('id', [...new Set(subs.map(s => s.user_id))].slice(0, 500))
    const cls = new Map((profs || []).map(p => [p.id, p.class_id]))
    const byClass = new Map()
    for (const s of subs) {
      const c = cls.get(s.user_id)
      if (!c || isTestClass(c)) continue
      const v = byClass.get(c) || { n: 0, left: 0 }
      v.n++; if (s.grade_status === 'pending' || s.grade_status === 'failed') v.left++
      byClass.set(c, v)
    }
    if (byClass.size === 0) return { sent: 0, reason: 'no_class' }
    const { data: classes } = await admin.from('classes').select('id, teacher_id').in('id', [...byClass.keys()])
    let sent = 0
    for (const c of classes || []) {
      if (!c.teacher_id) continue
      const { data: last } = await admin.from('notifications').select('id')
        .eq('recipient_id', c.teacher_id).eq('title', DAY_NOTICE_TITLE)
        .gte('created_at', new Date(nowMs - DAY_NOTICE_EVERY_MS).toISOString()).limit(1)
      if (last && last.length > 0) continue
      const v = byClass.get(c.id)
      const { error: insErr } = await admin.from('notifications').insert({
        recipient_id: c.teacher_id, type: 'message', title: DAY_NOTICE_TITLE,
        body: dayNoticeBody({ since: ep.start, until: ep.clearedAt, n: v.n, left: v.left, nowMs }), link: '/teacher/submissions',
      })
      if (!insErr) sent++
    }
    return { sent }
  } catch (e) {
    try { console.warn('혼잡 안내 보내기 실패(무시):', e?.message || e) } catch (_) {}
    return { error: true }
  }
}
