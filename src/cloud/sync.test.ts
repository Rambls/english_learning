import { describe, expect, it } from 'vitest'
import type { Card, Word } from '../types'
import { diffCards, mergeCards, toRow } from './sync'

const words: Word[] = ['Tall', 'Mess', 'Beat'].map((en) => ({ en, tr: { uk: 'x' }, learned: false }))
const card = (b: number, u: number): Card => ({ b, d: u + 1, w: 0, u })

describe('mergeCards', () => {
  it('keeps the newer change per word and pushes what the server lacks', () => {
    const local = { 0: card(1, 100), 1: card(5, 300), 2: card(2, 50) }
    const remote = [toRow('Tall', card(4, 200)), toRow('Mess', card(0, 100))]
    const { cards, push } = mergeCards(local, remote, words)
    expect(cards[0].b).toBe(4)
    expect(cards[1].b).toBe(5)
    expect(cards[2].b).toBe(2)
    expect(push.map((r) => r.word).sort()).toEqual(['beat', 'mess'])
  })
  it('replaces local progress when another account used the device', () => {
    const { cards, push } = mergeCards({ 2: card(5, 999) }, [toRow('Tall', card(1, 1))], words, true)
    expect(Object.keys(cards)).toEqual(['0'])
    expect(push).toEqual([])
  })
  it('matches words by English text and ignores unknown ones', () => {
    const { cards } = mergeCards({}, [toRow('zzz', card(1, 1)), toRow('MESS', card(3, 1))], words)
    expect(Object.keys(cards)).toEqual(['1'])
  })
})

describe('diffCards', () => {
  it('reports changed, new and removed words only', () => {
    const before = { 0: card(1, 1), 1: card(2, 1) }
    const after = { 0: card(1, 1), 2: card(3, 2) }
    const { upsert, remove } = diffCards(before, after, words)
    expect(upsert.map((r) => r.word)).toEqual(['beat'])
    expect(remove).toEqual(['mess'])
  })
})
