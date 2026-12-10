/**
 * Chatbot API（對應 docs/api_contract.md v1.1；後端 backend/main.py）
 *
 * 連線方式：
 * - 開發（npm run dev）：呼叫同網域的 /api/chat，由 vite.config.ts 轉給本機後端 :8000。
 * - 正式建置：設定 VITE_API_URL（例如 https://xxx.onrender.com）才會連線；
 *   沒設定時使用下方的示範回應，靜態網站（Netlify）也能操作完整流程。
 * - 任何環境設定 VITE_CHAT_MOCK=1 都會強制使用示範回應。
 */
import { t } from '../content/i18n'

export type Role = 'user' | 'assistant'
export type Status = 'collecting' | 'crisis_alert' | 'matched' | 'error'
export type FieldName = 'language' | 'pain_points' | 'budget_cad'

export interface Message {
  role: Role
  content: string
}

/** 標籤值暫定（契約 v1.1），分類改版時與 backend/chatbot/schema.py 一起更新。 */
export interface Extracted {
  language: string | null
  pain_points: string[]
  budget_cad: number | null
}

export interface ChatRequest {
  message: string
  history: Message[]
  extracted: Extracted
  turn: number
}

export interface CrisisResource {
  name: string
  contact: string
  hours: string
  note: string
}

export interface Match {
  id: string
  name: string
  credential: string
  languages: string[]
  specialties: string[]
  rate_per_session: number
  currency: string
  free_intake: boolean
  location: string
  bio: string
  score: number
  match_reasons: string[]
  why_she_gets_you: string
}

export interface ChatResponse {
  status: Status
  reply: string
  turn: number
  extracted: Extracted
  missing_fields: FieldName[]
  crisis: { level: 'high'; resources: CrisisResource[] } | null
  matches: Match[] | null
}

export const MAX_MESSAGE_LENGTH = 500
const MAX_HISTORY = 20
const TIMEOUT_MS = 40_000

const env = import.meta.env
const apiBase: string | null = env.VITE_API_URL
  ? String(env.VITE_API_URL).replace(/\/+$/, '')
  : env.DEV
    ? ''
    : null
export const isMockMode = env.VITE_CHAT_MOCK === '1' || apiBase === null

export const emptyExtracted = (): Extracted => ({ language: null, pain_points: [], budget_cad: null })

export function missingFields(e: Extracted): FieldName[] {
  const missing: FieldName[] = []
  if (e.language === null) missing.push('language')
  if (e.pain_points.length === 0) missing.push('pain_points')
  if (e.budget_cad === null) missing.push('budget_cad')
  return missing
}

export const trimHistory = (history: Message[]) => history.slice(-MAX_HISTORY)

/** 網路失敗、逾時或後端回 4xx/5xx 時丟出；status = "error" 的正常回應不會丟。 */
export class ChatNetworkError extends Error {}

export async function sendChat(req: ChatRequest): Promise<ChatResponse> {
  const body = { ...req, history: trimHistory(req.history) }
  if (isMockMode) return mockChat(body)

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${apiBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!res.ok) throw new ChatNetworkError(`HTTP ${res.status}`)
    return (await res.json()) as ChatResponse
  } catch (err) {
    throw err instanceof ChatNetworkError ? err : new ChatNetworkError(String(err))
  } finally {
    window.clearTimeout(timer)
  }
}

/** 喚醒後端（Render 免費方案閒置會休眠）。失敗不影響使用。 */
export function warmUp() {
  if (isMockMode) return
  fetch(`${apiBase}/health`).catch(() => {})
}

/* ───────────── 示範回應（不連線、不呼叫 AI） ───────────── */

const CRISIS_PATTERN = /自殺|不想活|想死|活不下去|結束生命|suicide|kill myself|end my life/i

const crisisResources = (): CrisisResource[] => [
  { name: t('chat.res988.name'), contact: t('chat.res988.contact'), hours: '24/7', note: t('chat.res988.note') },
  { name: t('chat.res911.name'), contact: '911', hours: '24/7', note: t('chat.res911.note') },
]

async function mockChat(req: ChatRequest): Promise<ChatResponse> {
  await new Promise((r) => window.setTimeout(r, 700))
  const turn = req.turn + 1
  const base = { turn, matches: null, crisis: null }

  if (CRISIS_PATTERN.test(req.message)) {
    return {
      ...base,
      status: 'crisis_alert',
      reply: t('chat.mock.crisis'),
      extracted: req.extracted,
      missing_fields: missingFields(req.extracted),
      crisis: { level: 'high', resources: crisisResources() },
    }
  }

  // 示範：假裝每輪補上一個缺漏欄位，第 2 輪後進入配對
  const extracted = { ...req.extracted, pain_points: [...req.extracted.pain_points] }
  const [filled] = missingFields(extracted)
  if (filled === 'language') extracted.language = '都可以'
  if (filled === 'pain_points') extracted.pain_points = ['其他']
  if (filled === 'budget_cad') extracted.budget_cad = 0
  const missing = missingFields(extracted)

  if (missing.length && turn < 2) {
    return { ...base, status: 'collecting', reply: t(`chat.ask.${missing[0]}`), extracted, missing_fields: missing }
  }
  return { ...base, status: 'matched', reply: t('chat.mock.matched'), extracted, missing_fields: [] }
}
