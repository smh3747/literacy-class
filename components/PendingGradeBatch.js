// step693: 점수를 기다리는 글 한 번에 채점 — 교사 "학생 글 보기"와 관리자 운영 보고 카드 공용
// step696: 채점을 재평가 경로 대신 서버 경로 pages/api/grade-pending.js로 한다(글마다 1회 호출).
//   첫 글은 첫 글 채점, 수정본은 앞 글과 견주는 수정본 채점, 메인 모델만. 권한·대기 글 확인·선점·학급 상한·저장은 서버가 한다.
//   이 화면은 글 id와 저장 시각만 읽는다(본문을 받지 않는다). 순서·멈춤·진행 문구는 lib/pendingBatch.js.
//   classId를 주면 그 반의 글만(교사), 주지 않으면 전 학급(관리자, 시험 반 제외). testOnly면 시험 반 글만(관리자 확인용).
//   대기 글이 없으면 아무것도 그리지 않는다. disabled(엿보기)면 버튼을 그리지 않는다.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { runPendingBatch, progressText, BATCH_CAP_RETRY_MS, BATCH_CAP_RETRIES } from '../lib/pendingBatch'
import { TEST_CLASS_ID } from '../lib/testStudent'

const WAITING = ['pending', 'failed']

// 대기 글의 id·주인·저장 시각만 읽는다(본문 없음)
async function loadWaiting({ classId, testOnly }) {
  const scopeClass = testOnly ? TEST_CLASS_ID : classId
  let q = supabase.from('submissions').select('id, user_id, topic_id, created_at').in('grade_status', WAITING).is('deleted_at', null)
  let classOf = new Map()
  if (scopeClass) {
    const { data: studs, error } = await supabase.from('profiles').select('id').eq('class_id', scopeClass).eq('role', 'student')
    if (error) throw error
    const ids = (studs || []).map(s => s.id)
    if (ids.length === 0) return []
    q = q.in('user_id', ids)
    classOf = new Map(ids.map(id => [id, scopeClass]))
  }
  const { data: subs, error: subErr } = await q.order('created_at', { ascending: true }).limit(500)
  if (subErr) throw subErr
  let rows = subs || []
  if (!scopeClass && rows.length > 0) {
    const uids = [...new Set(rows.map(r => r.user_id))]
    const { data: profs, error } = await supabase.from('profiles').select('id, class_id').in('id', uids)
    if (error) throw error
    classOf = new Map((profs || []).map(p => [p.id, p.class_id]))
    rows = rows.filter(r => classOf.get(r.user_id) && classOf.get(r.user_id) !== TEST_CLASS_ID)
  }
  return rows.map(sub => ({ sub, classId: classOf.get(sub.user_id) || null }))
}

// 서버에 글 한 편 채점을 부탁한다. 돌려주는 모양은 lib/pendingBatch.js가 읽는 { success, already?, error?, code? }.
async function gradeOne(item) {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms))
  for (let i = 0; ; i++) {
    const { data: { session } } = await supabase.auth.getSession()
    const resp = await fetch('/api/grade-pending', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken: session?.access_token, submissionId: item.sub.id }),
    })
    const data = await resp.json().catch(() => null)
    if (!resp.ok || !data) return { success: false, error: data?.error || '채점 요청 실패' }
    if (data.status === 'done') return data.raced ? { success: false, already: true } : { success: true }
    if (!WAITING.includes(data.status)) return { success: false, already: true }
    // 학급 상한(학생 화면의 자동 채점과 합쳐 60초 4건)에 걸리면 잠깐 쉬었다가 같은 글을 다시 부탁한다
    if (data.reason === 'class_cap' && i < BATCH_CAP_RETRIES) { await sleep(BATCH_CAP_RETRY_MS); continue }
    if (data.reason === 'ai_failed') return { success: false, error: data.error || 'AI가 응답하지 않습니다', code: data.code || null }
    return { success: false, error: data.reason || '채점하지 못했어요' }
  }
}

export default function PendingGradeBatch({ classId = null, testOnly = false, disabled = false, compact = false, label = '한 번에 채점하기', onDone, className = '' }) {
  const [count, setCount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(null)
  const [err, setErr] = useState(null)

  const refresh = useCallback(async () => {
    try { setCount((await loadWaiting({ classId, testOnly })).length) } catch (_) { setCount(null) }
  }, [classId, testOnly])
  useEffect(() => { refresh() }, [refresh])

  const run = async () => {
    if (busy || disabled) return
    setErr(null)
    let items
    try { items = await loadWaiting({ classId, testOnly }) }
    catch (_) { setErr('대기 글을 불러오지 못했어요. 다시 눌러 주세요.'); return }
    if (items.length === 0) { setCount(0); setProg(null); return }
    if (!confirm(`점수를 기다리는 글 ${items.length}편을 지금 채점할까요?\n\nAI를 ${items.length}번 불러요. 끝날 때까지 이 화면을 닫지 말아 주세요.`)) return
    setBusy(true)
    try {
      await runPendingBatch(items, {
        onProgress: setProg,
        claim: async () => true,   // 선점은 서버가 한다(pages/api/grade-pending.js)
        regrade: gradeOne,
      })
    } catch (e) { setErr('채점하다가 멈췄어요. 다시 눌러 주세요.') }
    setBusy(false)
    await refresh()
    try { onDone && onDone() } catch (_) {}
  }

  if (disabled) return null
  if (!busy && !prog && !err && !(count > 0)) return null
  const tone = prog && (prog.state === 'busy' || prog.state === 'daily') ? 'text-red-700' : 'text-amber-900'
  const buttonText = testOnly ? `시험 반 ${count}편 채점하기` : compact ? `${label} (${count}편)` : label
  return (
    <div className={`${compact ? 'mt-1' : 'bg-amber-50 border border-amber-200 rounded-2xl p-4'} ${className}`} aria-live="polite">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {!compact && <p className="text-sm font-semibold text-amber-900 break-keep">⏳ 점수를 기다리는 글이 {count > 0 ? `${count}편 ` : ''}있어요.</p>}
        {(count > 0 || busy) && (
          <button type="button" onClick={run} disabled={busy}
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50 whitespace-nowrap ${testOnly ? 'bg-gray-500 hover:bg-gray-600' : 'bg-amber-500 hover:bg-amber-600'}`}>
            {busy ? '채점하는 중이에요...' : buttonText}
          </button>
        )}
      </div>
      {!compact && !prog && <p className="text-xs text-amber-800 mt-1 break-keep">구글 AI가 바빠서 글을 먼저 받아 둔 글이에요. 누르면 오래 기다린 글부터 차례로 채점해요.</p>}
      {testOnly && !prog && count > 0 && <p className="text-xs text-gray-500 mt-0.5 break-keep text-right">시험 반 글은 운영 보고 숫자에 넣지 않아요.</p>}
      {prog && <p className={`text-xs mt-1 break-keep ${tone}`}>{progressText(prog)}</p>}
      {err && <p className="text-xs mt-1 text-red-700 break-keep">{err}</p>}
    </div>
  )
}
