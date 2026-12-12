import { describe, expect, it } from 'vitest'
import { LOCALES } from '../locales/index'
import { TRANSLATION_LANGS, WORDS, entryOf, nativeOf, noteOf } from './words'

describe('word data', () => {
  it('has a dictionary entry for every word', () => {
    expect(WORDS.length).toBeGreaterThan(0)
    for (let i = 0; i < WORDS.length; i++) expect(entryOf(i), WORDS[i].en).toBeDefined()
  })

  it('gives every word an English headword and a translation in every language', () => {
    for (const w of WORDS) {
      expect(w.en.trim(), 'en').not.toBe('')
      for (const lang of TRANSLATION_LANGS) expect(w.tr[lang]?.trim(), `${w.en} (${lang})`).toBeTruthy()
    }
  })

  it('has complete dictionary entries', () => {
    for (let i = 0; i < WORDS.length; i++) {
      const d = entryOf(i)
      expect(d.ipa, WORDS[i].en).toMatch(/^\/.+\/$/)
      expect(d.def.trim()).not.toBe('')
      expect(Array.isArray(d.ex)).toBe(true)
    }
  })

  it('has notes only for known interface languages, and every note has an English version', () => {
    for (let i = 0; i < WORDS.length; i++) {
      const note = entryOf(i).note
      if (!note) continue
      expect(note.en, `${WORDS[i].en}: English note`).toBeTruthy()
      for (const code of Object.keys(note))
        expect(Object.keys(LOCALES), `${WORDS[i].en}: ${code}`).toContain(code)
    }
  })
})

describe('accessors', () => {
  it('returns the translation, with a fallback for an unknown language', () => {
    const w = { en: 'x', tr: { uk: 'ікс' }, learned: false }
    expect(nativeOf(w, 'uk')).toBe('ікс')
    expect(nativeOf(w, 'pl')).toBe('ікс')
  })

  it('returns the note in the interface language, falling back to English', () => {
    const i = WORDS.findIndex((w) => w.en === 'Loads')
    expect(noteOf(i, 'en')).toMatch(/Informal/)
    expect(noteOf(i, 'uk')).toMatch(/Неформально/)
    expect(noteOf(i, 'fr')).toMatch(/Informal/)
  })
})
