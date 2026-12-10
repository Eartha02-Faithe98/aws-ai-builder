/**
 * Chatbot API（對應 docs/api_contract.md v1.2；後端 backend/main.py）
 *
 * 連線方式：
 * - 開發（npm run dev）：呼叫同網域的 /api/chat，由 vite.config.ts 轉給本機 FastAPI 後端 :8000。
 * - 正式部署（Netlify）：呼叫同網域的 /api/chat、/health（landing/netlify/functions）。
 *   另一個網址的後端：設定 VITE_API_URL。
 * - VITE_CHAT_MOCK=1：不連線，在瀏覽器跑示範回應（關鍵字標籤＋lib/matching.ts 媒合），
 *   純靜態部署（ZIP 拖放）用這個。
 *
 * Demo 存取碼：網址帶 ?code=xxx 開啟一次，存在這個分頁（sessionStorage），
 * 之後每次呼叫都放在 X-Demo-Access-Code 標頭，由伺服器端比對（存取碼不寫在前端程式碼裡）。
 */
import { MAX_HISTORY, chatTurn } from './chatCore'

export type Role = 'user' | 'assistant'
export type Status = 'collecting' | 'crisis_alert' | 'matched' | 'error'
export type FieldName = 'language' | 'pain_points' | 'budget_cad'
export type MatchStatus = 'match_found' | 'alternatives_available' | 'no_match'

export interface Message {
  role: Role
  content: string
}

/** 標籤值暫定（契約 v1.2），分類改版時與 backend/chatbot/schema.py 一起更新。 */
export interface Extracted {
  language: string | null
  pain_points: string[]
  budget_cad: number | null
  /** 偵測到的標籤（backend/data/tags.json），例如 pain_anxiety、lang_mandarin、cov_unsure */
  tags: string[]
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
  rate_per_session: number | null
  currency: string
  free_intake: boolean | null
  location: string
  bio: string
  is_demo?: boolean
  code_switch?: boolean
  /** BCACC 名錄資料（未查核、非正式合作） */
  research_only?: boolean
  /** BCACC 原始名錄頁面 */
  source_url?: string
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
  intent?: string | null
  match_status?: MatchStatus | null
  nlu_source?: 'llm' | 'mock' | null
  /** 本輪由 AI 模型標註的標籤 */
  tags_ai?: string[]
  /** 本輪由關鍵字規則補標的標籤 */
  tags_rules?: string[]
}

export { MAX_MESSAGE_LENGTH, emptyExtracted, missingFields } from './chatCore'

const TIMEOUT_MS = 40_000

const env = import.meta.env
const apiBase = env.VITE_API_URL ? String(env.VITE_API_URL).replace(/\/+$/, '') : ''
export const isMockMode = env.VITE_CHAT_MOCK === '1'

const ACCESS_KEY = 'nph-demo-access-code'

/** 網址上的 ?code= 存進這個分頁後就從網址拿掉（避免分享連結時一起帶出去）。 */
function accessCode(): string | null {
  try {
    const url = new URL(window.location.href)
    const fromUrl = url.searchParams.get('code')
    if (fromUrl) {
      window.sessionStorage.setItem(ACCESS_KEY, fromUrl.trim())
      url.searchParams.delete('code')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    return window.sessionStorage.getItem(ACCESS_KEY)
  } catch {
    return null
  }
}

function apiHeaders(json = false): Record<string, string> {
  const headers: Record<string, string> = json ? { 'Content-Type': 'application/json' } : {}
  const code = accessCode()
  if (code) headers['X-Demo-Access-Code'] = code
  return headers
}

export const trimHistory = (history: Message[]) => history.slice(-MAX_HISTORY)

/** 網路失敗、逾時或後端回 4xx/5xx 時丟出；status = "error" 的正常回應不會丟。 */
export class ChatNetworkError extends Error {}
/** 伺服器回 401：Demo 存取碼沒帶或不正確。 */
export class ChatAccessError extends ChatNetworkError {}

/** 使用者在對話頁輸入的存取碼（只存在這個分頁）。 */
export function saveAccessCode(code: string | null) {
  try {
    if (code) window.sessionStorage.setItem(ACCESS_KEY, code.trim())
    else window.sessionStorage.removeItem(ACCESS_KEY)
  } catch {
    /* 無痕模式等無法存取時略過 */
  }
}

export async function sendChat(req: ChatRequest): Promise<ChatResponse> {
  const body = { ...req, history: trimHistory(req.history) }
  if (isMockMode) return mockChat(body)

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${apiBase}/api/chat`, {
      method: 'POST',
      headers: apiHeaders(true),
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (res.status === 401) throw new ChatAccessError('HTTP 401')
    if (!res.ok) throw new ChatNetworkError(`HTTP ${res.status}`)
    return (await res.json()) as ChatResponse
  } catch (err) {
    throw err instanceof ChatNetworkError ? err : new ChatNetworkError(String(err))
  } finally {
    window.clearTimeout(timer)
  }
}

export interface Health {
  mock: boolean
  /** 後端是否設定了 AI 金鑰（舊版後端沒有這個欄位） */
  llm_ready?: boolean
  /** Netlify Functions：Demo 存取碼是否正確（FastAPI 後端沒有這個欄位） */
  access_ok?: boolean
  /** Netlify Functions：媒合使用哪一份諮商師資料 */
  dataset?: 'demo' | 'bcacc_research'
  /** Netlify Functions：諮商師資料是否可讀取（只有布林值） */
  dataset_ready?: boolean
}

/** 喚醒後端並回傳狀態；連不上時回傳 null。存取碼不對時 llm_ready 視為 false（顯示 API Error）。 */
export async function warmUp(): Promise<Health | null> {
  if (isMockMode) return null
  try {
    const res = await fetch(`${apiBase}/health`, { headers: apiHeaders() })
    if (!res.ok) return null
    // 還沒輸入存取碼（access_ok=false）不是服務錯誤：由同意卡片要求輸入，狀態燈只看伺服器是否就緒
    return (await res.json()) as Health
  } catch {
    return null
  }
}

/* ───────────── 示範回應（不連線、不呼叫 AI；流程在 lib/chatCore.ts） ───────────── */

async function mockChat(req: ChatRequest): Promise<ChatResponse> {
  await new Promise((r) => window.setTimeout(r, 700))
  return chatTurn(req)
}
