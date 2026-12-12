import rawWords from '../data/words.json'
import rawDict from '../data/dict.json'
import type { DictEntry, Word } from '../types'
import type { LocaleCode } from '../locales'
import { loadCustomWords } from '../customWords'
import { keyOf } from './wordlist'

const BUILT_IN: Word[] = rawWords
const BUILT_IN_DICT: DictEntry[] = rawDict
const EMPTY_ENTRY: DictEntry = { ipa: '', def: '', ex: [] }

/** Number of built-in words. Their indexes are fixed, because saved progress refers to them. */
export const BUILT_IN_COUNT = BUILT_IN.length

// Words imported from a sheet are appended after the built-in ones (indexes never shift).
const custom = loadCustomWords()

/** Headwords: { en, tr: { <language code>: translation }, learned }. */
export const WORDS: Word[] = [
  ...BUILT_IN.map((w) => {
    const override = custom.tr[keyOf(w.en)]
    return override ? { ...w, tr: { ...w.tr, ...override } } : w
  }),
  ...custom.added.map((a) => ({ ...a.word, tr: { ...a.word.tr, ...custom.tr[keyOf(a.word.en)] } })),
]

const DICT: DictEntry[] = [...BUILT_IN_DICT, ...custom.added.map((a) => a.entry ?? EMPTY_ENTRY)]

/** How many words came from the user's sheet. */
export const CUSTOM_COUNT = custom.added.length

/** Translation languages present in the data (today: Ukrainian). */
export const TRANSLATION_LANGS: string[] = [...new Set(WORDS.flatMap((w) => Object.keys(w.tr)))]

export const nativeOf = (word: Word, lang: string): string =>
  word.tr[lang] ?? word.tr[TRANSLATION_LANGS[0]] ?? Object.values(word.tr)[0] ?? ''

/** Dictionary entry: { ipa, def, ex[], note?: { <locale>: text } }. */
export const entryOf = (i: number): DictEntry => DICT[i] ?? EMPTY_ENTRY

/** Teaching note in the interface language, falling back to English. */
export const noteOf = (i: number, locale: LocaleCode | string): string => {
  const note: Record<string, string | undefined> = entryOf(i).note ?? {}
  return note[locale] || note.en || ''
}
