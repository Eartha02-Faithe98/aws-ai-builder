// 部署 BCACC 名錄媒合前：把 repo 外的名錄 JSON 複製到 landing/netlify/private/（已被 .gitignore 排除），
// 讓 netlify.toml 的 included_files 只打包進 chat Function。用法：npm run bcacc:stage
// 來源預設為 repo 上一層的 bcacc-counsellors.json，可用 BCACC_SOURCE 指定。部署完可執行 npm run bcacc:unstage 刪除。
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dir = resolve(root, 'netlify/private')
const target = resolve(dir, 'bcacc-counsellors.json')

if (process.argv[2] === '--remove') {
  rmSync(dir, { recursive: true, force: true })
  console.log(`removed ${dir}`)
  process.exit(0)
}

const source = process.env.BCACC_SOURCE ?? resolve(root, '../../bcacc-counsellors.json')
if (!existsSync(source)) {
  console.error(`找不到 BCACC 資料：${source}（可用 BCACC_SOURCE 指定）`)
  process.exit(1)
}
const data = JSON.parse(readFileSync(source, 'utf8'))
if (!Array.isArray(data.profiles) || !data.profiles.every((p) => p.publication_status === 'research_only')) {
  console.error('資料格式不符，或有 profile 不是 research_only，停止。')
  process.exit(1)
}
mkdirSync(dir, { recursive: true })
copyFileSync(source, target)
// 再確認一次：這個檔案必須被 Git 忽略
try {
  execFileSync('git', ['check-ignore', '-q', target], { cwd: root })
} catch {
  rmSync(dir, { recursive: true, force: true })
  console.error('⚠ netlify/private/ 沒有被 .gitignore 排除，已刪除複本並停止。')
  process.exit(1)
}
console.log(`staged ${data.profiles.length} profiles -> ${target}（Git 已忽略）`)
