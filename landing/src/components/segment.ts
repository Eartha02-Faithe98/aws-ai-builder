/**
 * 中文標題斷行：大字標題若照字元斷行，常會出現「自／己」「好好說／過」這種斷在詞中間的情形。
 * 這裡用瀏覽器內建的 Intl.Segmenter 把句子切成詞，標點黏在前一個詞後面，
 * 元件再把每個詞包成不可斷行的 span，讓換行只發生在詞與詞之間。
 * 不支援 Segmenter 的瀏覽器退回逐字斷行（與改版前相同）。
 */
const PUNCT = /^[，。、；：！？」』）,.;:!?)]+$/
const OPEN = /^[「『（(]+$/

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null

/** hints：手動指定的斷點（拼起來必須與原文完全相同，否則忽略）。 */
export function phrases(text: string, hints?: string[]): string[] {
  if (hints && hints.join('') === text) return hints
  if (!segmenter) return Array.from(text)
  const out: string[] = []
  let pendingOpen = ''
  for (const { segment } of segmenter.segment(text)) {
    if (PUNCT.test(segment) && out.length) out[out.length - 1] += segment
    else if (OPEN.test(segment)) pendingOpen += segment
    else {
      out.push(pendingOpen + segment)
      pendingOpen = ''
    }
  }
  if (pendingOpen) out.push(pendingOpen)
  return mergeShortQuotes(out)
}

/** 引號內的短句（例如「最近好嗎」）視為一個單位，不在引號中間斷行。 */
const QUOTE_MAX = 8
function mergeShortQuotes(parts: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    if (/^[「『]/.test(p) && !/[」』]/.test(p)) {
      let joined = p
      let j = i + 1
      while (j < parts.length && !/[」』]/.test(joined) && joined.length <= QUOTE_MAX + 2) joined += parts[j++]
      if (/[」』]/.test(joined) && joined.replace(/[「『」』，。、；：！？]/g, '').length <= QUOTE_MAX) {
        out.push(joined)
        i = j - 1
        continue
      }
    }
    out.push(p)
  }
  return out
}

/** 是否為純空白片段（例如英文與中文之間的空格）。 */
export const isSpace = (part: string) => /^\s+$/.test(part)
