import { describe, expect, it } from 'vitest'
import { answerOf, buildQueue, isCorrect, norm, prompt } from './srs'

describe('isCorrect', () => {
  it('ignores case, punctuation and extra spaces', () => {
    expect(isCorrect('  Burned   OUT! ', 'burned out')).toBe(true)
  })
  it('accepts any variant separated by a slash', () => {
    expect(isCorrect('безлад', 'безлад / хаос')).toBe(true)
    expect(isCorrect('хаос', 'безлад / хаос')).toBe(true)
  })
  it('rejects empty and wrong answers', () => {
    expect(isCorrect('', 'мер')).toBe(false)
    expect(isCorrect('мерія', 'мер')).toBe(false)
  })
})

describe('norm', () => {
  it('keeps Latin, Cyrillic, digits and apostrophes', () => {
    expect(norm("Can't — 5 слів!")).toBe("can't 5 слів")
  })
})

describe('direction helpers', () => {
  const w = { en: 'tall', tr: { uk: 'високий' }, learned: false }
  it('swaps prompt and answer', () => {
    expect(prompt(w, 'en', 'uk')).toBe('tall')
    expect(answerOf(w, 'en', 'uk')).toBe('високий')
    expect(prompt(w, 'native', 'uk')).toBe('високий')
    expect(answerOf(w, 'native', 'uk')).toBe('tall')
  })
  it('falls back to the first available translation language', () => {
    expect(answerOf(w, 'en', 'pl')).toBe('високий')
  })
})

describe('buildQueue', () => {
  const NOW = 1_000_000
  const cards = {
    5: { b: 1, d: NOW + 10, w: 0 }, // not due yet
    7: { b: 1, d: NOW - 100, w: 0 }, // due, older
    8: { b: 1, d: NOW - 10, w: 0 }, // due, newer
  }
  it('puts the oldest due words first, then new words, never words that are not due', () => {
    const q = buildQueue(cards, 6, null, NOW)
    expect(q.slice(0, 2)).toEqual([7, 8])
    expect(q).not.toContain(5)
    expect(new Set(q).size).toBe(q.length)
  })
  it('respects the size limit and the pool', () => {
    expect(buildQueue({}, 3, null, NOW)).toHaveLength(3)
    const q = buildQueue({}, 10, [20, 21, 22], NOW)
    expect(q.sort()).toEqual([20, 21, 22])
  })
  it('still returns words when everything is learned and not due', () => {
    const all = Object.fromEntries(Array.from({ length: 204 }, (_, i) => [i, { b: 3, d: NOW + 1e9, w: 0 }]))
    expect(buildQueue(all, 5, null, NOW)).toHaveLength(5)
  })
})

describe('typed apostrophes', () => {
  it('accepts the curly apostrophe of phone keyboards', () => {
    expect(isCorrect('I don\u2019t mind', "I don't mind")).toBe(true)
  })
})
