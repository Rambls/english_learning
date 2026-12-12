import { describe, expect, it } from 'vitest'
import en from './locales/en.json'
import uk from './locales/uk.json'
import i18n from './i18n'
import { DEFAULT_LOCALE, LOCALES, detectLocale, type LocaleCode } from './locales'

interface Tree {
  [key: string]: string | Tree
}

const files: Record<LocaleCode, Tree> = { en, uk }
const codes = Object.keys(files) as LocaleCode[]
const PLURAL = /_(zero|one|two|few|many|other)$/

/** { a: { b: 'x' } } -> { 'a.b': 'x' } */
function flatten(obj: Tree, prefix = ''): Array<[string, string]> {
  return Object.entries(obj).flatMap(([k, v]): Array<[string, string]> =>
    typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]],
  )
}
const placeholders = (s: string): string[] => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort()
const base = (key: string): string => key.replace(PLURAL, '')

describe('locale files', () => {
  it('registers every locale file', () => {
    expect(Object.keys(LOCALES).sort()).toEqual(Object.keys(files).sort())
  })

  it('have the same keys in every language (plural forms excluded)', () => {
    const keys = (f: Tree) => [...new Set(flatten(f).map(([k]) => base(k)))].sort()
    for (const code of codes) expect(keys(files[code]), code).toEqual(keys(en))
  })

  it('define every plural form the language needs', () => {
    for (const code of codes) {
      const file = files[code]
      const needed = new Intl.PluralRules(code).resolvedOptions().pluralCategories
      const forms: Record<string, Set<string>> = {}
      for (const [key] of flatten(file)) {
        const m = key.match(PLURAL)
        if (m) (forms[base(key)] ??= new Set<string>()).add(m[1])
      }
      for (const [key, set] of Object.entries(forms)) {
        for (const cat of needed) expect(set.has(cat), `${code}: ${key} is missing _${cat}`).toBe(true)
      }
    }
  })

  it('use the same placeholders as English', () => {
    // Union over plural forms: {{count}} may be implicit in some forms, other values must match.
    const byKey = (file: Tree) => {
      const map = new Map<string, string[]>()
      for (const [k, v] of flatten(file))
        map.set(base(k), [...new Set([...(map.get(base(k)) ?? []), ...placeholders(v)])].sort())
      return map
    }
    const expected = byKey(en)
    for (const code of codes) {
      for (const [key, list] of byKey(files[code])) expect(list, `${code}: ${key}`).toEqual(expected.get(key))
    }
  })

  it('have no empty strings', () => {
    for (const code of codes) {
      for (const [k, v] of flatten(files[code])) expect(String(v).trim(), `${code}: ${k}`).not.toBe('')
    }
  })
})

describe('translation function', () => {
  const t = (lng: string) => i18n.getFixedT(lng)
  it('picks the right Ukrainian plural form', () => {
    expect(t('uk')('home.streak', { count: 1 })).toBe('день поспіль')
    expect(t('uk')('home.streak', { count: 3 })).toBe('дні поспіль')
    expect(t('uk')('home.streak', { count: 5 })).toBe('днів поспіль')
    expect(t('uk')('home.streak', { count: 21 })).toBe('день поспіль')
    expect(t('uk')('list.count', { count: 12 })).toBe('12 слів')
    expect(t('uk')('list.count', { count: 22 })).toBe('22 слова')
  })
  it('picks the right English plural form', () => {
    expect(t('en')('list.count', { count: 1 })).toBe('1 word')
    expect(t('en')('list.count', { count: 2 })).toBe('2 words')
  })
  it('interpolates values', () => {
    expect(t('en')('session.counter', { shown: 3, total: 10 })).toBe('3 of 10')
    expect(t('uk')('session.counter', { shown: 3, total: 10 })).toBe('3 з 10')
  })
  it('falls back to English for an unknown language', () => {
    expect(t('fr')('nav.home')).toBe('Home')
  })
})

describe('detectLocale', () => {
  it('maps browser languages to a supported locale', () => {
    expect(detectLocale(['uk-UA', 'en-US'])).toBe('uk')
    expect(detectLocale(['fr-FR', 'uk'])).toBe('uk')
    expect(detectLocale(['de'])).toBe(DEFAULT_LOCALE)
    expect(detectLocale([])).toBe(DEFAULT_LOCALE)
  })
})
