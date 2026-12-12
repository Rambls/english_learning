import { buildQueue } from './srs'
import type { Card, Run } from '../types'

/** How many cards later a new word comes back for its second recall. */
export const REINFORCE_GAP = 4

export function makeRun(queue: number[], fresh: number[] = []): Run {
  return { queue, total: queue.length, pos: 0, ok: 0, fresh, passes: {}, wrong: [] }
}

export function createRun(cards: Record<number, Card>, size: number, pool: number[] | null = null): Run {
  const queue = buildQueue(cards, size, pool)
  return makeRun(
    queue,
    queue.filter((i) => !cards[i]),
  )
}

/** A change to saved progress caused by an answer. */
export interface AnswerRecord {
  i: number
  ok: boolean
}

/**
 * Applies one answer to the run. Pure function.
 * Returns the next run and, when the answer must change the saved progress, `record`.
 *
 * Rules:
 * - A wrong answer is recorded at once; the word returns at the end of the session (once).
 * - A new word needs two correct recalls per session: the first is not recorded,
 *   the word is shown again REINFORCE_GAP cards later; the second is recorded.
 * - "Correct on the first try" counts only words that were never missed.
 */
export function applyResult(run: Run, ok: boolean): { run: Run; record: AnswerRecord | null } {
  const i = run.queue[run.pos]
  let queue = run.queue
  let okCount = run.ok
  let wrong = run.wrong
  const passes = { ...run.passes }
  let record: AnswerRecord | null = null

  if (!ok) {
    record = { i, ok: false }
    passes[i] = 0
    if (!wrong.includes(i)) {
      wrong = [...wrong, i]
      queue = [...queue, i]
    }
  } else if (run.fresh.includes(i) && !(passes[i] > 0) && !wrong.includes(i)) {
    passes[i] = 1
    queue = [...queue]
    queue.splice(Math.min(run.pos + REINFORCE_GAP, queue.length), 0, i)
  } else {
    record = { i, ok: true }
    if (!wrong.includes(i)) okCount++
  }
  return { run: { ...run, queue, pos: run.pos + 1, ok: okCount, wrong, passes }, record }
}
