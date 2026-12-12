/** Interface languages. To add one: create <code>.json here, register it below and in i18n.ts. */
export const LOCALES = { en: 'English', uk: 'Українська' } as const
export type LocaleCode = keyof typeof LOCALES
export const DEFAULT_LOCALE: LocaleCode = 'en'

export const isLocale = (v: unknown): v is LocaleCode => typeof v === 'string' && v in LOCALES

/** Picks the best interface language for browser languages like ["uk-UA", "en"]. */
export function detectLocale(languages: readonly string[] = []): LocaleCode {
  for (const l of languages) {
    const code = String(l).toLowerCase().split('-')[0]
    if (isLocale(code)) return code
  }
  return DEFAULT_LOCALE
}
