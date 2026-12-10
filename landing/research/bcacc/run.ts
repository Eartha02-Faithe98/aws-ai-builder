/**
 * BCACC 內部離線媒合測試：npm run research:bcacc
 *
 * - 從 repo 外讀取原始資料（預設：repo 上一層的 bcacc-counsellors.json，可用 BCACC_DATA 指定）。
 * - 用同一套 tags + matching 引擎，對同一組情境分別跑「示範資料」與「BCACC 名錄」。
 * - 報告寫到資料旁邊的 research-output/（repo 外），不連網、不呼叫 AI。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { applyTags, match, tagLabel, tagText } from '../../src/lib/matching'
import { emptyExtracted } from '../../src/lib/chatCore'
import {
  adaptProfile,
  APPROXIMATE_TAGS,
  EXCLUDED_BROAD_TERMS,
  TAG_EVIDENCE,
  type AdaptedProfile,
  type BcaccProfile,
} from './adapter'

const dataPath = process.env.BCACC_DATA
if (!dataPath) throw new Error('BCACC_DATA is not set (the runner script sets it)')
const raw = JSON.parse(readFileSync(dataPath, 'utf8')) as { schema_version: string; profiles: BcaccProfile[] }
const adapted = raw.profiles.map(adaptProfile)
const byId = new Map(adapted.map((a) => [a.counsellor.id, a]))
const pool = adapted.map((a) => a.counsellor)

/* ───────────── 資料檢查：研究狀態必須原封保留、不推定任何欄位 ───────────── */
const checks: [string, boolean][] = [
  ['18 筆資料', adapted.length === 18],
  ['全部 publication_status = research_only', adapted.every((a) => a.research.publication_status === 'research_only')],
  ['全部 RCC Register = not_checked（未查核）', adapted.every((a) => a.research.rcc_register_verification === 'not_checked')],
  ['費率全部為 null（不推定）', pool.every((c) => c.rate_per_session === null)],
  ['中英夾雜全部為 false（名錄未列，不推定）', pool.every((c) => c.code_switch === false)],
  ['接案狀態與原始資料相同（不推定）', adapted.every((a, i) => a.counsellor.accepting_new_clients === raw.profiles[i].accepting_new_clients)],
  ['卡片標示非示範資料、含查核狀態', pool.every((c) => c.is_demo === false && /not_checked/.test(c.credential ?? ''))],
]

/* ───────────── 情境（只用文字 → 關鍵字標籤，和示範模式同一套規則） ───────────── */
const SCENARIOS: [string, string][] = [
  ['驗收情境：學業＋焦慮，國語、中英夾雜，保險不確定', '作業寫不完讓我很焦慮。我希望使用國語，有時候會中英夾雜。我不知道保險有多少。'],
  ['焦慮／恐慌，粵語', '最近常常恐慌、很焦慮。想用廣東話聊。'],
  ['跨代衝突，國語', '我跟爸媽常常吵架，代溝很深。想用國語。'],
  ['伴侶關係，英文', '我和另一半最近一直吵架。想用英文談。'],
  ['職場壓力，國語', '工作壓力很大，老闆一直要我加班。用國語。'],
  ['文化認同，語言都可以', '我常覺得自己卡在兩個文化中間，身分認同很混亂。語言都可以。'],
  ['移民適應，國語', '剛搬來加拿大，很難適應新環境。國語就好。'],
  ['學業壓力，英文', 'I am stressed about exams and school. English please.'],
]

const lines: string[] = []
const out = (s = '') => {
  lines.push(s)
  console.log(s)
}

out('# BCACC 內部離線媒合測試（research_only，勿公開）')
out()
out(`資料：${raw.profiles.length} 筆，schema ${raw.schema_version}，擷取日 ${adapted[0]?.research.retrieved_on}`)
out('不連網、不呼叫 AI；媒合用和公開 Demo 同一套規則（語言硬性篩選＋困擾標籤重疊）。')
out()
out('## 資料檢查')
for (const [name, ok] of checks) out(`- ${ok ? '✅' : '❌'} ${name}`)
out()
out('## 標籤對應（依原文專長逐字比對）')
out('| 標籤 | 採用的原文專長 | 有依據的人數 |')
out('|---|---|---|')
for (const [tag, terms] of Object.entries(TAG_EVIDENCE)) {
  const n = pool.filter((c) => c.topics.includes(tag)).length
  const note = APPROXIMATE_TAGS.has(tag) ? '（近似對應，需人工覆核）' : ''
  out(`| ${tagLabel(tag)} \`${tag}\` | ${terms.length ? terms.join('、') : '— 原文沒有直接對應'}${note} | ${n} |`)
}
out()
out(`不採用的廣泛詞：${EXCLUDED_BROAD_TERMS.join('、')}`)
const langs = (l: string) => pool.filter((c) => c.languages.includes(l)).length
out(`語言（原文列示）：國語 ${langs('國語')}、粵語 ${langs('粵語')}、英文 ${langs('英文')}；中英夾雜：全部「未確認」`)
out()
out('## 情境結果')
out('每個情境分別用 6 位虛構示範資料與 18 位 BCACC 名錄跑同一個 match()。')

const summary: string[] = []
for (const [title, text] of SCENARIOS) {
  const e = applyTags(emptyExtracted(), tagText(text))
  const demo = match(e, 3)
  const real = match(e, 3, pool)
  const directAll = match(e, 99, pool)
  out()
  out(`### ${title}`)
  out(`- 輸入：${text}`)
  out(`- 標籤：${e.tags.map((t) => `${tagLabel(t)}(${t})`).join('、') || '—'}；語言：${e.language ?? '—'}`)
  out(`- 示範資料：${demo.status}，${demo.matches.map((m) => m.name).join('、') || '無'}`)
  out(`- BCACC：${real.status}；符合語言的 ${directAll.matches.length} 位中，前 3 位：`)
  for (const m of real.matches) {
    const a = byId.get(m.id) as AdaptedProfile
    const ev = e.tags
      .filter((t) => a.evidence[t])
      .map((t) => `${tagLabel(t)} ← ${a.evidence[t].join('、')}`)
      .join('；')
    out(`  - ${m.name}（score ${m.score}；${m.languages.join('・')}；${m.location}）`)
    out(`    - 理由：${m.match_reasons.join('／')}`)
    out(`    - 原文依據：${ev || '無直接對應的專長'}；接案：未確認；費率／保險：未確認；中英夾雜：未確認`)
  }
  const gaps = e.tags.filter((t) => t.startsWith('pain_') && !pool.some((c) => c.topics.includes(t)))
  if (gaps.length) out(`- ⚠ 名錄中沒有原文依據的困擾：${gaps.map(tagLabel).join('、')}`)
  summary.push(`| ${title} | ${demo.status} (${demo.matches.length}) | ${real.status} (${real.matches.length}) | ${gaps.map(tagLabel).join('、') || '—'} |`)
}

out()
out('## 總表')
out('| 情境 | 示範資料 | BCACC | 名錄無依據的困擾 |')
out('|---|---|---|---|')
for (const s of summary) out(s)

const reportDir = join(dirname(dataPath), 'research-output')
mkdirSync(reportDir, { recursive: true })
const reportPath = join(reportDir, 'bcacc-match-report.md')
writeFileSync(reportPath, lines.join('\n') + '\n', 'utf8')
console.log(`\nreport written: ${reportPath}`)
if (checks.some(([, ok]) => !ok)) process.exitCode = 1
