// BCACC 內部離線媒合測試（不連網、不呼叫 AI）：npm run research:bcacc
// 原始資料放在 repo 外（預設 repo 上一層的 bcacc-counsellors.json；可用 BCACC_DATA 指定），執行時才讀取，
// 不會被打包進前端或 Netlify Functions。報告寫到資料旁的 research-output/。
import { rolldown } from 'rolldown'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
process.env.BCACC_DATA ??= resolve(root, '../../bcacc-counsellors.json')
if (!existsSync(process.env.BCACC_DATA)) {
  console.error(`找不到 BCACC 資料：${process.env.BCACC_DATA}（可用 BCACC_DATA 指定路徑）`)
  process.exit(1)
}
const out = resolve(root, 'node_modules/.tmp/research-bcacc.mjs')
const bundle = await rolldown({
  input: resolve(root, 'research/bcacc/run.ts'),
  platform: 'node',
  external: [/^node:/],
  logLevel: 'warn',
})
await bundle.write({ file: out, format: 'esm' })
await bundle.close()
await import(pathToFileURL(out).href)
