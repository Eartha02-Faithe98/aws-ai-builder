/**
 * Gemini 伺服器端呼叫（Netlify Function 專用；API Key 只在伺服器端，不進前端）。
 * 對應 backend/chatbot/llm.py：同一份 system prompt 與 JSON Schema（backend/data/step_prompt.json，
 * 由 backend/export_prompts.py 產生），直接呼叫 REST API，不需要額外套件。
 *
 * 環境變數：GEMINI_API_KEY（必填）、GEMINI_MODEL（預設 gemini-3.5-flash-lite）
 * 隱私：log 只記模型、延遲、token 數與錯誤類型，不記使用者內容。
 */
import stepPrompt from '../../../backend/data/step_prompt.json'
import { MAX_TURNS, conversationIsEnglish, missingFields, type StepResult } from '../../src/lib/chatCore'
import { known } from '../../src/lib/matching'
import type { ChatRequest, Extracted } from '../../src/lib/chatApi'

const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
const API = 'https://generativelanguage.googleapis.com/v1/models'
const HISTORY_LIMIT = 12 // 只送最近幾則，省 token
const TIMEOUT_MS = 12_000 // 單次呼叫
const BUDGET_MS = 20_000 // 一輪最多（含一次重試）

const schema = stepPrompt.schema
const LANGUAGES: string[] = schema.properties.language.enum.filter((l) => l !== 'unknown')
const PAIN_POINTS: string[] = schema.properties.pain_points.items.enum

export class GeminiError extends Error {
  readonly status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'GeminiError'
    this.status = status
  }
}

/** 附在 system prompt 後面的目前狀態（backend/chatbot/prompts.py step_state_note）。 */
export function stepStateNote(req: ChatRequest): string {
  const e = req.extracted
  const missing = missingFields(e)
  const english = conversationIsEnglish(req.history, req.message)
  const turn = req.turn + 1
  // 格式和 Python json.dumps(ensure_ascii=False) 相同（", "、": " 分隔）
  const stateJson =
    `{"language": ${JSON.stringify(e.language ?? 'unknown')}, ` +
    `"pain_points": [${e.pain_points.map((p) => JSON.stringify(p)).join(', ')}], ` +
    `"budget_cad": ${e.budget_cad ?? -1}}`
  return (
    `\n【目前狀態】這是第 ${turn} / ${MAX_TURNS} 輪。` +
    `\n回覆語言：${english ? 'English（整段對話都用英文）' : '繁體中文（整段對話都用中文）'}` +
    `\n已知欄位：${stateJson}` +
    `\n尚缺：${missing.length ? missing.join(', ') : '無'}` +
    (turn >= MAX_TURNS ? '\n這是最後一輪，請簡短感謝，不要再提問。' : '')
  )
}

/** Gemini 回傳的 JSON → StepResult。不合格就丟例外（backend/chatbot/llm.py parse_step）。 */
export function parseStep(raw: Record<string, unknown>): StepResult {
  const lang = String(raw.language)
  if (lang !== 'unknown' && !LANGUAGES.includes(lang)) throw new GeminiError(`bad language ${lang}`)
  const risk = raw.risk_level
  if (risk !== 'none' && risk !== 'low' && risk !== 'high') throw new GeminiError(`bad risk_level ${String(risk)}`)
  const budget = Number(raw.budget_cad)
  if (!Number.isFinite(budget)) throw new GeminiError('bad budget_cad')
  const pains = Array.isArray(raw.pain_points) ? raw.pain_points.map(String) : []
  const delta: Extracted = {
    language: lang === 'unknown' ? null : lang,
    pain_points: [...new Set(pains.filter((p) => PAIN_POINTS.includes(p)))].slice(0, 3),
    budget_cad: budget >= 0 ? budget : null,
    tags: known(Array.isArray(raw.tags) ? raw.tags.map(String) : []),
  }
  const reply = String(raw.reply ?? '').trim() || null
  return { delta, reply, risk, declined: raw.budget_declined === true }
}

function requestBody(req: ChatRequest) {
  const messages = [...req.history.slice(-HISTORY_LIMIT), { role: 'user' as const, content: req.message }]
  // Gemini 對話需從 user 開始：去掉開頭的助理訊息（開場白已涵蓋在 system prompt）
  while (messages.length && messages[0].role === 'assistant') messages.shift()
  return {
    systemInstruction: { parts: [{ text: stepPrompt.system + stepStateNote(req) }] },
    contents: messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
    },
  }
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
  usageMetadata?: Record<string, number>
  modelVersion?: string
}

async function callOnce(req: ChatRequest, apiKey: string, model: string, timeoutMs: number): Promise<StepResult> {
  const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(requestBody(req)),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) throw new GeminiError(`HTTP ${res.status}`, res.status)
  const data = (await res.json()) as GeminiResponse
  const u = data.usageMetadata
  if (u) {
    console.log(
      `gemini usage model=${data.modelVersion ?? model} prompt_tokens=${u.promptTokenCount} ` +
        `output_tokens=${u.candidatesTokenCount} thoughts_tokens=${u.thoughtsTokenCount} total_tokens=${u.totalTokenCount}`,
    )
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text) throw new GeminiError('empty response')
  return parseStep(JSON.parse(text) as Record<string, unknown>)
}

/** 503／5xx／逾時／連線錯誤值得重試一次；4xx（含 402 額度用完、429）不重試。 */
const isTransient = (e: unknown) =>
  e instanceof GeminiError ? (e.status ?? 0) >= 500 : e instanceof Error && /Timeout|Abort|fetch failed/i.test(e.name + e.message)

export function geminiStep(apiKey: string, model = DEFAULT_MODEL) {
  return async (req: ChatRequest): Promise<StepResult> => {
    const deadline = Date.now() + BUDGET_MS
    for (let attempt = 1; ; attempt++) {
      const started = Date.now()
      try {
        const result = await callOnce(req, apiKey, model, Math.min(TIMEOUT_MS, deadline - started))
        console.log(`llm ok provider=gemini attempt=${attempt} latency=${((Date.now() - started) / 1000).toFixed(2)}s`)
        return result
      } catch (e) {
        const name = e instanceof Error ? `${e.name}: ${e.message}` : 'unknown'
        console.warn(`llm fail provider=gemini attempt=${attempt} latency=${((Date.now() - started) / 1000).toFixed(2)}s err=${name}`)
        // Gemini 逾時下限約 10 秒，剩不到就不重試
        if (attempt > 1 || !isTransient(e) || deadline - Date.now() < 10_000) throw e
        await new Promise((r) => setTimeout(r, 1000))
      }
    }
  }
}
