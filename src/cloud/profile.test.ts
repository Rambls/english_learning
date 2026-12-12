import { describe, expect, it } from 'vitest'
import { DEFAULT_SET } from '../domain/progress'
import { memByIndex, memByWord, mergeProfile, same, type Profile } from './profile'

const make = (patch: Partial<Profile> = {}): Profile => ({
  set: { ...DEFAULT_SET },
  mem: {},
  log: {},
  words: { added: [], tr: {} },
  assignment: null,
  sheetUrl: '',
  ...patch,
})
const word = (en: string) => ({ word: { en, tr: { uk: 'x' }, learned: false } })

describe('mergeProfile', () => {
  it('uploads local data when the account is empty', () => {
    const local = make({ mem: { 1: 'story' } })
    expect(mergeProfile(null, local, null)).toBe(local)
  })
  it('on a new device takes the account settings and keeps what only exists here', () => {
    const local = make({ mem: { 1: 'mine' } })
    const remote = make({ set: { ...DEFAULT_SET, size: 30 }, mem: { 2: 'theirs' } })
    const out = mergeProfile(null, local, remote)
    expect(out.set.size).toBe(30)
    expect(out.mem).toEqual({ 1: 'mine', 2: 'theirs' })
  })
  it('keeps changes and deletions made here since the last sync', () => {
    const base = make({ mem: { 1: 'old', 2: 'gone' } })
    const local = make({ mem: { 1: 'new' }, set: { ...DEFAULT_SET, goal: 50 } })
    const remote = make({ mem: { 1: 'old', 2: 'gone', 3: 'other device' } })
    const out = mergeProfile(base, local, remote)
    expect(out.mem).toEqual({ 1: 'new', 3: 'other device' })
    expect(out.set.goal).toBe(50)
  })
  it('takes the higher daily count and joins imported words', () => {
    const local = make({ log: { '2026-12-12': 3 }, words: { added: [word('Deny')], tr: {} } })
    const remote = make({ log: { '2026-12-12': 8 }, words: { added: [word('Bright')], tr: {} } })
    const out = mergeProfile(null, local, remote)
    expect(out.log['2026-12-12']).toBe(8)
    expect(out.words.added.map((w) => w.word.en).sort()).toEqual(['Bright', 'Deny'])
  })
  it('moves associations between word numbers through the word itself', () => {
    const here = [word('Tall').word, word('Deny').word]
    const there = [word('Deny').word, word('Tall').word]
    const doc = memByWord({ 1: 'story' }, here)
    expect(doc).toEqual({ deny: 'story' })
    expect(memByIndex(doc, there)).toEqual({ 0: 'story' })
  })
  it('compares documents regardless of key order', () => {
    expect(same({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 })).toBe(true)
  })
})
