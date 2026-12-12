import { describe, expect, it } from 'vitest'
import words from '../../supabase/seed/words.json'
import { CLOZE, CLOZE_POOL, clozesFor } from './cloze'

const indexOf = (en: string) => words.findIndex((w) => w.en === en)

describe('cloze', () => {
  it('blanks the headword in an example sentence', () => {
    const [c] = clozesFor(indexOf('Pay a visit'))
    expect(c.answer).toBe('visit')
    expect(`${c.before}${c.answer}${c.after}`).toBe('We should pay a visit to our grandparents.')
  })
  it('accepts an inflected form found in the sentence', () => {
    const [c] = clozesFor(indexOf('Grabbed'))
    expect(c.alts).toContain('grabbed')
  })
  it('does not blank filler words like "that\'s"', () => {
    const [c] = clozesFor(indexOf("That's sick"))
    expect(c.answer.toLowerCase()).not.toBe("that's")
  })
  it('every pool word has at least one valid exercise', () => {
    expect(CLOZE_POOL.length).toBeGreaterThan(150)
    for (const i of CLOZE_POOL) {
      for (const c of CLOZE[i]) {
        expect(c.answer.length).toBeGreaterThan(0)
        expect(typeof c.before + typeof c.after).toBe('stringstring')
      }
    }
  })
})
