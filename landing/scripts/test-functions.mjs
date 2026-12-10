// Netlify Functions 本機測試：用專案已有的 rolldown 打包測試檔（含 TS 與 JSON），再用 Node 內建的 test runner 執行。
// 不連網、不呼叫 AI：npm run test:functions
import { rolldown } from 'rolldown'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const out = resolve(import.meta.dirname, '../node_modules/.tmp/functions.test.mjs')
const bundle = await rolldown({
  input: resolve(import.meta.dirname, '../netlify/tests/functions.test.ts'),
  platform: 'node',
  external: [/^node:/],
  logLevel: 'warn',
})
await bundle.write({ file: out, format: 'esm' })
await bundle.close()
await import(pathToFileURL(out).href)
