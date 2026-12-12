import { WORDS, entryOf } from './words'
import type { ClozeVariant } from '../types'

const STOP = new Set([
  'get',
  'make',
  'pay',
  'let',
  'the',
  'for',
  'with',
  'from',
  'out',
  'off',
  'back',
  'into',
  'well',
  'that',
  'this',
  'some',
  'something',
  'somebody',
  'someone',
  'them',
  'what',
  'have',
  'been',
  'your',
  'about',
  'one',
  'not',
])

const headTokens = (en: string): string[] =>
  en
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split('/')[0]
    .split(/[^a-z']+/)
    .filter((t) => t.length > 2 && !STOP.has(t.split("'")[0]))

/** All fill-in-the-blank variants for one word: the example sentence with the word cut out. */
export function clozesFor(i: number): ClozeVariant[] {
  const heads = headTokens(WORDS[i].en).sort((a, b) => b.length - a.length)
  const out: ClozeVariant[] = []
  for (const ex of entryOf(i).ex) {
    const toks = [...ex.matchAll(/[A-Za-z']+/g)]
    for (const h of heads) {
      const stem = h.length >= 6 ? h.slice(0, -2) : h.length >= 4 ? h.slice(0, -1) : h
      const m = toks.find((t) => t[0].toLowerCase().startsWith(stem) && t[0].length <= h.length + 4)
      if (m) {
        out.push({
          before: ex.slice(0, m.index ?? 0),
          after: ex.slice((m.index ?? 0) + m[0].length),
          answer: m[0],
          alts: [m[0].toLowerCase(), h],
        })
        break
      }
    }
  }
  return out
}

export const CLOZE: ClozeVariant[][] = []
/** Words that have at least one fill-in-the-blank exercise. */
export const CLOZE_POOL: number[] = []

/** Call after the word list changes. Both arrays are filled in place. */
export function rebuildCloze(): void {
  CLOZE.splice(0, CLOZE.length, ...WORDS.map((_, i) => clozesFor(i)))
  CLOZE_POOL.splice(0, CLOZE_POOL.length, ...CLOZE.flatMap((c, i) => (c.length ? [i] : [])))
}
