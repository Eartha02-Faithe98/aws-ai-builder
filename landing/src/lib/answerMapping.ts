/**
 * 問卷選項 → chatbot 欄位的對照表（暫定，契約 v1.1）
 *
 * 分類或問卷選項改版時只改這個檔案：
 * - ANSWER_MAP：選項代表的欄位值；沒列出的選項 = 不帶任何值，由 AI 在聊天中追問。
 * - UNSURE_OPTIONS：選了任何一個就直接進入 AI 聊天（B 方案）。
 *
 * 目前限制：Q3（保險）在 v1.1 沒有對應欄位（只有預算金額 budget_cad），
 * 所以預算一律由 AI 追問；契約 v2.0 加入保險類別後再補進來。
 */
import type { CopyKey } from '../content/i18n'
import { emptyExtracted, type Extracted } from './chatApi'

const ANSWER_MAP: Partial<Record<CopyKey, Partial<Extracted>>> = {
  'demo.q1.o1': { pain_points: ['跨代衝突'] },
  'demo.q1.o2': { pain_points: ['移民適應'] },
  'demo.q1.o3': { pain_points: ['職場壓力'] },
  // 'demo.q1.o4' 還不確定 → 由 AI 追問

  'demo.q2.o1': { language: '中文' }, // 國語
  'demo.q2.o2': { language: '中文' }, // 粵語（v1.1 只有中文／英文／都可以）
  'demo.q2.o3': { language: '都可以' }, // 中英夾雜
  'demo.q2.o4': { language: '英文' },
}

export const UNSURE_OPTIONS: readonly CopyKey[] = ['demo.q1.o4', 'demo.q3.o2']

export const hasUnsureAnswer = (answers: (CopyKey | null)[]) =>
  answers.some((a) => a !== null && UNSURE_OPTIONS.includes(a))

/** 把問卷答案轉成聊天的初始 extracted。 */
export function answersToExtracted(answers: (CopyKey | null)[]): Extracted {
  const result = emptyExtracted()
  for (const a of answers) {
    const mapped = a ? ANSWER_MAP[a] : undefined
    if (!mapped) continue
    if (mapped.language !== undefined) result.language = mapped.language
    if (mapped.pain_points) result.pain_points = [...result.pain_points, ...mapped.pain_points]
    if (mapped.budget_cad !== undefined) result.budget_cad = mapped.budget_cad
  }
  return result
}
