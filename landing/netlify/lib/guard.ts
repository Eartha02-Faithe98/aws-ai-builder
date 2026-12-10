/**
 * Netlify Functions 的最小存取保護（伺服器端）。
 *
 * 環境變數（Netlify → Project configuration → Environment variables；不要用 VITE_ 前綴）
 *   GEMINI_API_KEY      真實 AI 模式必填
 *   MOCK_LLM=1          示範模式：關鍵字規則回覆，不呼叫 AI（不需要金鑰）
 *   DEMO_ACCESS_CODE    Demo 存取碼。真實 AI 模式必填（沒設定時拒絕呼叫，避免公開網址被直接消耗額度）；
 *                       示範模式有設定才檢查
 *   COUNSELLOR_DATASET  demo（預設，6 位虛構諮商師，本機開發與測試用）或 bcacc_research
 *                       （通過 Demo 存取碼的請求用 18 位 BCACC 名錄媒合；此模式一律必須設定 DEMO_ACCESS_CODE）
 *   BCACC_DATA_PATH     BCACC 名錄 JSON 的檔案路徑（只由伺服器讀取，不進 Git、不進前端）
 *   RATE_LIMIT_PER_MIN         每個 IP 每分鐘幾次（預設 10）
 *   RATE_LIMIT_GLOBAL_PER_MIN  整站每分鐘幾次（預設 60；單一 Function 執行個體內的保險，不是全站精確值）
 *
 * 每 IP 限流主要由 Netlify 平台的 rateLimit 設定負責（chat.mts 的 config），這裡的記憶體計數是第二道保險，
 * 也讓本機測試（netlify dev）看得到 429。
 */
import { createHash, timingSafeEqual } from 'node:crypto'

export const CONTRACT_VERSION = '1.2'

export const env = (name: string) => process.env[name]?.trim() || undefined
export const isMock = () => env('MOCK_LLM') === '1'

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  })

const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest()

export type AccessResult = 'ok' | 'missing_config' | 'denied'

/** 媒合是否使用 BCACC 名錄（由伺服器設定決定，使用者無法切換）。 */
export const researchEnabled = () => env('COUNSELLOR_DATASET') === 'bcacc_research'

/**
 * 比對 X-Demo-Access-Code 標頭（固定時間比較）。
 * BCACC 名錄模式下一律需要存取碼：沒設定 DEMO_ACCESS_CODE 就拒絕服務（即使是示範模式），避免名錄被任意取得。
 */
export function checkAccess(req: Request): AccessResult {
  const expected = env('DEMO_ACCESS_CODE')
  if (!expected) return isMock() && !researchEnabled() ? 'ok' : 'missing_config'
  const given = req.headers.get('x-demo-access-code')?.trim() ?? ''
  return given && timingSafeEqual(digest(given), digest(expected)) ? 'ok' : 'denied'
}

/* ───────────── 記憶體滑動視窗（單一執行個體；冷啟動就歸零） ───────────── */

const hits = new Map<string, number[]>()

export function allow(ip: string, now = Date.now()): boolean {
  const perIp = Number(env('RATE_LIMIT_PER_MIN') ?? 10)
  const total = Number(env('RATE_LIMIT_GLOBAL_PER_MIN') ?? 60)
  const recent = (key: string) => (hits.get(key) ?? []).filter((t) => now - t < 60_000)
  const mine = recent(ip)
  const all = recent('*')
  if (mine.length >= perIp || all.length >= total) {
    hits.set(ip, mine)
    hits.set('*', all)
    return false
  }
  if (hits.size > 10_000) hits.clear() // 避免大量 IP 撐爆記憶體
  hits.set(ip, [...mine, now])
  hits.set('*', [...all, now])
  return true
}

export const resetRateLimit = () => hits.clear()
