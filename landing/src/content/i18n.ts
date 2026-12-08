import { zhHant, type Copy, type CopyKey } from './zh-Hant'

/** 新增語系時在此註冊，例如 'zh-Hans': zhHans、'en': en。 */
const locales = {
  'zh-Hant': zhHant,
} satisfies Record<string, Copy>

export type Locale = keyof typeof locales
export const defaultLocale: Locale = 'zh-Hant'

let current: Locale = defaultLocale

export function setLocale(locale: Locale) {
  current = locale
}

export function t(key: CopyKey): string {
  return locales[current][key]
}

/** 將原文中的「／」斷行標記拆成多行。 */
export function lines(key: CopyKey): string[] {
  return t(key).split('／')
}

export type { CopyKey }
