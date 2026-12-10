/**
 * 標籤與媒合（前端示範模式用）：和後端 backend/chatbot/tags.py、backend/matching.py 同一套規則，
 * 讀同一份資料（backend/data/*.json）。沒有連線後端（例如只部署 Netlify）時，示範對話也會真的跑配對。
 * 改規則時兩邊一起改。
 */
import tagsData from '../../../backend/data/tags.json'
import counsellorData from '../../../backend/data/demo_counsellors.json'
import type { Extracted, Match, MatchStatus } from './chatApi'

interface TagDef {
  label: string
  field: 'pain_points' | 'language' | 'budget_cad'
  value?: string
  patterns: string[]
}

export const TAGS: Record<string, TagDef> = tagsData.tags as Record<string, TagDef>
const PATTERNS = Object.entries(TAGS).map(([code, t]) => [code, new RegExp(t.patterns.join('|'), 'i')] as const)
export const PAIN_TO_TAG: Record<string, string> = Object.fromEntries(
  Object.entries(TAGS).flatMap(([code, t]) => (t.field === 'pain_points' && t.value ? [[t.value, code]] : [])),
)

const group = (code: string) => code.split('_')[0]
export const known = (tags: string[]) => [...new Set(tags)].filter((t) => t in TAGS)

export const tagLabel = (code: string) => TAGS[code]?.label ?? code

export function tagText(text: string): string[] {
  return PATTERNS.filter(([, re]) => re.test(text)).map(([code]) => code)
}

/** 困擾標籤累加；語言、保險標籤以最新一句為準。 */
export function mergeTags(old: string[], next: string[]): string[] {
  const add = known(next)
  const replaced = new Set(add.map(group).filter((g) => g !== 'pain'))
  return known([...old.filter((t) => !replaced.has(group(t))), ...add])
}

function languageFromTags(tags: string[]): string | null {
  const langs = new Set(tags.filter((t) => group(t) === 'lang'))
  if (!langs.size) return null
  if (langs.has('lang_any')) return '都可以'
  if (langs.has('lang_mandarin') || langs.has('lang_cantonese')) return '中文'
  if (langs.size === 1 && langs.has('lang_english')) return '英文'
  return '都可以'
}

export function applyTags(e: Extracted, turnTags: string[]): Extracted {
  let tags = mergeTags(e.tags, turnTags)
  tags = mergeTags(tags, e.pain_points.flatMap((p) => (PAIN_TO_TAG[p] ? [PAIN_TO_TAG[p]] : [])))
  let pains = [...e.pain_points]
  for (const t of tags) {
    const v = TAGS[t].value
    if (group(t) === 'pain' && v && !pains.includes(v)) pains.push(v)
  }
  const real = pains.filter((p) => p !== '其他')
  if (real.length) pains = real
  const language =
    turnTags.some((t) => group(t) === 'lang') || e.language === null
      ? (languageFromTags(tags) ?? e.language)
      : e.language
  if (e.budget_cad !== null) tags = tags.filter((t) => t !== 'cov_unsure')
  return { language, pain_points: pains.slice(0, 3), budget_cad: e.budget_cad, tags }
}

export const coverageUnsure = (e: Extracted) => e.budget_cad === null && e.tags.includes('cov_unsure')

/* ───────────── 媒合（規則說明見 backend/matching.py） ───────────── */

/** 媒合用的諮商師格式。示範資料直接是這個格式；其他資料集（例如內部研究用的名錄）先經 adapter 轉換。 */
export interface Counsellor {
  id: string
  name: string
  /** 國語／粵語／英文 */
  languages: string[]
  /** 可中英夾雜；資料沒寫就是 false（不推定） */
  code_switch: boolean
  /** 有依據的困擾標籤（pain_*） */
  topics: string[]
  formats: string[]
  city: string
  rate_per_session: number | null
  accepting_new_clients: boolean | null
  bio: string
  /** 卡片上的資格說明；沒給時用示範資料的說明 */
  credential?: string
  /** 沒給時視為示範資料 */
  is_demo?: boolean
}

/** 6 位虛構示範諮商師（公開 Demo 只用這份）。 */
export const DEMO_COUNSELLORS = counsellorData.counsellors as Counsellor[]
const LANG_REQUIRED: Record<string, string> = { lang_mandarin: '國語', lang_cantonese: '粵語', lang_english: '英文' }

export function match(
  e: Extracted,
  limit = 3,
  counsellors: Counsellor[] = DEMO_COUNSELLORS,
): { status: MatchStatus; matches: Match[] } {
  let required = e.tags.flatMap((t) => (LANG_REQUIRED[t] ? [LANG_REQUIRED[t]] : []))
  let anyChinese = false
  if (!required.length && !e.tags.includes('lang_any')) {
    if (e.language === '英文') required = ['英文']
    else anyChinese = e.language === '中文'
  }
  const pains = e.tags.filter((t) => t.startsWith('pain_'))
  const wantsMix = e.tags.includes('lang_bilingual_codeswitch')

  const scored = counsellors.filter(
    (c) =>
      c.accepting_new_clients !== false &&
      required.every((l) => c.languages.includes(l)) &&
      (!anyChinese || c.languages.some((l) => l === '國語' || l === '粵語')),
  ).map((c) => {
    const overlap = pains.filter((p) => c.topics.includes(p))
    return { c, overlap, score: 2 * overlap.length + (wantsMix && c.code_switch ? 1 : 0) }
  })
  const direct = scored.filter((s) => s.overlap.length)
  const status: MatchStatus = direct.length ? 'match_found' : scored.length ? 'alternatives_available' : 'no_match'
  const picked = (direct.length ? direct : scored)
    .sort((a, b) => b.score - a.score || a.c.id.localeCompare(b.c.id))
    .slice(0, limit)

  const matches = picked.map(({ c, overlap, score }): Match => {
    const reasons: string[] = []
    if (required.length) reasons.push(`可以用${required.join('、')}和你談`)
    else if (anyChinese) reasons.push(`可以用中文（${c.languages.filter((l) => l !== '英文').join('、')}）和你談`)
    if (wantsMix && c.code_switch) reasons.push('可以中英夾雜著聊')
    reasons.push(
      overlap.length
        ? `專長包含${overlap.map(tagLabel).join('、')}`
        : '困擾主題沒有直接符合，可以在初談時確認是否適合',
    )
    return {
      id: c.id,
      name: c.name,
      credential: c.credential ?? '示範資料（虛構人物，資格未經驗證）',
      languages: c.languages,
      specialties: c.topics.map((t) => TAGS[t].value ?? tagLabel(t)),
      rate_per_session: c.rate_per_session,
      currency: 'CAD',
      free_intake: null,
      location: `${c.city}（${c.formats.join('／')}）`,
      bio: c.bio,
      is_demo: c.is_demo ?? true,
      code_switch: c.code_switch,
      score,
      match_reasons: reasons,
      why_she_gets_you: `${reasons.join('；')}。`,
    }
  })
  return { status, matches }
}
