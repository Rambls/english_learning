import type { CustomWords, ImportPlan, ParsedWord, Word } from '../types'

export const keyOf = (en: string): string => en.trim().toLowerCase()

export const EMPTY_CUSTOM: CustomWords = { added: [], tr: {} }

/** Compares sheet words with the current list (built-in + already imported). Pure: applies nothing. */
export function planImport(current: readonly Word[], parsed: readonly ParsedWord[]): ImportPlan {
  const byKey = new Map(current.map((w) => [keyOf(w.en), w]))
  const seen = new Set<string>()
  const plan: ImportPlan = { total: 0, added: [], updated: [], unchanged: 0, duplicates: 0 }

  for (const item of parsed) {
    const key = keyOf(item.word.en)
    if (seen.has(key)) {
      plan.duplicates++
      continue
    }
    seen.add(key)
    plan.total++
    const existing = byKey.get(key)
    if (!existing) {
      plan.added.push(item)
      continue
    }
    const changed: Record<string, string> = {}
    for (const [lang, text] of Object.entries(item.word.tr)) {
      if (existing.tr[lang] !== text) changed[lang] = text
    }
    if (Object.keys(changed).length) plan.updated.push({ en: existing.en, tr: changed })
    else plan.unchanged++
  }
  return plan
}

/**
 * Adds the plan to the stored custom words. Built-in words keep their position (progress is saved by
 * index), new words are appended, and changed translations are stored as overrides.
 */
export function applyPlan(custom: CustomWords, plan: ImportPlan): CustomWords {
  const added = [...custom.added]
  const tr = { ...custom.tr }
  for (const item of plan.added) {
    if (!added.some((a) => keyOf(a.word.en) === keyOf(item.word.en))) added.push(item)
  }
  for (const u of plan.updated) {
    const key = keyOf(u.en)
    const idx = added.findIndex((a) => keyOf(a.word.en) === key)
    if (idx >= 0)
      added[idx] = { ...added[idx], word: { ...added[idx].word, tr: { ...added[idx].word.tr, ...u.tr } } }
    else tr[key] = { ...tr[key], ...u.tr }
  }
  return { added, tr }
}
