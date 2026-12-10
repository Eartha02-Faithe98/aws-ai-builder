/**
 * 一段 AI 對話的狀態。存在 DemoFlowProvider（不在對話框裡），
 * 所以關閉對話框再打開會接著聊；只在記憶體中，重新整理網頁或按「重新開始」就清除。
 */
import { t, type CopyKey } from '../content/i18n'
import { answersToExtracted } from './answerMapping'
import {
  missingFields,
  type CrisisResource,
  type Extracted,
  type Match,
  type MatchStatus,
  type Message,
  type Status,
} from './chatApi'

export interface Bubble {
  role: 'user' | 'assistant'
  content: string
  isError?: boolean
}

export interface ChatState {
  /** 每段對話的編號：按「重新開始」後，上一段還在路上的回應不會寫進新對話。 */
  id: number
  /** 開始這段對話時的問卷答案。 */
  seed: string
  extracted: Extracted
  /** 送給後端的對話紀錄（不含錯誤訊息）。 */
  history: Message[]
  /** 畫面上的對話泡泡。 */
  bubbles: Bubble[]
  turn: number
  status: Status
  crisis: CrisisResource[] | null
  matches: Match[] | null
  /** 送出失敗的那句話，按「重試」會重送。 */
  failed: string | null
  pending: boolean
  draft: string
  /** 使用者已勾選同意（AI 不是諮商師、外部 AI 資料傳輸）。只在記憶體。 */
  consented: boolean
  /** Demo 分析面板：最近一輪的意圖、配對狀態、分析來源。 */
  intent: string | null
  matchStatus: MatchStatus | null
  nluSource: 'llm' | 'mock' | null
  /** 每個標籤最早由誰標出：ai = AI 模型，rule = 關鍵字規則（Demo 分析面板用） */
  tagSources: Record<string, 'ai' | 'rule'>
}

let seq = 0

export const answersKey = (answers: (CopyKey | null)[]) => answers.join('|')

function openerText(extracted: Extracted): string {
  const [first] = missingFields(extracted)
  return `${t('chat.opener')}${t(first ? (`chat.ask.${first}` as const) : 'chat.ask.more')}`
}

export function newChat(answers: (CopyKey | null)[]): ChatState {
  const extracted = answersToExtracted(answers)
  const opener = openerText(extracted)
  return {
    id: ++seq,
    seed: answersKey(answers),
    extracted,
    history: [{ role: 'assistant', content: opener }],
    bubbles: [{ role: 'assistant', content: opener }],
    turn: 0,
    status: 'collecting',
    crisis: null,
    matches: null,
    failed: null,
    pending: false,
    draft: '',
    consented: false,
    intent: null,
    matchStatus: null,
    nluSource: null,
    tagSources: {},
  }
}

/** /chat 獨立頁：不需要先填問卷，沒有開場白（先顯示歡迎畫面），欄位全部由對話取得。 */
export function newStandaloneChat(): ChatState {
  return { ...newChat([]), seed: 'standalone', history: [], bubbles: [] }
}

/** 使用者已經開始聊了嗎？（開始後改問卷答案也不會重置對話） */
export const hasStarted = (c: ChatState) => c.pending || c.bubbles.some((b) => b.role === 'user')

/**
 * 進入對話時要用哪一段：還沒開始聊而且問卷答案改了 → 用新答案重開；否則接著聊。
 */
export function resumeOrStart(current: ChatState | null, answers: (CopyKey | null)[]): ChatState {
  if (current && (hasStarted(current) || current.seed === answersKey(answers))) return current
  return newChat(answers)
}
