import { describe, expect, it } from 'vitest'
import type { ParsedWord, Word } from '../types'
import { EMPTY_CUSTOM, applyPlan, planImport } from './wordlist'
import { sanitizeCustom } from '../customWords'

const w = (en: string, uk: string): Word => ({ en, tr: { uk }, learned: false })
const p = (en: string, uk: string): ParsedWord => ({ word: w(en, uk) })

describe('planImport', () => {
  const current = [w('Tall', 'високий'), w('Mess', 'безлад')]

  it('finds new, changed and unchanged words (case-insensitive match)', () => {
    const plan = planImport(current, [p('tall', 'високий'), p('Mess', 'хаос'), p('Deny', 'заперечувати')])
    expect(plan.total).toBe(3)
    expect(plan.unchanged).toBe(1)
    expect(plan.updated).toEqual([{ en: 'Mess', tr: { uk: 'хаос' } }])
    expect(plan.added.map((a) => a.word.en)).toEqual(['Deny'])
  })
  it('ignores repeated words in the sheet, first one wins', () => {
    const plan = planImport(current, [p('Deny', 'a'), p('deny', 'b')])
    expect(plan.added).toHaveLength(1)
    expect(plan.added[0].word.tr.uk).toBe('a')
    expect(plan.duplicates).toBe(1)
  })
  it('does not change anything by itself', () => {
    const before = JSON.stringify(current)
    planImport(current, [p('Deny', 'x')])
    expect(JSON.stringify(current)).toBe(before)
  })
})

describe('applyPlan', () => {
  it('appends new words and stores translation overrides', () => {
    const plan = planImport([w('Tall', 'високий')], [p('Tall', 'довгий'), p('Deny', 'заперечувати')])
    const out = applyPlan(EMPTY_CUSTOM, plan)
    expect(out.added.map((a) => a.word.en)).toEqual(['Deny'])
    expect(out.tr).toEqual({ tall: { uk: 'довгий' } })
  })
  it('is idempotent: importing twice adds nothing twice', () => {
    const plan = planImport([], [p('Deny', 'x')])
    const once = applyPlan(EMPTY_CUSTOM, plan)
    expect(applyPlan(once, plan).added).toHaveLength(1)
  })
  it('updates the translation of a word that was imported earlier', () => {
    const first = applyPlan(EMPTY_CUSTOM, planImport([], [p('Deny', 'old')]))
    const current = [w('Deny', 'old')]
    const second = applyPlan(first, planImport(current, [p('Deny', 'new')]))
    expect(second.added[0].word.tr.uk).toBe('new')
    expect(second.tr).toEqual({})
  })
  it('does not mutate its input', () => {
    const custom = { added: [], tr: {} }
    applyPlan(custom, planImport([], [p('Deny', 'x')]))
    expect(custom).toEqual({ added: [], tr: {} })
  })
})

describe('sanitizeCustom', () => {
  it('keeps valid imports and drops malformed ones', () => {
    const out = sanitizeCustom({
      added: [
        {
          word: { en: 'Deny', tr: { uk: 'x' }, learned: false },
          entry: { ipa: '/d/', def: 'd', ex: ['a', 5] },
        },
        { word: { en: '', tr: { uk: 'x' } } },
        { word: { en: 'NoTr', tr: {} } },
        'junk',
      ],
      tr: { tall: { uk: 'довгий' }, bad: 5 },
    })
    expect(out.added).toHaveLength(1)
    expect(out.added[0].entry?.ex).toEqual(['a'])
    expect(out.tr).toEqual({ tall: { uk: 'довгий' } })
  })
  it('survives garbage', () => {
    for (const bad of [null, undefined, 5, 'x', [], { added: 'no' }])
      expect(() => sanitizeCustom(bad)).not.toThrow()
  })
})
