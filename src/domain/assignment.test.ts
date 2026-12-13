import { describe, expect, it } from 'vitest'
import { MAX_ASSIGNED, resolveWords, toAssignment, latestPerTeacher, pickAssignment } from './assignment'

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

describe('several teachers', () => {
  const a = (id: string, teacher_id: string, day: number) => ({
    id,
    teacher_id,
    created_at: new Date(Date.UTC(2026, 11, day)).toISOString(),
  })
  const all = [a('3', 'olena', 3), a('2', 'ivan', 2), a('1', 'olena', 1), a('0', 'former', 1)]

  it('offers the newest assignment of each current teacher only', () => {
    expect(latestPerTeacher(all, ['olena', 'ivan']).map((x) => x.id)).toEqual(['3', '2'])
    expect(latestPerTeacher(all, [])).toEqual([])
  })

  it('keeps the chosen assignment until something newer arrives', () => {
    const offered = latestPerTeacher(all, ['olena', 'ivan'])
    const tookOn = (cloudId: string, day: number) => ({ cloudId, acceptedAt: Date.UTC(2026, 11, day) })
    expect(pickAssignment(offered, tookOn('2', 4))?.id).toBe('2')
    expect(pickAssignment(offered, tookOn('2', 2))?.id).toBe('3')
    expect(pickAssignment(offered, tookOn('gone', 4))?.id).toBe('3')
    expect(pickAssignment(offered, null)?.id).toBe('3')
    expect(pickAssignment([], null)).toBeNull()
  })
})
