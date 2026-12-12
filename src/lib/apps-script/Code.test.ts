import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The script runs on Google's servers, so it is loaded here as plain text and its pure logic is executed.
interface Row {
  en: string
  learning?: boolean
  learned?: boolean
}
interface Result {
  updated?: number
  unchanged?: number
  missing?: string[]
  learningCol?: number
  learnedCol?: number
  error?: string
}
const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8')
const updateValues = new Function(`${source}; return updateValues_;`)() as (
  values: unknown[][],
  rows: Row[],
) => Result

const table = () => [
  ['English', 'Український переклад', 'Learning', 'Learned'],
  ['Tall', 'високий', false, false],
  ['Mess', 'безлад', true, false],
  ['Beat', 'бити', false, true],
]

describe('Apps Script updateValues_', () => {
  it('updates Learning and Learned for matching rows (case/space-insensitive)', () => {
    const values = table()
    const r = updateValues(values, [
      { en: ' tall ', learning: true, learned: false },
      { en: 'MESS', learning: false, learned: true },
    ])
    expect(r).toMatchObject({ updated: 2, unchanged: 0, missing: [], learningCol: 2, learnedCol: 3 })
    expect(values[1].slice(2)).toEqual([true, false])
    expect(values[2].slice(2)).toEqual([false, true])
  })
  it('counts unchanged rows and reports words that are not in the sheet', () => {
    const values = table()
    const r = updateValues(values, [
      { en: 'Beat', learning: false, learned: true },
      { en: 'Unknown', learning: true, learned: false },
    ])
    expect(r).toMatchObject({ updated: 0, unchanged: 1, missing: ['Unknown'] })
  })
  it('never adds or reorders rows and leaves other columns untouched', () => {
    const values = table()
    updateValues(values, [{ en: 'Tall', learning: true, learned: true }])
    expect(values).toHaveLength(4)
    expect(values.map((row) => row[0])).toEqual(['English', 'Tall', 'Mess', 'Beat'])
    expect(values[1][1]).toBe('високий')
  })
  it('works with only one progress column', () => {
    const values = [
      ['English', 'uk', 'Learned'],
      ['Tall', 'x', false],
    ]
    const r = updateValues(values, [{ en: 'Tall', learning: true, learned: true }])
    expect(r).toMatchObject({ updated: 1, learningCol: -1, learnedCol: 2 })
    expect(values[1]).toEqual(['Tall', 'x', true])
  })
  it('uses the first row for duplicate English words', () => {
    const values = [
      ['English', 'Learning', 'Learned'],
      ['Tall', false, false],
      ['tall', false, false],
    ]
    updateValues(values, [{ en: 'Tall', learning: true, learned: false }])
    expect(values[1][1]).toBe(true)
    expect(values[2][1]).toBe(false)
  })
  it('reports missing columns instead of guessing', () => {
    expect(
      updateValues(
        [
          ['Name', 'Age'],
          ['A', 1],
        ],
        [{ en: 'A' }],
      ),
    ).toEqual({ error: 'columns-not-found' })
    expect(
      updateValues(
        [
          ['English', 'uk'],
          ['A', 'b'],
        ],
        [{ en: 'A' }],
      ),
    ).toEqual({ error: 'columns-not-found' })
  })
})
