import { keyOf } from '../domain/wordlist'
import type { Card, Word } from '../types'

/** A row of the `progress` table. */
export interface ProgressRow {
  word: string
  box: number
  due: number
  mistakes: number
  updated_at: number
}

export const toRow = (word: string, c: Card): ProgressRow => ({
  word: keyOf(word),
  box: c.b,
  due: c.d,
  mistakes: c.w,
  updated_at: c.u ?? 0,
})

const toCard = (r: ProgressRow): Card => ({
  b: r.box,
  d: Number(r.due),
  w: r.mistakes,
  u: Number(r.updated_at),
})

/**
 * First sync after sign-in. Per word the newer change wins; rows that are newer (or only) locally
 * are returned in `push`. With `replace` (another person used this device) local progress is dropped.
 */
export function mergeCards(
  local: Record<number, Card>,
  remote: readonly ProgressRow[],
  words: readonly Word[],
  replace = false,
): { cards: Record<number, Card>; push: ProgressRow[] } {
  const index = new Map(words.map((w, i) => [keyOf(w.en), i]))
  const cards: Record<number, Card> = replace ? {} : { ...local }
  const remoteByIndex = new Map<number, ProgressRow>()
  for (const r of remote) {
    const i = index.get(r.word)
    if (i !== undefined) remoteByIndex.set(i, r)
  }
  const push: ProgressRow[] = []
  if (!replace) {
    for (const [key, card] of Object.entries(local)) {
      const i = Number(key)
      const r = remoteByIndex.get(i)
      if (words[i] && (!r || (card.u ?? 0) > Number(r.updated_at))) push.push(toRow(words[i].en, card))
    }
  }
  for (const [i, r] of remoteByIndex) {
    if (!cards[i] || Number(r.updated_at) >= (cards[i].u ?? 0)) cards[i] = toCard(r)
  }
  return { cards, push }
}

/** What changed since the last successful sync. */
export function diffCards(
  previous: Record<number, Card>,
  next: Record<number, Card>,
  words: readonly Word[],
): { upsert: ProgressRow[]; remove: string[] } {
  const upsert: ProgressRow[] = []
  const remove: string[] = []
  for (const [key, card] of Object.entries(next)) {
    const i = Number(key)
    const before = previous[i]
    const changed =
      !before || before.b !== card.b || before.d !== card.d || before.w !== card.w || before.u !== card.u
    if (changed && words[i]) upsert.push(toRow(words[i].en, card))
  }
  for (const key of Object.keys(previous)) {
    const i = Number(key)
    if (!next[i] && words[i]) remove.push(keyOf(words[i].en))
  }
  return { upsert, remove }
}
