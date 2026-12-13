import { WORDS, nativeOf } from './words'
import type { Card, Dir, Word } from '../types'

export function shuffle<T>(items: readonly T[]): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Session queue: words that are due come first, then new words.
// `pool` optionally limits the allowed indexes (used by the fill-in-the-blank mode).
export function buildQueue(
  cards: Record<number, Card>,
  size: number,
  pool: number[] | null = null,
  now: number = Date.now(),
): number[] {
  const allowed = (i: number) => !pool || pool.includes(i)
  const due = Object.entries(cards)
    .filter(([i, c]) => c.d <= now && allowed(+i))
    .sort((a, b) => a[1].d - b[1].d)
    .map(([i]) => +i)
  const fresh = shuffle(WORDS.map((_, i) => i).filter((i) => !cards[i] && allowed(i)))
  let q = [...due, ...fresh].slice(0, size)
  if (!q.length) q = shuffle(WORDS.map((_, i) => i).filter(allowed)).slice(0, size)
  return q
}

export const norm = (s: string): string =>
  s
    .toLowerCase()
    // phones type curly apostrophes: "don’t" must equal "don't"
    .replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'")
    .replace(/[^a-z0-9Ѐ-ӿ' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// Any variant of the translation separated by "/" is accepted
export const isCorrect = (input: string, answer: string): boolean => {
  const u = norm(input)
  if (!u) return false
  const variants = answer.split('/').map(norm).filter(Boolean)
  return u === norm(answer) || variants.includes(u)
}

export const prompt = (w: Word, dir: Dir, lang: string): string => (dir === 'en' ? w.en : nativeOf(w, lang))
export const answerOf = (w: Word, dir: Dir, lang: string): string => (dir === 'en' ? nativeOf(w, lang) : w.en)
