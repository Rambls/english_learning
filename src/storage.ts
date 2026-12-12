import { WORDS } from './domain/words'
import { migrate, sanitize } from './domain/progress'
import { detectLocale } from './locales'
import type { ProgressState } from './types'

export const STORAGE_KEY = 'vocab-v2'
const LEGACY_KEY = 'vocab-learned-v1'
/** Language picked on the sign-in screen, before there is any saved progress. */
export const LOGIN_LOCALE_KEY = 'vocab-login-locale'

const browserLanguages = (): readonly string[] => {
  const own =
    typeof navigator === 'undefined'
      ? []
      : navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
  let picked: string | null = null
  try {
    picked = localStorage.getItem(LOGIN_LOCALE_KEY)
  } catch {
    /* storage unavailable */
  }
  return picked ? [picked, ...own] : own
}

const hasLocale = (raw: unknown): boolean =>
  typeof raw === 'object' &&
  raw !== null &&
  'set' in raw &&
  typeof (raw as { set?: { locale?: unknown } }).set?.locale === 'string'

/** Reads saved progress; never throws. First run: use Excel flags and the browser language. */
export function loadState(): ProgressState {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (raw && typeof raw === 'object') {
      const state = sanitize(raw)
      if (!hasLocale(raw)) state.set.locale = detectLocale(browserLanguages())
      return state
    }
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  let legacy: Record<number, unknown> | null = null
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') legacy = parsed as Record<number, unknown>
  } catch {
    /* ignore */
  }
  const state = migrate(WORDS, legacy)
  state.set.locale = detectLocale(browserLanguages())
  return state
}

export function saveState(state: ProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* private mode / quota: progress just won't persist */
  }
}
