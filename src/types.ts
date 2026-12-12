import type { ComponentType } from 'react'
import type { ParseKeys } from 'i18next'
import type { LocaleCode } from './locales'
import type { IconName } from './components/Icon'

export type { LocaleCode }

/** Which side of a word is the question: the English word, or its translation ("native"). */
export type Dir = 'en' | 'native'

export type Status = 'new' | 'learning' | 'learned'

/** Headword: English text plus translations keyed by language code. */
export interface Word {
  en: string
  tr: Record<string, string>
  learned: boolean
}

/** Dictionary entry for a word (same index as in words.json). */
export interface DictEntry {
  ipa: string
  def: string
  ex: string[]
  note?: Partial<Record<LocaleCode, string>>
}

/** Spaced-repetition state of one word. */
export interface Card {
  /** Leitner box 0..5 (>= 3 counts as learned). */
  b: number
  /** Timestamp (ms) when the word is due. */
  d: number
  /** Number of mistakes. */
  w: number
  /** When the card last changed (ms). Used to merge progress between devices. */
  u?: number
}

export interface Settings {
  locale: LocaleCode
  learnLang: string
  dir: Dir
  writeDir: Dir
  size: number
  goal: number
  auto: boolean
  fontScale: number
  motion: 'auto' | 'reduce'
  contrast: boolean
}

export interface ProgressState {
  cards: Record<number, Card>
  /** Answers per day, key "YYYY-MM-DD". */
  log: Record<string, number>
  /** Personal associations by word index. */
  mem: Record<number, string>
  set: Settings
}

export type Action =
  | { type: 'answer'; i: number; ok: boolean; strong: boolean; now: number }
  | { type: 'setLearned'; i: number; value: boolean; now: number }
  | { type: 'set'; patch: Partial<Settings> }
  | { type: 'mem'; i: number; text: string }
  | { type: 'import'; data: unknown }
  | { type: 'reset' }
  | { type: 'replaceCards'; cards: Record<number, Card> }
  | { type: 'applyProfile'; set: unknown; mem: unknown; log: unknown }

export interface Stats {
  total: number
  learned: number
  learning: number
  fresh: number
  due: number
  today: number
  streak: number
}

/** State of one practice session (see domain/session.ts). */
export interface Run {
  queue: number[]
  total: number
  pos: number
  ok: number
  fresh: number[]
  passes: Record<number, number>
  wrong: number[]
}

export type PracticeMode = 'cards' | 'quiz' | 'write' | 'cloze'

/** Props every exercise component receives from the session. */
export interface ItemProps {
  i: number
  dir: Dir
  auto: boolean
  onResult: (ok: boolean, strong?: boolean) => void
  /** Show the word details inside the exercise (narrow screens); wide screens show them in a side panel. */
  showInfo?: boolean
  onReveal?: (revealed: boolean) => void
}

export interface PracticeConfig {
  mode: PracticeMode
  icon: IconName
  color: 'blue' | 'green' | 'orange' | 'purple'
  Item: ComponentType<ItemProps>
  dirKey?: 'dir' | 'writeDir'
  pool?: number[]
  /** [keycap, translation key]; keycaps starting with "keys." are translated. */
  shortcuts: Array<[string, ParseKeys]>
}

export interface ClozeVariant {
  before: string
  after: string
  answer: string
  alts: string[]
}

/** A word read from a spreadsheet, with an optional dictionary entry (IPA / definition / examples / note columns). */
export interface ParsedWord {
  word: Word
  entry?: DictEntry
}

export interface ParsedTable {
  words: ParsedWord[]
  /** Translation languages found in the header, e.g. ["uk"]. */
  languages: string[]
  /** Rows ignored because they had no English text or no translation. */
  skipped: number
}

/** What an import would change. Nothing is applied until the user confirms. */
export interface ImportPlan {
  /** Words in the sheet (after removing duplicates). */
  total: number
  added: ParsedWord[]
  /** Existing words whose translation differs in the sheet. */
  updated: Array<{ en: string; tr: Record<string, string> }>
  unchanged: number
  /** Repeated English words inside the sheet (the first one wins). */
  duplicates: number
}

/** Words the user imported on top of the built-in list. Indexes of built-in words never change. */
export interface CustomWords {
  added: ParsedWord[]
  /** Translation overrides for built-in or added words, keyed by lower-case English text. */
  tr: Record<string, Record<string, string>>
}

export type SheetErrorCode = 'invalid-url' | 'not-public' | 'network' | 'bad-format' | 'empty'
