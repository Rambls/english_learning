import type { CustomWords, DictEntry, ParsedWord } from './types'
import { EMPTY_CUSTOM } from './domain/wordlist'

export const CUSTOM_WORDS_KEY = 'vocab-words-v1'
export const SHEET_URL_KEY = 'vocab-sheet-url'

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isStringMap = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every((x) => typeof x === 'string')

function sanitizeEntry(raw: unknown): DictEntry | undefined {
  if (!isRecord(raw)) return undefined
  const ex = Array.isArray(raw.ex) ? raw.ex.filter((e): e is string => typeof e === 'string') : []
  const entry: DictEntry = {
    ipa: typeof raw.ipa === 'string' ? raw.ipa : '',
    def: typeof raw.def === 'string' ? raw.def : '',
    ex,
  }
  if (isStringMap(raw.note) && Object.keys(raw.note).length) entry.note = raw.note
  return entry
}

/** Validates stored imports; anything malformed is dropped instead of breaking the app. */
export function sanitizeCustom(raw: unknown): CustomWords {
  if (!isRecord(raw)) return { ...EMPTY_CUSTOM }
  const added: ParsedWord[] = []
  for (const item of Array.isArray(raw.added) ? raw.added : []) {
    if (!isRecord(item) || !isRecord(item.word)) continue
    const { en, tr, learned } = item.word
    if (typeof en !== 'string' || !en.trim() || !isStringMap(tr) || Object.keys(tr).length === 0) continue
    const parsed: ParsedWord = { word: { en: en.trim(), tr, learned: learned === true } }
    const entry = sanitizeEntry(item.entry)
    if (entry) parsed.entry = entry
    added.push(parsed)
  }
  const tr: Record<string, Record<string, string>> = {}
  for (const [k, v] of Object.entries(isRecord(raw.tr) ? raw.tr : {})) if (isStringMap(v)) tr[k] = v
  return { added, tr }
}

export function loadCustomWords(): CustomWords {
  try {
    return sanitizeCustom(JSON.parse(localStorage.getItem(CUSTOM_WORDS_KEY) ?? 'null'))
  } catch {
    return { ...EMPTY_CUSTOM }
  }
}

export function saveCustomWords(custom: CustomWords): void {
  try {
    if (custom.added.length === 0 && Object.keys(custom.tr).length === 0)
      localStorage.removeItem(CUSTOM_WORDS_KEY)
    else localStorage.setItem(CUSTOM_WORDS_KEY, JSON.stringify(custom))
  } catch {
    /* storage unavailable: the import just won't persist */
  }
}
