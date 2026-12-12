import { describe, expect, it } from 'vitest'
import { MAX_ASSIGNED, resolveWords, toAssignment } from './assignment'

describe('toAssignment', () => {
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
