// step693: 다른 AI 확인 장치 — 서버 전용(서비스 롤).
//   채점이 구글 거절·시간 초과로 "글 먼저 저장"이 되는 순간, 같은 학급 열쇠로 다른 AI에 한 줄 질문 1개를 보내
//   됐는지·걸린 시간만 ai_probes에 적는다. "메인이 막힐 때 다른 AI는 되는가"를 보려는 기록이다.
//   부르는 곳: pages/api/grading-attempt.js의 done(path 'deferred') 한 곳. 응답과 따로 돈다(waitUntil).
//   지키는 것: ① 전체 5분에 1회(인스턴스 기억 + 표의 마지막 기록) ② 글 본문·학생 정보는 보내지 않는다(고정 질문)
//             ③ 결과는 채점에 쓰지 않는다 ④ 절대 던지지 않는다 ⑤ 열쇠·모델 이름·응답 내용은 저장하지 않는다
//   표가 아직 없으면(migrations/step693-ai-probes.sql 미적용) 조용히 건너뛴다. 이때는 구글도 부르지 않는다.
import { shouldProbe, PROBE_EVERY_MS, PROBE_TIMEOUT_MS, PROBE_QUESTION } from './aiProbe'

const PROBE_MODEL = 'gemini-3.5-flash-lite'   // 화면·기록에 싣지 않는다
let lastProbeMs = 0

async function askOnce(apiKey) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS)
  const t0 = Date.now()
  try {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${PROBE_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: PROBE_QUESTION }] }], generationConfig: { maxOutputTokens: 16, temperature: 0 } }),
      signal: ctrl.signal,
    })
    let ok = false
    if (resp.ok) {
      const data = await resp.json().catch(() => null)
      ok = !!data?.candidates?.[0]?.content?.parts?.some(p => typeof p?.text === 'string' && p.text.trim())
    }
    return { ok, status: resp.status, ms: Date.now() - t0 }
  } catch (e) {
    return { ok: false, status: null, ms: Date.now() - t0 }   // 시간 초과·연결 실패
  } finally { clearTimeout(timer) }
}

// classId: 방금 글을 먼저 받아 둔 학생의 학급. reason: 그 글의 보류 이유('busy503' | 'limit' | 'timeout', 없으면 null)
export async function runAiProbe(admin, { classId, reason = null } = {}, nowMs = Date.now()) {
  try {
    if (!classId) return { skipped: 'no_class' }
    if (!shouldProbe(lastProbeMs, nowMs)) return { skipped: 'throttled' }
    lastProbeMs = nowMs
    // 다른 서버 인스턴스가 최근에 했는지 표로 확인한다. 표가 없으면 여기서 끝난다.
    const { data: last, error: lastErr } = await admin.from('ai_probes').select('created_at')
      .gte('created_at', new Date(nowMs - PROBE_EVERY_MS).toISOString()).limit(1)
    if (lastErr) return { skipped: 'no_table' }
    if (last && last.length > 0) return { skipped: 'recent' }
    const { data: secret } = await admin.from('class_secrets').select('api_key').eq('class_id', classId).maybeSingle()
    const apiKey = secret?.api_key || null
    if (!apiKey) return { skipped: 'no_key' }
    const r = await askOnce(apiKey)
    await admin.from('ai_probes').insert({
      class_id: classId, ok: r.ok, ms: r.ms, status: r.status,
      reason: reason ? String(reason).slice(0, 20) : null,
    })
    return { ok: r.ok, ms: r.ms }
  } catch (e) {
    try { console.warn('다른 AI 확인 실패(무시):', e?.message || e) } catch (_) {}
    return { error: true }
  }
}
