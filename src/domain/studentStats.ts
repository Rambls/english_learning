import { LEARNED_BOX, dayKey } from './progress'
import type { ProgressRow } from '../cloud/sync'

export interface StudentStats {
  learned: number
  learning: number
  fresh: number
  due: number
  /** Words answered today. */
  today: number
  /** Time of the latest answer, or null when there is none. */
  lastActive: number | null
  /** Words with the most mistakes. */
  hard: Array<{ word: string; mistakes: number }>
}

/** What the teacher sees, computed from the student's progress rows. */
export function studentStats(rows: readonly ProgressRow[], total: number, now = Date.now()): StudentStats {
  const learned = rows.filter((r) => r.box >= LEARNED_BOX).length
  const learning = rows.length - learned
  const today = dayKey(new Date(now))
  const times = rows.map((r) => Number(r.updated_at)).filter((t) => t > 0)
  return {
    learned,
    learning,
    fresh: Math.max(0, total - rows.length),
    due: rows.filter((r) => Number(r.due) <= now).length,
    today: times.filter((t) => dayKey(new Date(t)) === today).length,
    lastActive: times.length ? Math.max(...times) : null,
    hard: rows
      .filter((r) => r.mistakes > 0)
      .sort((a, b) => b.mistakes - a.mistakes)
      .slice(0, 10)
      .map((r) => ({ word: r.word, mistakes: r.mistakes })),
  }
}
