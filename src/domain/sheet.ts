import type { DictEntry, ParsedTable, ParsedWord, SheetErrorCode } from '../types'

export class SheetError extends Error {
  readonly code: SheetErrorCode
  constructor(code: SheetErrorCode, message = code) {
    super(message)
    this.name = 'SheetError'
    this.code = code
  }
}

export interface SheetRef {
  id: string
  /** Tab id from "#gid=…" / "?gid=…", or null for the first tab. */
  gid: string | null
}

/**
 * Reads a Google Sheets link (edit / view / share URL) or a bare spreadsheet id.
 * Only docs.google.com spreadsheets are accepted, so the app never fetches arbitrary addresses.
 */
export function parseSheetUrl(input: string): SheetRef | null {
  const text = input.trim()
  if (!text) return null
  if (/^[A-Za-z0-9_-]{25,}$/.test(text)) return { id: text, gid: null }
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') return null
  const m = url.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)
  if (!m) return null
  const gid = url.searchParams.get('gid') ?? url.hash.match(/gid=(\d+)/)?.[1] ?? null
  return { id: m[1], gid: gid && /^\d+$/.test(gid) ? gid : null }
}

/** CSV download addresses to try, in order. Both allow reading from a browser for public sheets. */
export function csvUrls({ id, gid }: SheetRef): string[] {
  const g = gid ? `&gid=${gid}` : ''
  return [
    `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${g}`,
    `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${g}`,
  ]
}

/** RFC 4180 CSV: quoted fields, escaped quotes, newlines inside quotes, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text // strip a byte-order mark
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/** Header text (lower case) -> translation language code. A bare two-letter code also works: "uk", "pl". */
const LANGUAGE_HEADERS: Record<string, string> = {
  'український переклад': 'uk',
  переклад: 'uk',
  ukrainian: 'uk',
  українська: 'uk',
  polish: 'pl',
  polski: 'pl',
  'polski przekład': 'pl',
  russian: 'ru',
  русский: 'ru',
  'русский перевод': 'ru',
  german: 'de',
  deutsch: 'de',
  spanish: 'es',
  español: 'es',
  french: 'fr',
  français: 'fr',
}

const ENGLISH_HEADERS = ['english', 'en', 'word']
const IPA_HEADERS = ['ipa', 'transcription', 'pronunciation']
const DEF_HEADERS = ['definition', 'def', 'meaning']
const EXAMPLE_HEADERS = ['example', 'examples']
const NOTE_HEADERS = ['note', 'notes']
const LEARNED_HEADERS = ['learned']

function languageOf(header: string): string | null {
  if (header in LANGUAGE_HEADERS) return LANGUAGE_HEADERS[header]
  const m = header.match(/^(?:tr[:_-])?([a-z]{2})$/)
  return m && m[1] !== 'en' ? m[1] : null
}

const isTrue = (v: string | undefined): boolean => /^(true|1|yes|y|x|✓)$/i.test((v ?? '').trim())
const cell = (row: string[], col: number): string => (col >= 0 ? (row[col] ?? '').trim() : '')

/**
 * Turns table rows into words. The first row is the header; columns are found by name:
 *   English | <translation column(s)> | optional: IPA, Definition, Example(s), Note | Learned
 * Rows without English text or without any translation are skipped.
 */
export function parseWordTable(rows: string[][]): ParsedTable {
  if (rows.length === 0) throw new SheetError('empty')
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const find = (names: string[]) => header.findIndex((h) => names.includes(h))
  const enCol = find(ENGLISH_HEADERS)
  const langCols: Array<[number, string]> = []
  header.forEach((h, i) => {
    const code = i === enCol ? null : languageOf(h)
    if (code && !langCols.some(([, c]) => c === code)) langCols.push([i, code])
  })
  if (enCol < 0 || langCols.length === 0) throw new SheetError('bad-format')

  const ipaCol = find(IPA_HEADERS)
  const defCol = find(DEF_HEADERS)
  const exCol = find(EXAMPLE_HEADERS)
  const noteCol = find(NOTE_HEADERS)
  const learnedCol = find(LEARNED_HEADERS)

  const words: ParsedWord[] = []
  let skipped = 0
  for (const row of rows.slice(1)) {
    if (row.every((c) => c.trim() === '')) continue
    const en = cell(row, enCol)
    const tr: Record<string, string> = {}
    for (const [col, code] of langCols) {
      const v = cell(row, col)
      if (v) tr[code] = v
    }
    if (!en || Object.keys(tr).length === 0) {
      skipped++
      continue
    }
    const parsed: ParsedWord = { word: { en, tr, learned: isTrue(row[learnedCol]) } }

    const ipa = cell(row, ipaCol)
    const def = cell(row, defCol)
    const ex = cell(row, exCol)
      .split(/\r?\n|\s*\|\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
    const note = cell(row, noteCol)
    if (ipa || def || ex.length) {
      const entry: DictEntry = {
        ipa: ipa && !ipa.startsWith('/') ? `/${ipa}/` : ipa,
        def,
        ex,
        ...(note ? { note: { en: note } } : {}),
      }
      parsed.entry = entry
    }
    words.push(parsed)
  }
  return { words, languages: langCols.map(([, c]) => c), skipped }
}

/** Downloads a public sheet as CSV text. `fetchFn` is injectable for tests. */
export async function fetchSheetCsv(
  ref: SheetRef,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): Promise<string> {
  let lastError: SheetError = new SheetError('network')
  for (const url of csvUrls(ref)) {
    let res: Response
    try {
      res = await fetchFn(url, { credentials: 'omit' })
    } catch {
      lastError = new SheetError('network')
      continue
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      lastError = new SheetError('not-public')
      continue
    }
    if (!res.ok) {
      lastError = new SheetError('network')
      continue
    }
    const text = await res.text()
    // A sheet that is not shared answers with an HTML sign-in page instead of CSV
    if ((res.headers.get('content-type') ?? '').includes('html') || /^\s*<(!doctype|html)/i.test(text)) {
      lastError = new SheetError('not-public')
      continue
    }
    return text
  }
  throw lastError
}
