/**
 * Feature flags
 *
 * 優先順序（後者覆蓋前者）：
 *   1. 下方 defaults
 *   2. 建置時環境變數：VITE_SHOW_EVENTS=false、VITE_SHOW_TESTIMONIALS=true …
 *   3. 網址參數（方便 QA / Demo）：?flags=show_testimonials,show_events=0
 */
export type FlagName =
  | 'show_events'
  | 'show_testimonials'
  | 'show_about_story'
  | 'show_review_notes'
  | 'show_ai_chat'
  | 'show_ai_analysis'

const defaults: Record<FlagName, boolean> = {
  show_events: true,
  // 未取得真實、經同意的見證前，一律隱藏。
  show_testimonials: false,
  // 只顯示品牌命名由來；創辦人故事待補，不會被虛構。
  show_about_story: true,
  // 「待查證／待確認／待補」審閱標記與「審閱模式」提示。正式版關閉；QA 可用 ?flags=show_review_notes 暫時開啟。
  show_review_notes: false,
  // 首頁右下角「問問 AI 助手」入口（開啟 /chat 獨立頁）。問卷流程不受影響。
  show_ai_chat: true,
  // AI 對話裡的「AI 分析（Demo）」面板：意圖、標籤、欄位、配對狀態。正式上線前改為 false。
  show_ai_analysis: true,
}

const envMap: Record<FlagName, string | undefined> = {
  show_events: import.meta.env.VITE_SHOW_EVENTS,
  show_testimonials: import.meta.env.VITE_SHOW_TESTIMONIALS,
  show_about_story: import.meta.env.VITE_SHOW_ABOUT_STORY,
  show_review_notes: import.meta.env.VITE_SHOW_REVIEW_NOTES,
  show_ai_chat: import.meta.env.VITE_SHOW_AI_CHAT,
  show_ai_analysis: import.meta.env.VITE_SHOW_AI_ANALYSIS,
}

const isFlag = (name: string): name is FlagName => name in defaults

const parseBool = (v: string) => !['0', 'false', 'off', 'no'].includes(v.toLowerCase())

function resolveFlags(): Record<FlagName, boolean> {
  const flags = { ...defaults }

  for (const name of Object.keys(envMap) as FlagName[]) {
    const v = envMap[name]
    if (v !== undefined && v !== '') flags[name] = parseBool(v)
  }

  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('flags')
    if (param) {
      for (const entry of param.split(',')) {
        const [rawName, rawValue] = entry.trim().split('=')
        if (isFlag(rawName)) flags[rawName] = rawValue === undefined ? true : parseBool(rawValue)
      }
    }
  }
  return flags
}

export const flags = resolveFlags()
