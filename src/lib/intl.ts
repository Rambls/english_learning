import type { Dir } from '../types'

/** Name of a language in the given interface language, e.g. ("uk", "en") -> "Ukrainian". */
export function languageName(code: string, locale: string): string {
  let name = code.toUpperCase()
  try {
    name = new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? name
  } catch {
    /* Intl.DisplayNames is not available: use the code */
  }
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}

/** "EN → UK" / "UK → EN" for a direction setting. */
export const directionLabel = (dir: Dir, lang: string): string =>
  dir === 'en' ? `EN → ${lang.toUpperCase()}` : `${lang.toUpperCase()} → EN`
