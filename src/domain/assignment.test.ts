import { describe, expect, it } from 'vitest'
import { MAX_ASSIGNED, decodeAssignment, encodeAssignment, resolveWords, toAssignment } from './assignment'

const sample = { words: ['Tall', 'Pay a visit'], note: 'До п’ятниці!' }

describe('assignment code', () => {
  it('round-trips words and a note with non-Latin characters', () => {
    const code = encodeAssignment(sample)
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(decodeAssignment(code)).toEqual(sample)
  })
  it('accepts a whole link', () => {
    expect(decodeAssignment(`http://x.test/app#/assignment/${encodeAssignment(sample)}`)).toEqual(sample)
  })
  it('rejects junk', () => {
    for (const bad of ['', 'hello world', '!!!!!!!!!!', 'aGVsbG8gd29ybGQ'])
      expect(decodeAssignment(bad)).toBeNull()
  })
  it('limits the number of words and drops repeats and non-strings', () => {
    const a = toAssignment({ words: ['a', 'A', 5, '', 'b', 'c', 'd', 'e', 'f'], note: 7 })
    expect(a?.words).toHaveLength(MAX_ASSIGNED)
    expect(a?.words).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(a?.note).toBe('')
    expect(toAssignment({ words: [] })).toBeNull()
  })
})

describe('resolveWords', () => {
  it('maps names to indexes and reports unknown words', () => {
    const list = ['Tall', 'Mess'].map((en) => ({ en, tr: { uk: 'x' }, learned: false }))
    expect(resolveWords(list, ['mess', 'Zed'])).toEqual({ found: [1], missing: ['Zed'] })
  })
})
