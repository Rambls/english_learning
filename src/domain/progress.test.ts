import { describe, expect, it } from 'vitest'
import type { ProgressState } from '../types'
import {
  DAY,
  INTERVALS,
  LEARNED_BOX,
  computeStats,
  dayKey,
  nextBox,
  reducer,
  sanitize,
  statusOf,
} from './progress'

const NOW = new Date(2026, 10, 10, 12, 0, 0).getTime()
const empty = () => ({ cards: {}, log: {}, mem: {}, set: sanitize({}).set })
const answer = (s: ProgressState, i: number, ok: boolean, strong = false, now = NOW) =>
  reducer(s, { type: 'answer', i, ok, strong, now })

describe('nextBox', () => {
  it('resets to 0 on a wrong answer', () => {
    expect(nextBox({ b: 4 }, false, false)).toBe(0)
  })
  it('puts a new word in box 2, or straight to Learned when the user is sure', () => {
    expect(nextBox(undefined, true, false)).toBe(2)
    expect(nextBox(undefined, true, true)).toBe(LEARNED_BOX)
  })
  it('moves up one box per correct answer and stops at the last one', () => {
    expect(nextBox({ b: 2 }, true, false)).toBe(3)
    expect(nextBox({ b: INTERVALS.length - 1 }, true, false)).toBe(INTERVALS.length - 1)
  })
})

describe('reducer', () => {
  it('schedules the next review by the box interval', () => {
    const s = answer(empty(), 5, true, true)
    expect(s.cards[5]).toEqual({ b: 3, d: NOW + INTERVALS[3] * DAY, w: 0, u: NOW })
  })
  it('counts mistakes and logs the day', () => {
    let s = answer(empty(), 1, false)
    s = answer(s, 1, false)
    expect(s.cards[1].w).toBe(2)
    expect(s.log[dayKey(new Date(NOW))]).toBe(2)
  })
  it('marks a word learned or resets it', () => {
    let s = reducer(empty(), { type: 'setLearned', i: 3, value: true, now: NOW })
    expect(statusOf(s.cards[3])).toBe('learned')
    s = reducer(s, { type: 'setLearned', i: 3, value: false, now: NOW })
    expect(s.cards[3]).toBeUndefined()
  })
  it('stores and clears an association', () => {
    let s = reducer(empty(), { type: 'mem', i: 2, text: '  a story  ' })
    expect(s.mem[2]).toBe('a story')
    s = reducer(s, { type: 'mem', i: 2, text: '   ' })
    expect(s.mem[2]).toBeUndefined()
  })
  it('does not mutate the previous state', () => {
    const s = empty()
    const frozen = JSON.stringify(s)
    answer(s, 1, true)
    expect(JSON.stringify(s)).toBe(frozen)
  })
  it('keeps settings on reset', () => {
    let s = reducer(empty(), { type: 'set', patch: { size: 20 } })
    s = answer(s, 1, true)
    s = reducer(s, { type: 'reset' })
    expect(s.cards).toEqual({})
    expect(s.set.size).toBe(20)
  })
})

describe('sanitize', () => {
  it('drops invalid cards, logs and settings', () => {
    const out = sanitize({
      cards: {
        0: { b: 3, d: 1, w: 0 },
        9999: { b: 1, d: 1 },
        x: { b: 1, d: 1 },
        2: { b: 99, d: 1 },
        3: null,
      },
      log: { '2026-11-10': 4, bad: 3, '2026-11-11': -1 },
      mem: { 1: 'ok', 2: 42 },
      set: { size: 999, dir: 'fr', auto: 'yes', contrast: true, locale: 'xx', learnLang: 'zz' },
    })
    expect(Object.keys(out.cards)).toEqual(['0'])
    expect(out.log).toEqual({ '2026-11-10': 4 })
    expect(out.mem).toEqual({ 1: 'ok' })
    expect(out.set.size).toBe(10)
    expect(out.set.dir).toBe('en')
    expect(out.set.auto).toBe(false)
    expect(out.set.contrast).toBe(true)
    expect(out.set.locale).toBe('en')
    expect(out.set.learnLang).toBe('uk')
  })
  it('maps the old "uk" direction values to "native"', () => {
    const out = sanitize({ set: { dir: 'uk', writeDir: 'uk' } })
    expect(out.set.dir).toBe('native')
    expect(out.set.writeDir).toBe('native')
  })
  it('accepts a supported interface language', () => {
    expect(sanitize({ set: { locale: 'uk' } }).set.locale).toBe('uk')
  })
  it('survives garbage input', () => {
    for (const bad of [null, undefined, 5, 'x', [], { cards: 'no' }]) {
      expect(() => sanitize(bad)).not.toThrow()
    }
  })
})

describe('computeStats', () => {
  it('counts learned, learning, new and due words', () => {
    const s = {
      ...empty(),
      cards: {
        0: { b: 3, d: NOW + DAY, w: 0 },
        1: { b: 1, d: NOW - 1, w: 0 },
        2: { b: 0, d: NOW + DAY, w: 0 },
      },
    }
    expect(computeStats(s, 10, NOW)).toMatchObject({ learned: 1, learning: 2, fresh: 7, due: 1 })
  })
  it('counts the streak of consecutive days, allowing today to be empty', () => {
    const day = (n: number) => dayKey(new Date(NOW - n * DAY))
    const s = { ...empty(), log: { [day(1)]: 2, [day(2)]: 5, [day(4)]: 1 } }
    expect(computeStats(s, 10, NOW).streak).toBe(2)
    expect(computeStats({ ...s, log: { ...s.log, [day(0)]: 1 } }, 10, NOW).streak).toBe(3)
    expect(computeStats({ ...empty(), log: { [day(3)]: 1 } }, 10, NOW).streak).toBe(0)
  })
})
