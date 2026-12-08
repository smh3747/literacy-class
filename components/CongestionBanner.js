// step700: 구글 혼잡 알림 띠(교사 홈·학생 글 보기 맨 위). 표시만 한다.
//   /api/congestion에 처음 한 번, 그 뒤 2분마다(탭이 보일 때만) 묻는다. 읽기 요청이라 엿보기에서도 똑같이 뜬다.
//   혼잡 중이면 노란 띠, 풀린 뒤 30분은 초록 띠, 그 밖에는 아무것도 그리지 않는다. 상태와 문구는 lib/congestionNotice.js.
//   주소에 ?congestionDemo=busy 또는 ?congestionDemo=recovered 를 붙이면 서버에 묻지 않고 그 모양을 보여 준다(눈으로 확인하는 용도).
import { useEffect, useState } from 'react'
import { congestionBannerOf, CONGESTION_POLL_MS } from '../lib/congestionNotice'

export default function CongestionBanner() {
  const [info, setInfo] = useState(null)

  useEffect(() => {
    let stopped = false
    let demo = null
    try { demo = new URLSearchParams(window.location.search).get('congestionDemo') } catch (_) {}
    if (demo === 'busy' || demo === 'recovered') {
      const now = Date.now()
      setInfo({ state: demo, since: new Date(now - 20 * 60000).toISOString(), clearedAt: demo === 'recovered' ? new Date(now).toISOString() : null })
      return
    }
    const ask = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        const r = await fetch('/api/congestion', { cache: 'no-store' })
        const d = r.ok ? await r.json() : null
        if (!stopped && d) setInfo(d)
      } catch (_) { /* 못 물어봤으면 지금 모양 그대로 둔다 */ }
    }
    ask()
    const timer = setInterval(ask, CONGESTION_POLL_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') ask() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])

  const banner = congestionBannerOf(info)
  if (!banner) return null
  const busy = banner.tone === 'busy'
  return (
    <div role="status" aria-live="polite"
      className={`w-full border-b px-4 py-2 text-sm font-semibold text-center break-keep ${busy ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-green-50 border-green-200 text-green-800'}`}>
      <span className="mr-1">{busy ? '⏳' : '✅'}</span>{banner.text}
    </div>
  )
}
