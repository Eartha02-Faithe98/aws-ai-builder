/**
 * 一輪對話的流程（瀏覽器示範模式與 Netlify Function 共用；不碰 window / import.meta）。
 * 對應 backend/chatbot/core.py 的 chat_turn() 加上 backend/main.py 的 respond()，改流程時兩邊一起改。
 *
 * - 沒給 step：示範模式，關鍵字標籤（不呼叫 AI），和之前瀏覽器示範回應完全相同。
 * - 給 step（例如 Gemini）：AI 萃取欄位與標籤，關鍵字規則補標；回應帶 tags_ai / tags_rules。
 * 契約：chatTurn 不丟例外，失敗時回 status = "error"。
 */
import { t } from '../content/i18n'
import crisisData from '../../../backend/data/crisis_keywords.json'
import { PAIN_TO_TAG, applyTags, coverageUnsure, match, mergeTags, tagText, type Counsellor } from './matching'
import type { ChatRequest, ChatResponse, CrisisResource, Extracted, FieldName, Message } from './chatApi'

export const MAX_TURNS = 4
export const MAX_MESSAGE_LENGTH = 500
export const MAX_HISTORY = 20

export const emptyExtracted = (): Extracted => ({ language: null, pain_points: [], budget_cad: null, tags: [] })

export function missingFields(e: Extracted): FieldName[] {
  const missing: FieldName[] = []
  if (e.language === null) missing.push('language')
  if (e.pain_points.length === 0) missing.push('pain_points')
  if (e.budget_cad === null) missing.push('budget_cad')
  return missing
}

/* ───────────── 護欄與語言（backend/chatbot/guardrail.py） ───────────── */

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const CRISIS_PATTERN = new RegExp(crisisData.keywords.map(escapeRe).join('|'), 'i')
export const isCrisis = (text: string) => CRISIS_PATTERN.test(text)

/** 訊息以英文字母為主 → 用英文模板回覆。 */
export function isEnglish(text: string): boolean {
  const letters = [...text].filter((c) => /\p{L}/u.test(c))
  return letters.length > 0 && letters.filter((c) => c.charCodeAt(0) < 128).length / letters.length > 0.6
}

/** 整段對話固定用同一種語言：看使用者第一則訊息。 */
export const conversationIsEnglish = (history: Message[], message: string) =>
  isEnglish(history.find((m) => m.role === 'user')?.content ?? message)

const crisisResources = (): CrisisResource[] => [
  { name: t('chat.res988.name'), contact: t('chat.res988.contact'), hours: '24/7', note: t('chat.res988.note') },
  { name: t('chat.res911.name'), contact: '911', hours: '24/7', note: t('chat.res911.note') },
]

/* AI 模式的固定回覆（和 backend/chatbot/core.py、guardrail.py、main.py 相同） */
const REPLY = {
  crisis:
    '謝謝你願意說出來，聽起來你現在承受很多。你的安全最重要，請現在就聯絡下面的求助資源，他們 24 小時都有人可以陪你。如果有立即危險，請撥打 911。',
  crisisEn:
    "Thank you for telling me. It sounds like you're carrying a lot right now, and your safety matters most. Please reach out to the resources below — someone is available 24/7. If you are in immediate danger, call 911.",
  matched: '謝謝你願意分享這些，我幫你找了幾位可能適合的諮商師，可以看看他們的介紹 👇',
  matchedEn: 'Thank you for sharing. Here are a few counsellors who might be a good fit for you 👇',
  noMatchEn:
    'Thank you for sharing. None of the demo counsellors match your language needs yet. Tap Restart to try different preferences.',
  error:
    '抱歉，系統剛剛有點忙不過來，請稍後按「重試」再試一次。如果你現在需要立即幫助，請撥打或傳訊 988，緊急危險請撥 911。',
  errorEn:
    'Sorry, the system is busy right now. Please tap Retry in a moment. If you need help right now, call or text 988, or call 911 in an emergency.',
}
const QUESTIONS: Record<FieldName, string> = {
  pain_points: '可以多說一點最近最困擾你的是什麼嗎？例如家人相處、工作、適應新環境之類的。',
  language: '你比較希望用中文還是英文跟諮商師聊呢？兩種都可以也沒問題。',
  budget_cad:
    '最後想了解一下，你有延伸醫療保險（Extended Health Benefits）嗎？一年大概可以用多少（CAD）？自費的話大概預算多少也可以。',
}

/* ───────────── 意圖（規則判斷，分析面板用） ───────────── */

export function intentOf(tags: string[]): string {
  const groups = new Set(tags.map((x) => x.split('_')[0]))
  if (groups.has('pain')) return 'share_concern'
  if (groups.has('lang')) return 'language_preference'
  if (groups.has('cov')) return 'coverage_info'
  return 'other'
}

/** 意圖看「這一輪新出現」的標籤（AI 常把前幾輪的困擾標籤一起帶回來）。 */
const turnIntent = (turnTags: string[], before: string[]) => {
  const fresh = turnTags.filter((x) => !before.includes(x))
  return intentOf(fresh.length ? fresh : turnTags)
}

/* ───────────── 一輪對話 ───────────── */

/** AI 這一輪的輸出（backend/chatbot/llm.py parse_step 的結果）。 */
export interface StepResult {
  delta: Extracted
  reply: string | null
  risk: 'none' | 'low' | 'high'
  declined: boolean
}
export type Step = (req: ChatRequest) => Promise<StepResult>

function withMatches(resp: ChatResponse, english: boolean, counsellors?: Counsellor[]): ChatResponse {
  if (resp.status !== 'matched') return resp
  const { status, matches } = match(resp.extracted, 3, counsellors)
  const reply = status === 'no_match' ? (english ? REPLY.noMatchEn : t('chat.noMatchReply')) : resp.reply
  return { ...resp, match_status: status, matches, reply }
}

/** counsellors：媒合用的諮商師資料；沒給就是 6 位虛構示範資料。 */
export async function chatTurn(req: ChatRequest, step?: Step, counsellors?: Counsellor[]): Promise<ChatResponse> {
  if (!step) return withMatches(mockTurn(req), false, counsellors)
  const english = conversationIsEnglish(req.history, req.message)
  try {
    return withMatches(await aiTurn(req, step, english), english, counsellors)
  } catch (err) {
    // 只記錯誤類型，不記使用者內容
    console.error('chat turn failed:', err instanceof Error ? err.name + ': ' + err.message : 'unknown')
    return {
      status: 'error',
      reply: english ? REPLY.errorEn : REPLY.error,
      turn: req.turn,
      extracted: req.extracted,
      missing_fields: missingFields(req.extracted),
      crisis: null,
      matches: null,
    }
  }
}

/** 示範模式：關鍵字標籤 → 補欄位 → 缺什麼問什麼 → 媒合（不呼叫 AI）。 */
function mockTurn(req: ChatRequest): ChatResponse {
  const turn = req.turn + 1
  const base = { turn, matches: null, crisis: null, nlu_source: 'mock' as const }

  if (isCrisis(req.message)) {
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
  const intent = turnIntent(turnTags, req.extracted.tags)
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
  return {
    ...base,
    status: 'matched',
    reply: t('chat.mock.matched'),
    extracted,
    missing_fields: missing,
    intent,
    tags_rules: turnTags,
  }
}

/** 舊欄位 + AI 新萃取的欄位（backend/chatbot/core.py _merge）。 */
const mergeExtracted = (old: Extracted, next: Extracted): Extracted => ({
  language: next.language ?? old.language,
  pain_points: [...new Set([...old.pain_points, ...next.pain_points])].slice(0, 3),
  budget_cad: next.budget_cad ?? old.budget_cad,
  tags: old.tags,
})

/** AI 模式（backend/chatbot/core.py chat_turn 的正式模式分支）。 */
async function aiTurn(req: ChatRequest, step: Step, english: boolean): Promise<ChatResponse> {
  const turn = req.turn + 1
  const crisisReply = english ? REPLY.crisisEn : REPLY.crisis

  // 第一層護欄：關鍵字，不呼叫 AI
  if (isCrisis(req.message)) {
    return {
      status: 'crisis_alert',
      reply: crisisReply,
      turn,
      extracted: req.extracted,
      missing_fields: missingFields(req.extracted),
      crisis: { level: 'high', resources: crisisResources() },
      matches: null,
      intent: 'crisis_support',
    }
  }

  const { delta, reply, risk, declined } = await step(req)

  // 標籤來源分開記：AI 標的（含 AI 判斷的困擾）vs 關鍵字規則補標
  let aiTags = mergeTags(
    delta.tags,
    delta.pain_points.flatMap((p) => (PAIN_TO_TAG[p] ? [PAIN_TO_TAG[p]] : [])),
  )
  let turnTags = mergeTags(delta.tags, tagText(req.message))
  if (declined && delta.budget_cad === null) {
    turnTags = mergeTags(turnTags, ['cov_unsure'])
    aiTags = mergeTags(aiTags, ['cov_unsure'])
  }
  turnTags = mergeTags(turnTags, aiTags)
  const tagInfo = { tags_ai: aiTags, tags_rules: turnTags.filter((x) => !aiTags.includes(x)) }
  const extracted = applyTags(mergeExtracted(req.extracted, delta), turnTags)
  const missing = missingFields(extracted)
  const intent = turnIntent(turnTags, req.extracted.tags)
  const base = { turn, extracted, missing_fields: missing, matches: null, nlu_source: 'llm' as const, ...tagInfo }

  // 第二層護欄：AI 判斷高風險
  if (risk === 'high') {
    return {
      ...base,
      status: 'crisis_alert',
      reply: crisisReply,
      crisis: { level: 'high', resources: crisisResources() },
      intent: 'crisis_support',
    }
  }

  // 使用者明說不知道／不想給預算（cov_unsure）→ 預算不再是必填，直接媒合
  const onlyBudget = missing.join() === 'budget_cad'
  const ready = !missing.length || (onlyBudget && (declined || coverageUnsure(extracted)))
  if (ready || turn >= MAX_TURNS) {
    // 收尾句用固定模板（AI 在這裡偶爾會多問一句）
    return { ...base, status: 'matched', reply: english ? REPLY.matchedEn : REPLY.matched, crisis: null, intent }
  }
  return { ...base, status: 'collecting', reply: reply || QUESTIONS[missing[0]], crisis: null, intent }
}
