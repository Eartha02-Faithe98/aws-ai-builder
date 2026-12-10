/**
 * BCACC 名錄資料（只在伺服器端）。
 *
 * - 名錄 JSON 不進 Git、不打包進前端：執行時從 BCACC_DATA_PATH 讀取。
 * - 只在 COUNSELLOR_DATASET=bcacc_research、且請求已通過 Demo 存取碼驗證後才會被呼叫。
 * - 轉換規則沿用 research/bcacc/adapter.ts（原文專長逐字對應；不推定費率、保險、接案、中英夾雜）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { adaptProfile, type AdaptedProfile, type BcaccProfile } from '../../research/bcacc/adapter'
import { tagLabel } from '../../src/lib/matching'
import type { ChatResponse } from '../../src/lib/chatApi'
import { env } from './guard'

let cache: { path: string; profiles: AdaptedProfile[] } | null = null

/**
 * BCACC_DATA_PATH 可以是絕對路徑（本機），或相對路徑（雲端，例如 private/bcacc-counsellors.json）。
 * 相對路徑依序找：Lambda 執行根目錄、Function 套件根目錄（chat.mjs 的上一層）、目前工作目錄。
 */
export function resolveDataPath(path: string): string {
  if (isAbsolute(path)) return path
  let moduleRoot: string | null = null
  try {
    moduleRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  } catch {
    /* 非檔案模組（測試打包）時略過 */
  }
  const roots = [process.env.LAMBDA_TASK_ROOT, moduleRoot, process.cwd()].filter((r): r is string => !!r)
  return roots.map((r) => resolve(r, path)).find((p) => existsSync(p)) ?? resolve(roots[0], path)
}

/** 讀取並轉換名錄；路徑沒設定或檔案讀不到就丟例外（呼叫端回 503，不會改用其他資料）。 */
export function researchProfiles(): AdaptedProfile[] {
  const setting = env('BCACC_DATA_PATH')
  if (!setting) throw new Error('BCACC_DATA_PATH is not set')
  const path = resolveDataPath(setting)
  if (cache?.path === path) return cache.profiles
  const raw = JSON.parse(readFileSync(path, 'utf8')) as { profiles?: BcaccProfile[] }
  if (!Array.isArray(raw.profiles) || raw.profiles.length === 0) throw new Error('BCACC dataset has no profiles')
  const profiles = raw.profiles.map(adaptProfile)
  cache = { path, profiles }
  return profiles
}

/** 推薦結果補上原始來源連結、研究標記，以及每個專長的名錄原文依據。 */
export function withResearchDetails(resp: ChatResponse, profiles: AdaptedProfile[]): ChatResponse {
  if (!resp.matches) return resp
  const byId = new Map(profiles.map((p) => [p.counsellor.id, p]))
  const pains = resp.extracted.tags.filter((t) => t.startsWith('pain_'))
  return {
    ...resp,
    matches: resp.matches.map((m) => {
      const p = byId.get(m.id)
      if (!p) return m
      const evidence = pains
        .filter((t) => p.evidence[t])
        .map((t) => `${tagLabel(t)}（名錄原文：${p.evidence[t].join('、')}）`)
      const reasons = evidence.length ? [...m.match_reasons, `專長依據：${evidence.join('；')}`] : m.match_reasons
      return {
        ...m,
        is_demo: false,
        research_only: true,
        source_url: p.research.source_url,
        match_reasons: reasons,
        why_she_gets_you: `${reasons.join('；')}。`,
      }
    }),
  }
}
