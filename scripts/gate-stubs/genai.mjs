// 가짜 구글 AI. 보내려던 것(열쇠·모델 설정·프롬프트)을 globalThis.__gate.sent에 적고, 정해 둔 답을 돌려준다.
export const SchemaType = new Proxy({}, { get: (_, k) => String(k).toLowerCase() })
export class GoogleGenerativeAI {
  constructor(apiKey) { this.apiKey = apiKey }
  getGenerativeModel(cfg) {
    const apiKey = this.apiKey
    return {
      async generateContent(prompt) {
        const g = globalThis.__gate
        g.sent.push({ apiKey, model: cfg && cfg.model, config: JSON.stringify(cfg && cfg.generationConfig), prompt: typeof prompt === 'string' ? prompt : JSON.stringify(prompt) })
        if (g.fail) { const e = new Error(g.fail); e.status = g.failStatus || 503; throw e }   // 구글 거절 흉내(실제 묶음처럼 status를 싣는다)
        // step707: 안전 필터 흉내(빈 답 + 차단 사유)
        if (g.block) return { response: { text: () => '', candidates: [], promptFeedback: { blockReason: g.block }, usageMetadata: {} } }
        const text = JSON.stringify(g.answer)
        return { response: { text: () => text, candidates: [{ finishReason: 'STOP' }], usageMetadata: {} } }
      },
    }
  }
}
