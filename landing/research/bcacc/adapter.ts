/**
 * BCACC 名錄（內部研究資料）→ 媒合引擎的 Counsellor 格式。
 *
 * ⚠ 只供內部離線媒合測試（npm run research:bcacc）。不可被 src/ 或 netlify/ 匯入：
 *   原始資料 research_only、資格未查核，不進 GitHub、公開前端、Netlify Functions 或部署包。
 *   原始 JSON 放在 repo 外，執行時才讀取（見 run.ts）。
 *
 * 標籤對應原則：
 * - 只用原文專長欄位（areas_of_practice）中「直接對應」的詞，逐字比對，不用 category_evidence 的大分類。
 * - 廣泛的詞不算特定困擾的專長，例如 Stress、Relationships、Life Transitions、Family Counselling、
 *   Career & Education、Individual Counselling (General)。
 * - 不推定費率、保險給付、中英夾雜能力、接案狀態；沒有資料就是 null／false（並在報告中標示「未確認」）。
 */
import type { Counsellor } from '../../src/lib/matching'

/** 原始資料格式（bcacc-counsellors.json，schema 1.0）中用到的欄位。 */
export interface BcaccProfile {
  id: string
  display_name: string
  practice_name: string | null
  directory_designation: string
  rcc_number_listed: string | null
  rcc_register_verification: string
  office_cities: string[]
  listed_languages: string[]
  session_styles: string[]
  areas_of_practice: string[]
  availability_labels: string[]
  source_url: string
  retrieved_on: string
  publication_status: string
  accepting_new_clients: boolean | null
}

/** 困擾標籤 ← 原文專長（完全相同才算）。沒有直接對應原文的標籤留空。 */
export const TAG_EVIDENCE: Record<string, string[]> = {
  pain_anxiety: ['Anxiety', 'Panic'],
  pain_relationship: [
    'Relationships - Couples',
    'Relationships - Marriage',
    'Relationships - Premarital',
    'Relationships - Infidelity',
  ],
  // 「跨代衝突」最接近的原文：家庭衝突、原生家庭（報告中標為近似對應，需人工覆核）
  pain_intergenerational: ['Family Conflict', 'Family of Origin'],
  pain_identity: ['Multicultural Concerns'],
  pain_work: ['Workplace Concerns'],
  // 原文沒有直接對應的專長：Career & Education 偏生涯，不等於學業壓力；Life Transitions 不等於移民適應
  pain_academic_study: [],
  pain_immigration: [],
  pain_translation: [],
}

/** 近似對應（原文詞義比標籤廣或窄），報告中提醒人工覆核。 */
export const APPROXIMATE_TAGS = new Set(['pain_intergenerational', 'pain_identity'])

/** 列出但刻意不採用的廣泛詞（報告用）。 */
export const EXCLUDED_BROAD_TERMS = [
  'Stress',
  'Relationships',
  'Life Transitions',
  'Family Counselling',
  'Career & Education',
  'Individual Counselling (General)',
  'Adult Counselling',
  'Personal Growth',
  'Communication Issues',
]

const LANGUAGE: Record<string, string> = { Mandarin: '國語', Cantonese: '粵語', English: '英文' }
const STYLE: Record<string, string> = {
  'Online video counselling': '視訊',
  'In Person counselling': '面談',
  'Telephone counselling': '電話',
}

export interface AdaptedProfile {
  counsellor: Counsellor
  /** 每個標籤是被哪些原文專長觸發的 */
  evidence: Record<string, string[]>
  /** 原始研究狀態，原封不動保留 */
  research: Pick<
    BcaccProfile,
    'publication_status' | 'rcc_register_verification' | 'directory_designation' | 'source_url' | 'retrieved_on'
  >
  unmappedLanguages: string[]
}

export function adaptProfile(p: BcaccProfile): AdaptedProfile {
  const areas = new Set(p.areas_of_practice)
  const evidence: Record<string, string[]> = {}
  for (const [tag, terms] of Object.entries(TAG_EVIDENCE)) {
    const hit = terms.filter((t) => areas.has(t))
    if (hit.length) evidence[tag] = hit
  }
  const languages = p.listed_languages.flatMap((l) => (LANGUAGE[l] ? [LANGUAGE[l]] : []))
  return {
    counsellor: {
      id: `bcacc:${p.id}`,
      name: p.display_name,
      languages,
      code_switch: false, // 名錄沒有寫中英夾雜，不推定
      topics: Object.keys(evidence),
      formats: p.session_styles.map((s) => STYLE[s] ?? s),
      city: p.office_cities.join('、') || '未列城市',
      rate_per_session: null, // 不推定費率
      accepting_new_clients: p.accepting_new_clients, // 原值（目前全為 null＝未確認）
      bio: p.practice_name ?? '',
      credential:
        p.rcc_register_verification === 'not_checked'
          ? `${p.directory_designation}（BCACC 名錄列示；RCC Register 尚未個別查核）`
          : `${p.directory_designation}（BCACC 名錄列示；RCC Register：${p.rcc_register_verification}）`,
      is_demo: false,
    },
    evidence,
    research: {
      publication_status: p.publication_status,
      rcc_register_verification: p.rcc_register_verification,
      directory_designation: p.directory_designation,
      source_url: p.source_url,
      retrieved_on: p.retrieved_on,
    },
    unmappedLanguages: p.listed_languages.filter((l) => !LANGUAGE[l]),
  }
}
