// 🆕 현재 배포된 빌드 ID 반환 — 클라이언트 자동 최신화 감지용
// 클라이언트의 NEXT_PUBLIC_BUILD_ID(번들에 박힌 값)와 비교해서
// 다르면 새 버전이 배포된 것

import { kickGradeSweep } from '../../lib/gradeSweepKick.server'

export default function handler(req, res) {
  // step701: 열린 화면이 5분마다 이 주소를 부른다. 지나가는 김에 점수 대기 글 자동 채점을 깨운다(제출이 없는 시간에도 돌게).
  //   요청에서 아무것도 읽지 않는다. 같은 서버 인스턴스 1분 1회, 전체 1분 1회. 응답과 따로 돌고 실패는 삼킨다.
  kickGradeSweep('version')
  // 캐시 절대 금지 — 항상 서버의 현재 빌드 ID
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
  res.setHeader('Pragma', 'no-cache')
  res.status(200).json({ buildId: process.env.NEXT_PUBLIC_BUILD_ID || 'unknown' })
}
