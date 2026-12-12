import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { SheetError, csvUrls, fetchSheetCsv, parseCsv, parseSheetUrl, parseWordTable } from './sheet'

const ID = '1z197BJoYn-0hPC73cu7xNJLbMjJveqcI6B99Y3COFmo'

describe('parseSheetUrl', () => {
  it('reads the id and tab from an edit link', () => {
    expect(
      parseSheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit?gid=1957278808#gid=1957278808`),
    ).toEqual({
      id: ID,
      gid: '1957278808',
    })
  })
  it('reads the tab from the hash or the query, or leaves it empty', () => {
    expect(parseSheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=42`)?.gid).toBe('42')
    expect(parseSheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit?gid=7`)?.gid).toBe('7')
    expect(parseSheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit`)?.gid).toBeNull()
  })
  it('accepts a bare spreadsheet id', () => {
    expect(parseSheetUrl(ID)).toEqual({ id: ID, gid: null })
  })
  it('rejects other hosts, other products, plain http and junk', () => {
    expect(parseSheetUrl(`https://evil.example/spreadsheets/d/${ID}/edit`)).toBeNull()
    expect(parseSheetUrl(`https://docs.google.com/document/d/${ID}/edit`)).toBeNull()
    expect(parseSheetUrl(`http://docs.google.com/spreadsheets/d/${ID}/edit`)).toBeNull()
    expect(parseSheetUrl('hello world')).toBeNull()
    expect(parseSheetUrl('')).toBeNull()
  })
  it('builds the CSV addresses', () => {
    const [exportUrl, gvizUrl] = csvUrls({ id: ID, gid: '5' })
    expect(exportUrl).toBe(`https://docs.google.com/spreadsheets/d/${ID}/export?format=csv&gid=5`)
    expect(gvizUrl).toContain('/gviz/tq?tqx=out:csv&gid=5')
    expect(csvUrls({ id: ID, gid: null })[0]).not.toContain('gid')
  })
})

describe('parseCsv', () => {
  it('splits simple rows and handles CRLF', () => {
    expect(parseCsv('a,b\r\nc,d\r\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })
  it('handles quotes, escaped quotes, commas and newlines inside quotes', () => {
    expect(parseCsv('"a, b","say ""hi""","line1\nline2"')).toEqual([['a, b', 'say "hi"', 'line1\nline2']])
  })
  it('keeps empty fields and strips a BOM', () => {
    expect(parseCsv('﻿a,,c,')).toEqual([['a', '', 'c', '']])
  })
  it('does not treat a quote in the middle of a field as a quoted field', () => {
    expect(parseCsv('5" pipe,x')).toEqual([['5" pipe', 'x']])
  })
})

describe('parseWordTable', () => {
  it('maps the standard vocabulary columns', () => {
    const t = parseWordTable(
      parseCsv(
        'English,Український переклад,Learning,Learned,\nTall,високий,FALSE,TRUE,\nMess,безлад,FALSE,FALSE,',
      ),
    )
    expect(t.languages).toEqual(['uk'])
    expect(t.words.map((w) => w.word)).toEqual([
      { en: 'Tall', tr: { uk: 'високий' }, learned: true },
      { en: 'Mess', tr: { uk: 'безлад' }, learned: false },
    ])
  })
  it('finds several translation languages and optional dictionary columns', () => {
    const t = parseWordTable(
      parseCsv(
        'English,uk,Polish,IPA,Definition,Examples,Note\nTall,високий,wysoki,tɔːl,having great height,"He is tall.|A tall tree",Not "high"',
      ),
    )
    expect(t.languages).toEqual(['uk', 'pl'])
    expect(t.words[0].word.tr).toEqual({ uk: 'високий', pl: 'wysoki' })
    expect(t.words[0].entry).toEqual({
      ipa: '/tɔːl/',
      def: 'having great height',
      ex: ['He is tall.', 'A tall tree'],
      note: { en: 'Not "high"' },
    })
  })
  it('skips empty rows and rows without text or translation, and counts them', () => {
    const t = parseWordTable(parseCsv('English,uk\nTall,високий\n,\nOnlyEnglish,\n,тільки переклад'))
    expect(t.words).toHaveLength(1)
    expect(t.skipped).toBe(2)
  })
  it('is case-insensitive about headers', () => {
    expect(parseWordTable(parseCsv('ENGLISH,UKRAINIAN\nTall,високий')).words).toHaveLength(1)
  })
  it('fails with a clear code when columns are missing', () => {
    expect(() => parseWordTable(parseCsv('Name,Age\nA,1'))).toThrow(SheetError)
    expect(() => parseWordTable(parseCsv('English,Age\nA,1'))).toThrow(/bad-format/)
    expect(() => parseWordTable([])).toThrow(/empty/)
  })
})

describe('real sheet snapshot', () => {
  const csv = readFileSync(new URL('./__fixtures__/vocabulary-sheet.csv', import.meta.url), 'utf8')
  it('parses the whole vocabulary sheet', () => {
    const t = parseWordTable(parseCsv(csv))
    expect(t.languages).toEqual(['uk'])
    expect(t.words.length).toBeGreaterThanOrEqual(204)
    const loads = t.words.find((w) => w.word.en === 'Loads')
    expect(loads?.word.tr.uk).toBe('багато / безліч')
    expect(t.words.every((w) => w.word.en && w.word.tr.uk)).toBe(true)
  })
})

describe('fetchSheetCsv', () => {
  const ref = { id: ID, gid: null }
  const csvResponse = (body: string, type = 'text/csv; charset=utf-8', status = 200) =>
    new Response(body, { status, headers: { 'content-type': type } })

  it('returns the CSV text and asks without cookies', async () => {
    const fetchFn = vi.fn().mockResolvedValue(csvResponse('English,uk\nTall,високий'))
    expect(await fetchSheetCsv(ref, fetchFn)).toBe('English,uk\nTall,високий')
    expect(fetchFn).toHaveBeenCalledWith(expect.stringContaining('/export?format=csv'), {
      credentials: 'omit',
    })
  })
  it('falls back to the second address', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(csvResponse('English,uk\nTall,високий'))
    expect(await fetchSheetCsv(ref, fetchFn)).toContain('Tall')
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })
  it('reports a private sheet (HTML sign-in page or 403)', async () => {
    // a fresh Response per call: a body can be read only once
    const html = vi
      .fn()
      .mockImplementation(() => Promise.resolve(csvResponse('<!DOCTYPE html><html>', 'text/html')))
    await expect(fetchSheetCsv(ref, html)).rejects.toMatchObject({ code: 'not-public' })
    const forbidden = vi.fn().mockImplementation(() => Promise.resolve(csvResponse('', 'text/plain', 403)))
    await expect(fetchSheetCsv(ref, forbidden)).rejects.toMatchObject({ code: 'not-public' })
  })
  it('reports a network failure', async () => {
    const down = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(fetchSheetCsv(ref, down)).rejects.toMatchObject({ code: 'network' })
  })
})
