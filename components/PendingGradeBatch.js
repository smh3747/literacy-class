// step693: 점수를 기다리는 글 한 번에 채점 — 교사 "학생 글 보기"와 관리자 운영 보고 카드 공용
//   채점은 기존 재평가 경로(lib/regrade.js)를 글마다 순서대로 부른다. 순서·학급 상한(60초 4건)·멈춤은 lib/pendingBatch.js.
//   classId를 주면 그 반의 글만(교사), 주지 않으면 전 학급(관리자, 시험 반 제외). 관리자는 글마다 그 반의 열쇠로 부른다.
//   대기 글이 없으면 아무것도 그리지 않는다. disabled(엿보기)면 버튼을 그리지 않는다.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { regradeSubmission } from '../lib/regrade'
import { runPendingBatch, progressText } from '../lib/pendingBatch'
import { TEST_CLASS_ID } from '../lib/testStudent'

const WAITING = ['pending', 'failed']

// 대기 글의 주인·주제만 먼저 읽는다(본문 없음). full=true면 채점에 쓸 행 전체.
async function loadWaiting({ classId, full }) {
  const cols = full ? '*' : 'id, user_id, topic_id, created_at'
  let q = supabase.from('submissions').select(cols).in('grade_status', WAITING).is('deleted_at', null)
  let classOf = new Map()
  if (classId) {
    const { data: studs, error } = await supabase.from('profiles').select('id').eq('class_id', classId).eq('role', 'student')
    if (error) throw error
    const ids = (studs || []).map(s => s.id)
    if (ids.length === 0) return []
    q = q.in('user_id', ids)
    classOf = new Map(ids.map(id => [id, classId]))
  }
  const { data: subs, error: subErr } = await q.order('created_at', { ascending: true }).limit(500)
  if (subErr) throw subErr
  let rows = subs || []
  if (!classId && rows.length > 0) {
    const uids = [...new Set(rows.map(r => r.user_id))]
    const { data: profs, error } = await supabase.from('profiles').select('id, class_id').in('id', uids)
    if (error) throw error
    classOf = new Map((profs || []).map(p => [p.id, p.class_id]))
    rows = rows.filter(r => classOf.get(r.user_id) && classOf.get(r.user_id) !== TEST_CLASS_ID)
  }
  return rows.map(sub => ({ sub, classId: classOf.get(sub.user_id) || null }))
}

export default function PendingGradeBatch({ classId = null, graderId, useClassKey = false, disabled = false, compact = false, label = '한 번에 채점하기', onDone, className = '' }) {
  const [count, setCount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(null)
  const [err, setErr] = useState(null)

  const refresh = useCallback(async () => {
    try { setCount((await loadWaiting({ classId, full: false })).length) } catch (_) { setCount(null) }
  }, [classId])
  useEffect(() => { refresh() }, [refresh])

  const run = async () => {
    if (busy || disabled) return
    setErr(null)
    let items
    try {
      items = await loadWaiting({ classId, full: true })
      const topicIds = [...new Set(items.map(i => i.sub.topic_id))]
      const { data: topics, error } = topicIds.length ? await supabase.from('topics').select('*').in('id', topicIds) : { data: [], error: null }
      if (error) throw error
      const topicOf = new Map((topics || []).map(t => [t.id, t]))
      items = items.map(i => ({ ...i, topic: topicOf.get(i.sub.topic_id) || null }))
    } catch (_) { setErr('대기 글을 불러오지 못했어요. 다시 눌러 주세요.'); return }
    if (items.length === 0) { setCount(0); setProg(null); return }
    if (!confirm(`점수를 기다리는 글 ${items.length}편을 지금 채점할까요?\n\nAI를 ${items.length}번 불러요. 끝날 때까지 이 화면을 닫지 말아 주세요.`)) return
    setBusy(true)
    try {
      await runPendingBatch(items, {
        onProgress: setProg,
        // 선점 표시: 학생 화면의 자동 채점(pages/api/grade-backfill.js)과 겹치지 않게 하고, 그쪽 학급 상한 계산에도 들어간다.
        claim: async (item) => {
          const { data, error } = await supabase.from('submissions').update({ grade_claimed_at: new Date().toISOString() })
            .eq('id', item.sub.id).in('grade_status', WAITING).select('id')
          if (error) return true
          return !!(data && data.length)
        },
        regrade: (item) => regradeSubmission(item.sub, item.topic, graderId, useClassKey && item.classId ? { classId: item.classId } : {}),
      })
    } catch (e) { setErr('채점하다가 멈췄어요. 다시 눌러 주세요.') }
    setBusy(false)
    await refresh()
    try { onDone && onDone() } catch (_) {}
  }

  if (disabled) return null
  if (!busy && !prog && !err && !(count > 0)) return null
  const tone = prog && (prog.state === 'busy' || prog.state === 'daily') ? 'text-red-700' : 'text-amber-900'
  return (
    <div className={`${compact ? 'mt-1' : 'bg-amber-50 border border-amber-200 rounded-2xl p-4'} ${className}`} aria-live="polite">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {!compact && <p className="text-sm font-semibold text-amber-900 break-keep">⏳ 점수를 기다리는 글이 {count > 0 ? `${count}편 ` : ''}있어요.</p>}
        {(count > 0 || busy) && (
          <button type="button" onClick={run} disabled={busy}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-50 whitespace-nowrap">
            {busy ? '채점하는 중이에요...' : compact ? `${label} (${count}편)` : label}
          </button>
        )}
      </div>
      {!compact && !prog && <p className="text-xs text-amber-800 mt-1 break-keep">구글 AI가 바빠서 글을 먼저 받아 둔 글이에요. 누르면 오래 기다린 글부터 차례로 채점해요.</p>}
      {prog && <p className={`text-xs mt-1 break-keep ${tone}`}>{progressText(prog)}</p>}
      {err && <p className="text-xs mt-1 text-red-700 break-keep">{err}</p>}
    </div>
  )
}
