/**
 * 問卷選項 → chatbot 欄位的對照表（暫定，契約 v1.1）
 *
 * 分類或問卷選項改版時只改這個檔案：
 * - ANSWER_MAP：選項代表的欄位值；沒列出的選項 = 不帶任何值，由 AI 在聊天中追問。
 * - UNSURE_OPTIONS：選了任何一個就直接進入 AI 聊天（B 方案）。
 *
 * Q3（保險）只帶入保險標籤（cov_*），沒有金額；選「不太確定」= cov_unsure，不會擋住媒合。
 */
import type { CopyKey } from '../content/i18n'
import { emptyExtracted, type Extracted } from './chatApi'

const ANSWER_MAP: Partial<Record<CopyKey, Partial<Extracted>>> = {
  'demo.q1.o1': { pain_points: ['跨代衝突'], tags: ['pain_intergenerational'] },
  'demo.q1.o2': { pain_points: ['移民適應'], tags: ['pain_immigration'] },
  'demo.q1.o3': { pain_points: ['職場壓力'], tags: ['pain_work'] },
  // 'demo.q1.o4' 還不確定 → 由 AI 追問

  'demo.q2.o1': { language: '中文', tags: ['lang_mandarin'] }, // 國語
  'demo.q2.o2': { language: '中文', tags: ['lang_cantonese'] }, // 粵語
  'demo.q2.o3': { language: '都可以', tags: ['lang_bilingual_codeswitch'] }, // 中英夾雜
  'demo.q2.o4': { language: '英文', tags: ['lang_english'] },

  'demo.q3.o1': { tags: ['cov_employer'] },
  'demo.q3.o2': { tags: ['cov_unsure'] },
  'demo.q3.o3': { tags: ['cov_self_pay'] },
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
    if (mapped.tags) result.tags = [...result.tags, ...mapped.tags]
  }
  return result
}
