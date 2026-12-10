/**
 * POST /api/chat — Chatbot API（契約 v1.2，和 backend/main.py 相同的請求與回應格式）。
 * 不儲存對話內容；log 只記錄延遲、token 數與錯誤類型。
 */
import stepPrompt from '../../../backend/data/step_prompt.json'
import { MAX_HISTORY, MAX_MESSAGE_LENGTH, chatTurn } from '../../src/lib/chatCore'
import type { ChatRequest, ChatResponse } from '../../src/lib/chatApi'
import { geminiStep } from '../lib/gemini'
import { allow, checkAccess, env, isMock, json, researchEnabled } from '../lib/guard'
import { researchProfiles, withResearchDetails } from '../lib/research'

export const config = {
  path: '/api/chat',
  // Netlify 平台限流：每個 IP 每分鐘 10 次（超過回 429）
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

// 允許的值和 AI 輸出格式同一份（backend/data/step_prompt.json）
const LANGUAGES = stepPrompt.schema.properties.language.enum.filter((l) => l !== 'unknown')
const PAIN_POINTS = stepPrompt.schema.properties.pain_points.items.enum
const MAX_CONTENT_LENGTH = 4000 // history 每則上限（含 AI 回覆）

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 驗證請求（對應 backend/chatbot/schema.py ChatRequest）；不合格回傳 null。 */
export function parseRequest(body: unknown): ChatRequest | null {
  if (!isObj(body)) return null
  const { message, history = [], extracted = {}, turn = 0 } = body
  if (typeof message !== 'string' || !message.trim() || message.length > MAX_MESSAGE_LENGTH) return null
  if (!Array.isArray(history) || history.length > MAX_HISTORY) return null
  const okHistory = history.every(
    (m) =>
      isObj(m) &&
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.length <= MAX_CONTENT_LENGTH,
  )
  if (!okHistory) return null
  if (!isObj(extracted)) return null
  const { language = null, pain_points = [], budget_cad = null, tags = [] } = extracted
  if (language !== null && !LANGUAGES.includes(String(language))) return null
  if (!Array.isArray(pain_points) || pain_points.length > 3 || !pain_points.every((p) => PAIN_POINTS.includes(String(p))))
    return null
  if (budget_cad !== null && !(typeof budget_cad === 'number' && budget_cad >= 0 && Number.isFinite(budget_cad))) return null
  if (!Array.isArray(tags) || tags.length > 30 || !tags.every((x) => typeof x === 'string')) return null
  if (!Number.isInteger(turn) || (turn as number) < 0) return null
  return {
    message,
    history: history as ChatRequest['history'],
    extracted: {
      language: language as string | null,
      pain_points: pain_points as string[],
      budget_cad: budget_cad as number | null,
      tags: tags as string[],
    },
    turn: turn as number,
  }
}

export default async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'POST') return json({ detail: 'Method Not Allowed' }, 405, { Allow: 'POST' })

  const access = checkAccess(req)
  if (access === 'missing_config') {
    console.error('DEMO_ACCESS_CODE is not set; refusing requests (real AI or BCACC dataset)')
    return json({ detail: 'Service not configured' }, 503)
  }
  if (access === 'denied') return json({ detail: 'Invalid access code' }, 401)

  if (!allow(context.ip ?? req.headers.get('x-nf-client-connection-ip') ?? 'unknown'))
    return json({ detail: 'Too many requests' }, 429, { 'Retry-After': '60' })

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json({ detail: 'Invalid JSON' }, 400)
  }
  const chatReq = parseRequest(body)
  if (!chatReq) return json({ detail: 'Invalid request' }, 422)

  // BCACC 名錄模式：已通過存取碼才會走到這裡；載入失敗回 503，不會默默改用虛構資料
  let profiles = null
  if (researchEnabled()) {
    try {
      profiles = researchProfiles()
    } catch (err) {
      console.error('research dataset unavailable:', err instanceof Error ? err.message : 'unknown')
      return json({ detail: 'Research dataset unavailable' }, 503)
    }
  }
  const counsellors = profiles?.map((p) => p.counsellor)
  const finish = (resp: ChatResponse) => json(profiles ? withResearchDetails(resp, profiles) : resp)

  if (isMock()) return finish(await chatTurn(chatReq, undefined, counsellors))

  const apiKey = env('GEMINI_API_KEY')
  if (!apiKey) {
    console.error('GEMINI_API_KEY is not set')
    return json({ detail: 'AI service not configured' }, 503)
  }
  return finish(await chatTurn(chatReq, geminiStep(apiKey, env('GEMINI_MODEL')), counsellors))
}
