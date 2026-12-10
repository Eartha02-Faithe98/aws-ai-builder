/**
 * GET /health — 前端顯示 AI 狀態用（Demo Mode／AI Connected／API Error）。
 * 只回布林值，不回金鑰或存取碼內容，也不呼叫 AI。
 */
import { CONTRACT_VERSION, checkAccess, env, isMock, json, researchEnabled } from '../lib/guard'
import { researchProfiles } from '../lib/research'

/** 名錄模式下確認資料讀得到（只回布林值，不回任何內容）；虛構資料一律就緒。 */
function datasetReady(): boolean {
  if (!researchEnabled()) return true
  try {
    return researchProfiles().length > 0
  } catch {
    return false
  }
}

export const config = { path: '/health' }

export default async (req: Request) => {
  const access = checkAccess(req)
  const ready = datasetReady()
  return json({
    status: 'ok',
    contract: CONTRACT_VERSION,
    mock: isMock(),
    llm_ready: !isMock() && Boolean(env('GEMINI_API_KEY')) && access !== 'missing_config' && ready,
    access_ok: access === 'ok',
    // 只說明使用哪一份資料（讓同意文字先顯示正確說明）；不回傳任何名錄內容
    dataset: researchEnabled() ? 'bcacc_research' : 'demo',
    dataset_ready: ready,
  })
}
