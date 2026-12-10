/**
 * GET /health — 前端顯示 AI 狀態用（Demo Mode／AI Connected／API Error）。
 * 只回布林值，不回金鑰或存取碼內容，也不呼叫 AI。
 */
import { CONTRACT_VERSION, checkAccess, env, hasResearchAccess, isMock, json } from '../lib/guard'

export const config = { path: '/health' }

export default async (req: Request) => {
  const access = checkAccess(req)
  return json({
    status: 'ok',
    contract: CONTRACT_VERSION,
    mock: isMock(),
    llm_ready: !isMock() && Boolean(env('GEMINI_API_KEY')) && access !== 'missing_config',
    access_ok: access === 'ok',
    // 只告訴「已授權」的呼叫端會用哪一份資料；不回傳任何名錄內容
    dataset: hasResearchAccess(req) ? 'bcacc_research' : 'demo',
  })
}
