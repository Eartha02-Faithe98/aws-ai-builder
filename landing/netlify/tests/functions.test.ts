/**
 * Netlify Functions 本機測試（不連網、不呼叫付費 API）：npm run test:functions
 * Gemini 由假的 fetch 回放先前真實測試（2026-12）時 Gemini 的輸出內容。
 */
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import chat from '../functions/chat.mts'
import health from '../functions/health.mts'
import { resetRateLimit } from '../lib/guard'
import type { ChatRequest, ChatResponse, Message } from '../../src/lib/chatApi'
import { emptyExtracted } from '../../src/lib/chatCore'

const CODE = 'test-code-123'
const ip = { ip: '203.0.113.7' }

/* 先前真實三輪測試時 Gemini 回傳的 JSON（欄位與 backend/data/step_prompt.json 的 schema 相同） */
const GEMINI_OUTPUTS = [
  {
    language: 'unknown', pain_points: ['學業壓力', '焦慮情緒'], budget_cad: -1, budget_declined: false,
    tags: ['pain_academic_study', 'pain_anxiety'], risk_level: 'none',
    reply: '堆積如山的作業真的讓人喘不過氣，你辛苦了。想先問一下，你希望跟諮商師用中文還是英文談呢？',
  },
  {
    language: '中文', pain_points: ['學業壓力', '焦慮情緒'], budget_cad: -1, budget_declined: false,
    tags: ['pain_academic_study', 'pain_anxiety', 'lang_mandarin', 'lang_bilingual_codeswitch'], risk_level: 'none',
    reply: '沒問題，用國語或中英夾雜都可以。最後想請問一下，你每年可以用的諮商預算大約是多少呢？如果不知道也沒關係。',
  },
  {
    language: '中文', pain_points: ['學業壓力', '焦慮情緒'], budget_cad: -1, budget_declined: true,
    tags: ['pain_academic_study', 'pain_anxiety', 'lang_mandarin', 'lang_bilingual_codeswitch', 'cov_unsure'],
    risk_level: 'none', reply: '沒關係，我們先依你說的幫你找找看。',
  },
]
const MESSAGES = ['作業寫不完讓我很焦慮。', '我希望使用國語，有時候會中英夾雜。', '我不知道保險有多少。']

type Call = { url: string; headers: Headers; body: Record<string, unknown> }
let calls: Call[] = []
let queue: (() => Response)[] = []
const geminiOk = (out: object) => () =>
  new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }],
      usageMetadata: { promptTokenCount: 1300, candidatesTokenCount: 140, totalTokenCount: 1440 },
      modelVersion: 'gemini-3.5-flash-lite',
    }),
  )
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  calls.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) })
  const next = queue.shift()
  if (!next) throw new Error('unexpected network call')
  return next()
}) as typeof fetch

function setEnv(vars: Record<string, string | undefined>) {
  for (const k of ['GEMINI_API_KEY', 'MOCK_LLM', 'DEMO_ACCESS_CODE', 'RATE_LIMIT_PER_MIN', 'GEMINI_MODEL', 'COUNSELLOR_DATASET', 'BCACC_DATA_PATH'])
    delete process.env[k]
  for (const [k, v] of Object.entries(vars)) if (v !== undefined) process.env[k] = v
}

const post = (body: unknown, code: string | null = CODE, method = 'POST') =>
  chat(
    new Request('http://localhost/api/chat', {
      method,
      headers: { 'Content-Type': 'application/json', ...(code ? { 'X-Demo-Access-Code': code } : {}) },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    ip,
  )

const getHealth = async (code: string | null = CODE) =>
  (await health(new Request('http://localhost/health', { headers: code ? { 'X-Demo-Access-Code': code } : {} }))).json()

/** 依照前端 ChatPanel 的方式跑完三輪（history 帶上前幾輪）。 */
async function converse(messages: string[]) {
  let req: ChatRequest = { message: '', history: [], extracted: emptyExtracted(), turn: 0 }
  const out: ChatResponse[] = []
  for (const message of messages) {
    req = { ...req, message }
    const res = await post(req)
    assert.equal(res.status, 200)
    const r = (await res.json()) as ChatResponse
    out.push(r)
    const history: Message[] = [...req.history, { role: 'user', content: message }, { role: 'assistant', content: r.reply }]
    req = { message: '', history, extracted: r.extracted, turn: r.turn }
  }
  return out
}

beforeEach(() => {
  calls = []
  queue = []
  resetRateLimit()
})

test('/health：只回布林值，依設定顯示模式', async () => {
  setEnv({ GEMINI_API_KEY: 'k', DEMO_ACCESS_CODE: CODE })
  assert.deepEqual(await getHealth(), { status: 'ok', contract: '1.2', mock: false, llm_ready: true, access_ok: true, dataset: 'demo', dataset_ready: true })
  assert.equal((await getHealth('wrong')).access_ok, false)
  assert.equal((await getHealth(null)).access_ok, false)
  setEnv({ GEMINI_API_KEY: 'k' }) // 沒設定存取碼 → 真實模式不開放
  assert.equal((await getHealth()).llm_ready, false)
  setEnv({ MOCK_LLM: '1' })
  assert.deepEqual(await getHealth(null), { status: 'ok', contract: '1.2', mock: true, llm_ready: false, access_ok: true, dataset: 'demo', dataset_ready: true })
  assert.equal(calls.length, 0)
})

test('/api/chat：存取碼、方法與輸入驗證', async () => {
  setEnv({ GEMINI_API_KEY: 'k', DEMO_ACCESS_CODE: CODE })
  const ok = { message: '你好', history: [], extracted: emptyExtracted(), turn: 0 }
  assert.equal((await post(ok, null)).status, 401)
  assert.equal((await post(ok, 'wrong')).status, 401)
  assert.equal((await post(ok, CODE, 'GET')).status, 405)
  assert.equal((await post({ ...ok, message: 'a'.repeat(501) })).status, 422)
  assert.equal((await post({ ...ok, message: '' })).status, 422)
  assert.equal((await post({ ...ok, turn: -1 })).status, 422)
  assert.equal((await post({ ...ok, history: Array(21).fill({ role: 'user', content: 'x' }) })).status, 422)
  assert.equal((await post({ ...ok, extracted: { ...emptyExtracted(), language: '火星語' } })).status, 422)
  setEnv({ GEMINI_API_KEY: 'k' }) // 真實模式沒設定存取碼 → 拒絕，不呼叫 AI
  assert.equal((await post(ok)).status, 503)
  assert.equal(calls.length, 0)
})

test('Rate limit：同一個 IP 每分鐘第 11 次回 429', async () => {
  setEnv({ MOCK_LLM: '1' })
  const ok = { message: '你好', history: [], extracted: emptyExtracted(), turn: 0 }
  for (let i = 0; i < 10; i++) assert.equal((await post(ok)).status, 200)
  const res = await post(ok)
  assert.equal(res.status, 429)
  assert.equal(res.headers.get('Retry-After'), '60')
})

test('Mock Mode：多重標籤、意圖、cov_unsure 仍完成媒合（不呼叫 AI）', async () => {
  setEnv({ MOCK_LLM: '1' })
  const [r1, r2, r3] = await converse(MESSAGES)
  assert.deepEqual([r1.status, r2.status, r3.status], ['collecting', 'collecting', 'matched'])
  assert.deepEqual([r1.intent, r2.intent, r3.intent], ['share_concern', 'language_preference', 'coverage_info'])
  assert.ok(r1.tags_rules?.includes('pain_anxiety') && r1.tags_rules.includes('pain_academic_study'))
  assert.ok(r2.extracted.tags.includes('lang_bilingual_codeswitch'))
  assert.ok(r3.extracted.tags.includes('cov_unsure'))
  assert.equal(r3.match_status, 'match_found')
  assert.ok(r3.matches && r3.matches.length >= 2 && r3.matches.length <= 3)
  assert.ok(r3.matches.every((m) => m.is_demo && m.match_reasons.length > 0))
  assert.ok(r1.nlu_source === 'mock' && !r1.tags_ai)
  assert.equal(calls.length, 0)
})

test('AI 模式：回放真實 Gemini 輸出，三輪結果與先前驗收一致', async () => {
  setEnv({ GEMINI_API_KEY: 'fake-key-for-test', DEMO_ACCESS_CODE: CODE })
  queue = GEMINI_OUTPUTS.map(geminiOk)
  const [r1, r2, r3] = await converse(MESSAGES)

  assert.equal(calls.length, 3)
  const first = calls[0]
  assert.match(first.url, /\/v1\/models\/gemini-3\.5-flash-lite:generateContent$/)
  assert.equal(first.headers.get('x-goog-api-key'), 'fake-key-for-test')
  assert.ok(!JSON.stringify(first.body).includes('fake-key-for-test'), 'API Key 不可出現在請求內容')
  const gen = first.body.generationConfig as Record<string, unknown>
  assert.equal(gen.responseMimeType, 'application/json')
  assert.ok(gen.responseJsonSchema)
  assert.match(JSON.stringify(first.body.systemInstruction), /第 1 \/ 4 輪/)
  // 第三輪帶上前兩輪對話（多輪上下文）
  assert.equal((calls[2].body.contents as unknown[]).length, 5)

  assert.equal(r1.reply, GEMINI_OUTPUTS[0].reply)
  assert.deepEqual(r1.tags_ai, ['pain_academic_study', 'pain_anxiety'])
  assert.deepEqual(r1.tags_rules, [])
  assert.deepEqual([r1.intent, r2.intent, r3.intent], ['share_concern', 'language_preference', 'coverage_info'])
  assert.equal(r2.extracted.language, '中文')
  assert.ok(r2.tags_ai?.includes('lang_bilingual_codeswitch'))
  assert.equal(r3.status, 'matched')
  assert.equal(r3.reply, '謝謝你願意分享這些，我幫你找了幾位可能適合的諮商師，可以看看他們的介紹 👇')
  assert.ok(r3.tags_ai?.includes('cov_unsure'))
  assert.equal(r3.match_status, 'match_found')
  assert.deepEqual(
    r3.matches?.map((m) => m.name),
    ['林語安（示範）', '黃以晴（示範）', '周子寧（示範）'],
  )
  assert.deepEqual(r3.matches?.[0].match_reasons, ['可以用國語和你談', '可以中英夾雜著聊', '專長包含學業壓力、焦慮情緒'])
  assert.ok([r1, r2, r3].every((r) => r.nlu_source === 'llm'))
})

test('AI 模式：危機關鍵字不呼叫 AI，直接回求助資源', async () => {
  setEnv({ GEMINI_API_KEY: 'k', DEMO_ACCESS_CODE: CODE })
  const r = (await (await post({ message: '我不想活了', history: [], extracted: emptyExtracted(), turn: 0 })).json()) as ChatResponse
  assert.equal(r.status, 'crisis_alert')
  assert.ok(r.crisis?.resources.some((x) => x.contact === '911'))
  assert.equal(calls.length, 0)
})

test('AI 模式：AI 判斷高風險也走危機引導', async () => {
  setEnv({ GEMINI_API_KEY: 'k', DEMO_ACCESS_CODE: CODE })
  queue = [geminiOk({ ...GEMINI_OUTPUTS[0], risk_level: 'high' })]
  const r = (await (await post({ message: '最近覺得很累', history: [], extracted: emptyExtracted(), turn: 0 })).json()) as ChatResponse
  assert.equal(r.status, 'crisis_alert')
  assert.equal(r.intent, 'crisis_support')
})

test('API Error：額度用完（402）不重試，回 status=error；503 重試一次', async () => {
  setEnv({ GEMINI_API_KEY: 'k', DEMO_ACCESS_CODE: CODE })
  const req = { message: '作業寫不完讓我很焦慮。', history: [], extracted: emptyExtracted(), turn: 0 }
  queue = [() => new Response('{}', { status: 402 })]
  const res = await post(req)
  assert.equal(res.status, 200)
  const r = (await res.json()) as ChatResponse
  assert.equal(r.status, 'error')
  assert.match(r.reply, /988/)
  assert.equal(calls.length, 1)

  calls = []
  queue = [() => new Response('{}', { status: 503 }), geminiOk(GEMINI_OUTPUTS[0])]
  const ok = (await (await post(req)).json()) as ChatResponse
  assert.equal(ok.status, 'collecting')
  assert.equal(calls.length, 2)

  calls = []
  queue = [geminiOk({ ...GEMINI_OUTPUTS[0], language: '火星語' })] // 輸出不合格
  assert.equal(((await (await post(req)).json()) as ChatResponse).status, 'error')
})

/* ───────────── BCACC 名錄模式（測試用虛構人物，格式同 BCACC 名錄；真實資料不進 Git） ───────────── */

const fixtureProfile = (id: string, name: string, areas: string[], langs: string[]) => ({
  id, display_name: name, practice_name: null, directory_designation: 'RCC', rcc_number_listed: null,
  rcc_register_verification: 'not_checked', office_cities: ['Richmond'], listed_languages: langs,
  session_styles: ['Online video counselling', 'In Person counselling'], areas_of_practice: areas, modalities: [],
  category_evidence: {}, availability_labels: [], professional_websites: [],
  source_url: `https://bcacc.ca/counsellors/${id}/`, retrieved_on: '2026-12-10', source_location_labels: ['Richmond'],
  publication_status: 'research_only', accepting_new_clients: null,
})
const fixtureDir = mkdtempSync(join(tmpdir(), 'bcacc-fixture-'))
const FIXTURE = join(fixtureDir, 'bcacc.json')
writeFileSync(FIXTURE, JSON.stringify({ schema_version: '1.0', profiles: [
  fixtureProfile('test-alpha', 'Test Alpha', ['Anxiety', 'Stress', 'Career & Education'], ['Mandarin', 'English']),
  fixtureProfile('test-beta', 'Test Beta', ['Stress', 'Relationships'], ['Mandarin']),
  fixtureProfile('test-gamma', 'Test Gamma', ['Panic', 'Workplace Concerns'], ['Cantonese', 'English']),
] }))
const researchEnv = (extra: Record<string, string> = {}) =>
  setEnv({ MOCK_LLM: '1', DEMO_ACCESS_CODE: CODE, COUNSELLOR_DATASET: 'bcacc_research', BCACC_DATA_PATH: FIXTURE, ...extra })
const finalTurn = (code: string | null) =>
  post({ message: '我不知道保險有多少。', history: [], turn: 2,
    extracted: { language: '中文', pain_points: ['學業壓力', '焦慮情緒'], budget_cad: null, tags: ['pain_academic_study', 'pain_anxiety', 'lang_mandarin'] } }, code as string)
const leaks = (text: string) => /Test (Alpha|Beta|Gamma)|bcacc\.ca/.test(text)

test('BCACC：Demo 存取碼 → 用名錄媒合，附來源連結、原文依據、未確認與研究標記', async () => {
  researchEnv()
  assert.equal((await getHealth(CODE)).dataset, 'bcacc_research')
  const r = (await (await finalTurn(CODE)).json()) as ChatResponse
  assert.equal(r.status, 'matched')
  assert.equal(r.match_status, 'match_found')
  // 國語篩選：Test Gamma（只有粵語、英文）不會出現；只有 Anxiety 才算焦慮專長，Stress 不算
  assert.deepEqual(r.matches?.map((m) => m.name), ['Test Alpha'])
  const m = r.matches![0]
  assert.equal(m.research_only, true)
  assert.equal(m.is_demo, false)
  assert.equal(m.source_url, 'https://bcacc.ca/counsellors/test-alpha/')
  assert.equal(m.rate_per_session, null)
  assert.equal(m.code_switch, false)
  assert.match(m.credential, /尚未個別查核/)
  assert.ok(m.match_reasons.some((x) => x.includes('焦慮情緒（名錄原文：Anxiety）')))
  assert.ok(!m.match_reasons.some((x) => x.includes('學業壓力（名錄原文')), 'Career & Education 不算學業壓力')
  assert.deepEqual(m.specialties, ['焦慮情緒'])
})

test('BCACC：沒有或錯誤的存取碼回 401，不含任何名錄資料', async () => {
  researchEnv()
  for (const code of [null, 'wrong', CODE + 'x']) {
    const res = await finalTurn(code)
    assert.equal(res.status, 401)
    assert.ok(!leaks(await res.text()))
  }
  const h = await getHealth(null)
  assert.equal(h.access_ok, false)
  assert.ok(!leaks(JSON.stringify(h)))
})

test('BCACC：名錄模式沒設定 DEMO_ACCESS_CODE 時一律 503（示範模式也不開放）', async () => {
  researchEnv({ DEMO_ACCESS_CODE: '' })
  for (const code of [null, 'anything']) {
    const res = await finalTurn(code)
    assert.equal(res.status, 503)
    assert.ok(!leaks(await res.text()))
  }
})

test('BCACC：名錄檔案讀不到或沒設定路徑時回 503，不會改用虛構資料；/health 顯示未就緒', async () => {
  researchEnv()
  assert.equal((await getHealth(null)).dataset_ready, true)
  for (const path of [join(fixtureDir, 'missing.json'), '']) {
    researchEnv({ BCACC_DATA_PATH: path })
    const h = await getHealth(null)
    assert.equal(h.dataset_ready, false)
    assert.ok(!leaks(JSON.stringify(h)))
    const res = await finalTurn(CODE)
    assert.equal(res.status, 503)
    assert.ok(!/示範/.test(await res.text()))
  }
})

test('BCACC：資料集為 demo（本機開發與測試）時只用 6 位虛構諮商師', async () => {
  researchEnv({ COUNSELLOR_DATASET: 'demo' })
  assert.equal((await getHealth(CODE)).dataset, 'demo')
  const res = await finalTurn(CODE)
  const text = await res.text()
  assert.ok(!leaks(text))
  const r = JSON.parse(text) as ChatResponse
  assert.ok(r.matches?.length && r.matches.every((m) => m.is_demo && !m.research_only))
})

test('BCACC：AI 模式（回放 Gemini 輸出）也用名錄媒合', async () => {
  researchEnv({ MOCK_LLM: '0', GEMINI_API_KEY: 'fake-key-for-test' })
  queue = [geminiOk(GEMINI_OUTPUTS[2])]
  const r = (await (await finalTurn(CODE)).json()) as ChatResponse
  assert.equal(r.nlu_source, 'llm')
  assert.equal(r.status, 'matched')
  assert.ok(r.matches?.length && r.matches.every((m) => m.research_only && m.source_url))
  assert.equal(calls.length, 1)
})

test('BCACC：BCACC_DATA_PATH 可用相對路徑（雲端 private/…），依 Lambda 根目錄解析', async () => {
  const prev = process.env.LAMBDA_TASK_ROOT
  process.env.LAMBDA_TASK_ROOT = fixtureDir
  try {
    researchEnv({ BCACC_DATA_PATH: 'bcacc.json' })
    const r = (await (await finalTurn(CODE)).json()) as ChatResponse
    assert.ok(r.matches?.length && r.matches.every((m) => m.research_only))
  } finally {
    if (prev === undefined) delete process.env.LAMBDA_TASK_ROOT
    else process.env.LAMBDA_TASK_ROOT = prev
  }
})
