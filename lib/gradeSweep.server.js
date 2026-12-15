// step701: 점수 대기 글을 서버가 알아서 채점 — 서버 전용(서비스 롤).
//   부르는 곳: pages/api/grade-sweep.js(지나가는 김에 깨우는 요청), pages/api/cron-grade-sweep.js(새벽 크론).
//   채점은 lib/gradePending.server.js(696의 서버 내부 채점 길, 버튼과 같은 본체)가 한다.
//   순서·시간 예산·멈춤은 lib/gradeSweep.js. 여기는 DB에서 대기 글을 읽고, "전체 1분 1회" 자리를 잡고, 결과를 적는다.
//   표 grade_sweeps(migrations/step701-grade-sweeps.sql)가 없으면 아무것도 하지 않는다. 절대 던지지 않는다.
//   시험 반 글도 채점한다(확인용). 운영 수치에는 넣지 않으려고 편수를 따로 적는다(graded_test).
import { gradeWaitingSubmission, WAITING, WAITING_SUB_COLS } from './gradePending.server'
import { isTestClass } from './opsReport'
import { isGradingNow } from './submitServer'   // step707: 제출 요청이 지금 채점 중인 글(먼저 저장된 지 90초 안)
import {
  runSweepCore, minuteKey, SWEEP_MAX_ITEMS, SWEEP_STUCK_MS, SWEEP_TRIGGERS,
  STUCK_NOTICE_TITLE, stuckNoticeBody, stuckNoticeDue, SWEEP_STUCK_NOTICE_EVERY_MS,
} from './gradeSweep'

const isMissingTable = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(String(e.message || '')))

export async function runGradeSweep(admin, { trigger = 'manual', nowMs = Date.now() } = {}) {
  const trig = SWEEP_TRIGGERS.includes(trigger) ? trigger : 'manual'
  try {
    // ① 대기 글이 없으면 자리도 잡지 않는다(표에 빈 줄이 쌓이지 않게)
    const { data: found, error: subErr } = await admin.from('submissions').select(WAITING_SUB_COLS)
      .in('grade_status', WAITING).is('deleted_at', null).order('created_at', { ascending: true }).limit(SWEEP_MAX_ITEMS)
    if (subErr) throw subErr
    // step707: 제출 요청이 지금 채점 중인 글은 대기 글로 세지 않는다(회차 자리와 기록을 헛되이 쓰지 않게). 90초가 지나면 다시 대상이 된다.
    const subs = (found || []).filter(s => !isGradingNow(s, nowMs))
    if (!subs || subs.length === 0) return { skipped: 'empty' }

    // ② 전체 1분 1회: 이 분의 자리를 잡는다. 이미 잡혀 있으면(기본 키 충돌) 물러난다. 표가 없으면 무동작.
    const minute = minuteKey(nowMs)
    const { error: lockErr } = await admin.from('grade_sweeps').insert({ minute, trigger: trig, started_at: new Date(nowMs).toISOString(), waiting: subs.length })
    if (lockErr) {
      if (lockErr.code === '23505') return { skipped: 'throttled' }
      if (isMissingTable(lockErr)) return { skipped: 'no_table' }
      throw lockErr
    }

    // ③ 글마다 학급을 붙인다
    const uids = [...new Set(subs.map(s => s.user_id))]
    const { data: profs, error: profErr } = await admin.from('profiles').select('id, class_id').in('id', uids)
    if (profErr) throw profErr
    const cls = new Map((profs || []).map(p => [p.id, p.class_id]))
    const items = subs.map(sub => { const classId = cls.get(sub.user_id) || null; return { sub, classId, isTest: isTestClass(classId) } })

    // ④ 돈다. 글마다 지금 상태를 다시 읽어 본체에 넘긴다(그사이 학생 화면이나 버튼이 채점했을 수 있다).
    const r = await runSweepCore(items, {
      gradeOne: async (item) => {
        const { data: fresh, error } = await admin.from('submissions').select(WAITING_SUB_COLS).eq('id', item.sub.id).maybeSingle()
        if (error) throw error
        if (!fresh || fresh.deleted_at) return { status: 'done', raced: true }
        return gradeWaitingSubmission(admin, fresh, item.classId, 'grade-sweep')
      },
    })

    // ⑤ 결과를 적는다(편수만)
    try {
      await admin.from('grade_sweeps').update({
        finished_at: new Date().toISOString(), state: r.state,
        graded: r.graded, graded_test: r.gradedTest, already: r.already, skipped: r.skipped, left_count: r.left,
      }).eq('minute', minute)
    } catch (_) {}
    console.log(`[grade-sweep] trigger=${trig} state=${r.state} graded=${r.graded} test=${r.gradedTest} left=${r.left}`)
    return { ok: true, ...r }
  } catch (e) {
    try { console.warn('자동 채점 회차 실패(무시):', e?.message || e) } catch (_) {}
    return { error: true }
  }
}

// 하루 넘게 점수를 못 받은 글이 있는 반의 담임에게 알림 1건(반마다 7일에 한 번). 시험 반은 뺀다. 절대 던지지 않는다.
export async function sendStuckNotices(admin, nowMs = Date.now()) {
  try {
    const { data: subs, error } = await admin.from('submissions').select('user_id')
      .in('grade_status', WAITING).is('deleted_at', null).lte('created_at', new Date(nowMs - SWEEP_STUCK_MS).toISOString()).limit(1000)
    if (error) throw error
    if (!subs || subs.length === 0) return { sent: 0 }
    const { data: profs } = await admin.from('profiles').select('id, class_id').in('id', [...new Set(subs.map(s => s.user_id))].slice(0, 500))
    const cls = new Map((profs || []).map(p => [p.id, p.class_id]))
    const byClass = new Map()
    for (const s of subs) { const c = cls.get(s.user_id); if (c && !isTestClass(c)) byClass.set(c, (byClass.get(c) || 0) + 1) }
    if (byClass.size === 0) return { sent: 0 }
    const { data: classes } = await admin.from('classes').select('id, teacher_id').in('id', [...byClass.keys()])
    let sent = 0
    for (const c of classes || []) {
      if (!c.teacher_id) continue
      const { data: last } = await admin.from('notifications').select('created_at')
        .eq('recipient_id', c.teacher_id).eq('title', STUCK_NOTICE_TITLE)
        .gte('created_at', new Date(nowMs - SWEEP_STUCK_NOTICE_EVERY_MS).toISOString())
        .order('created_at', { ascending: false }).limit(1)
      if (!stuckNoticeDue(last && last[0] ? Date.parse(last[0].created_at) : null, nowMs)) continue
      const { error: insErr } = await admin.from('notifications').insert({
        recipient_id: c.teacher_id, type: 'message', title: STUCK_NOTICE_TITLE, body: stuckNoticeBody(byClass.get(c.id)), link: '/teacher/submissions',
      })
      if (!insErr) sent++
    }
    return { sent }
  } catch (e) {
    try { console.warn('대기 글 담임 알림 실패(무시):', e?.message || e) } catch (_) {}
    return { error: true }
  }
}
