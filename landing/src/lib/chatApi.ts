/**
 * Chatbot API（對應 docs/api_contract.md v1.2；後端 backend/main.py）
 *
 * 連線方式：
 * - 開發（npm run dev）：呼叫同網域的 /api/chat，由 vite.config.ts 轉給本機後端 :8000。
 * - 正式建置：設定 VITE_API_URL（例如 https://xxx.onrender.com）才會連線；
 *   沒設定時使用下方的示範回應（關鍵字標籤＋真的跑 lib/matching.ts 媒合），靜態網站（Netlify）也能操作完整流程。
 * - 任何環境設定 VITE_CHAT_MOCK=1 都會強制使用示範回應。
 */
import { t } from '../content/i18n'
import { applyTags, coverageUnsure, match, mergeTags, tagText } from './matching'
import crisisKeywords from '../../../backend/chatbot/crisis_keywords.txt?raw'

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

export const emptyExtracted = (): Extracted => ({ language: null, pain_points: [], budget_cad: null, tags: [] })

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

export interface Health {
  mock: boolean
  /** 後端是否設定了 AI 金鑰（舊版後端沒有這個欄位） */
  llm_ready?: boolean
}

/** 喚醒後端並回傳狀態；連不上時回傳 null。 */
export async function warmUp(): Promise<Health | null> {
  if (isMockMode) return null
  try {
    const res = await fetch(`${apiBase}/health`)
    return res.ok ? ((await res.json()) as Health) : null
  } catch {
    return null
  }
}

/* ───────────── 示範回應（不連線、不呼叫 AI） ───────────── */

/** 和後端第一層護欄用同一份關鍵字（backend/chatbot/crisis_keywords.txt）。 */
const CRISIS_WORDS = crisisKeywords
  .split(/\r?\n/)
  .map((w) => w.trim())
  .filter((w) => w && !w.startsWith('#'))
const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const CRISIS_PATTERN = new RegExp(CRISIS_WORDS.map(escapeRe).join('|'), 'i')

const crisisResources = (): CrisisResource[] => [
  { name: t('chat.res988.name'), contact: t('chat.res988.contact'), hours: '24/7', note: t('chat.res988.note') },
  { name: t('chat.res911.name'), contact: '911', hours: '24/7', note: t('chat.res911.note') },
]

const MAX_TURNS = 4

function intentOf(tags: string[]): string {
  const groups = new Set(tags.map((x) => x.split('_')[0]))
  if (groups.has('pain')) return 'share_concern'
  if (groups.has('lang')) return 'language_preference'
  if (groups.has('cov')) return 'coverage_info'
  return 'other'
}

/** 和後端 MOCK_LLM=1 同樣的流程：關鍵字標籤 → 補欄位 → 缺什麼問什麼 → 媒合。 */
async function mockChat(req: ChatRequest): Promise<ChatResponse> {
  await new Promise((r) => window.setTimeout(r, 700))
  const turn = req.turn + 1
  const base = { turn, matches: null, crisis: null, nlu_source: 'mock' as const }

  if (CRISIS_PATTERN.test(req.message)) {
    return {
      ...base,
      status: 'crisis_alert',
      reply: t('chat.mock.crisis'),
      extracted: req.extracted,
      missing_fields: missingFields(req.extracted),
      crisis: { level: 'high', resources: crisisResources() },
      intent: 'crisis_support',
    }
  }

  let turnTags = tagText(req.message)
  const onlyBudgetLeft = missingFields(req.extracted).join() === 'budget_cad'
  if (onlyBudgetLeft && /不知道|不確定|不想講|不想說|not sure|don't know|rather not/i.test(req.message)) {
    turnTags = mergeTags(turnTags, ['cov_unsure'])
  }
  const extracted = applyTags(req.extracted, turnTags)
  const missing = missingFields(extracted)
  const newTags = turnTags.filter((x) => !req.extracted.tags.includes(x))
  const intent = intentOf(newTags.length ? newTags : turnTags)
  const ready = !missing.length || (missing.join() === 'budget_cad' && coverageUnsure(extracted))

  if (!ready && turn < MAX_TURNS) {
    return {
      ...base,
      status: 'collecting',
      reply: t(`chat.ask.${missing[0]}`),
      extracted,
      missing_fields: missing,
      intent,
      tags_rules: turnTags,
    }
  }
  const { status, matches } = match(extracted)
  return {
    ...base,
    status: 'matched',
    reply: t(status === 'no_match' ? 'chat.noMatchReply' : 'chat.mock.matched'),
    extracted,
    missing_fields: missing,
    intent,
    match_status: status,
    matches,
    tags_rules: turnTags,
  }
}
