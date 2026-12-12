import { describe, expect, it } from 'vitest'
import { studentStats } from './studentStats'

const NOW = new Date(2026, 11, 13, 12).getTime()
const row = (word: string, box: number, mistakes: number, updated_at: number, due = NOW + 1000) => ({
  word,
  box,
  mistakes,
  updated_at,
  due,
})

describe('studentStats', () => {
  it('counts statuses, due words, today and the hardest words', () => {
    const s = studentStats(
      [row('tall', 5, 0, 0), row('mess', 1, 3, NOW - 1000, NOW - 1), row('beat', 2, 1, NOW - 3 * 864e5)],
      10,
      NOW,
    )
    expect(s).toMatchObject({ learned: 1, learning: 2, fresh: 7, due: 1, today: 1, lastActive: NOW - 1000 })
    expect(s.hard).toEqual([
      { word: 'mess', mistakes: 3 },
      { word: 'beat', mistakes: 1 },
    ])
  })
  it('handles a student with no activity', () => {
    expect(studentStats([], 10, NOW)).toMatchObject({ fresh: 10, lastActive: null, hard: [] })
  })
})
