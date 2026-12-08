// step696: scripts/gate-grade-internal.js 전용 모듈 끼워 넣기(운영 코드는 쓰지 않는다).
//   ① 외부 묶음 3개를 가짜로 바꾼다(DB·구글·Vercel) ② 확장자 없는 상대 경로에 .js를 붙인다(Next.js가 해 주는 일).
const STUBS = {
  '@supabase/supabase-js': './supabase.mjs',
  '@google/generative-ai': './genai.mjs',
  '@vercel/functions': './vercel-functions.mjs',
}
export async function resolve(specifier, context, next) {
  if (STUBS[specifier]) return { url: new URL(STUBS[specifier], import.meta.url).href, shortCircuit: true }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.(js|mjs|cjs|json)$/.test(specifier)) {
    try { return await next(specifier + '.js', context) } catch (_) { /* 아래 기본 경로 */ }
  }
  return next(specifier, context)
}
