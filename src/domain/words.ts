import type { CustomWords, DictEntry, Word } from '../types'
import type { LocaleCode } from '../locales'
import { keyOf } from './wordlist'

/** A row of the `words` table. The catalog comes from the database, not from the build. */
export interface WordRow {
  position: number
  en: string
  tr: Record<string, string>
  ipa: string
  def: string
  ex: string[]
  note: Partial<Record<LocaleCode, string>> | null
}

const EMPTY_ENTRY: DictEntry = { ipa: '', def: '', ex: [] }

/**
 * The word list in use. Filled once after sign-in (see `setWordList`); the arrays are filled in
 * place so modules that hold a reference keep seeing the current list.
 */
export const WORDS: Word[] = []
const DICT: DictEntry[] = []

/** Translation languages present in the data (today: Ukrainian). */
export const TRANSLATION_LANGS: string[] = []

/** Number of catalog words. Their indexes are fixed, because saved progress refers to them. */
export let BUILT_IN_COUNT = 0
/** How many words came from the user's sheet. */
export let CUSTOM_COUNT = 0

/** Installs the catalog plus the user's imported words, which are appended (indexes never shift). */
export function setWordList(rows: readonly WordRow[], custom: CustomWords = { added: [], tr: {} }): void {
  const sorted = [...rows].sort((a, b) => a.position - b.position)
  const words: Word[] = [
    ...sorted.map((r) => ({ en: r.en, tr: { ...r.tr, ...custom.tr[keyOf(r.en)] }, learned: false })),
    ...custom.added.map((a) => ({ ...a.word, tr: { ...a.word.tr, ...custom.tr[keyOf(a.word.en)] } })),
  ]
  const dict: DictEntry[] = [
    ...sorted.map((r) => ({ ipa: r.ipa, def: r.def, ex: r.ex, ...(r.note ? { note: r.note } : {}) })),
    ...custom.added.map((a) => a.entry ?? EMPTY_ENTRY),
  ]
  WORDS.splice(0, WORDS.length, ...words)
  DICT.splice(0, DICT.length, ...dict)
  TRANSLATION_LANGS.splice(0, TRANSLATION_LANGS.length, ...new Set(words.flatMap((w) => Object.keys(w.tr))))
  BUILT_IN_COUNT = sorted.length
  CUSTOM_COUNT = custom.added.length
}

export const nativeOf = (word: Word, lang: string): string =>
  word.tr[lang] ?? word.tr[TRANSLATION_LANGS[0]] ?? Object.values(word.tr)[0] ?? ''

/** Dictionary entry: { ipa, def, ex[], note?: { <locale>: text } }. */
export const entryOf = (i: number): DictEntry => DICT[i] ?? EMPTY_ENTRY

/** Teaching note in the interface language, falling back to English. */
export const noteOf = (i: number, locale: LocaleCode | string): string => {
  const note: Record<string, string | undefined> = entryOf(i).note ?? {}
  return note[locale] || note.en || ''
}
