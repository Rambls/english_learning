import { LEARNED_BOX } from './progress'
import type { Card, Word } from '../types'

/** One word's progress as written back to the sheet. */
export interface SyncRow {
  en: string
  learning: boolean
  learned: boolean
}

/** Learned = reached the "learned" box; Learning = started but not learned yet; new words are neither. */
export function buildSyncRows(words: readonly Word[], cards: Record<number, Card>): SyncRow[] {
  return words.map((w, i) => {
    const card = cards[i]
    return { en: w.en, learning: !!card && card.b < LEARNED_BOX, learned: !!card && card.b >= LEARNED_BOX }
  })
}

const flag = (v: boolean) => (v ? 'TRUE' : 'FALSE')

/** Tab-separated table: pastes straight into a spreadsheet. */
export const toTsv = (rows: readonly SyncRow[]): string =>
  [
    'English\tLearning\tLearned',
    ...rows.map((r) => `${r.en.replace(/[\t\r\n]+/g, ' ')}\t${flag(r.learning)}\t${flag(r.learned)}`),
  ].join('\n')

const csvCell = (s: string): string => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

export const toCsv = (rows: readonly SyncRow[]): string =>
  [
    'English,Learning,Learned',
    ...rows.map((r) => `${csvCell(r.en)},${flag(r.learning)},${flag(r.learned)}`),
  ].join('\n')

export type SyncErrorCode =
  | 'invalid-url'
  | 'no-token'
  | 'unauthorized'
  | 'network'
  | 'bad-response'
  | 'columns-not-found'
  | 'sheet-not-found'
  | 'empty'
  | 'server'

export class SyncError extends Error {
  readonly code: SyncErrorCode
  constructor(code: SyncErrorCode) {
    super(code)
    this.name = 'SyncError'
    this.code = code
  }
}

export interface SyncResult {
  updated: number
  unchanged: number
  missing: string[]
}

/** Only Apps Script web apps are accepted: https://script.google.com/macros/s/<id>/exec */
export function parseScriptUrl(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') return null
  if (!/^\/(?:a\/macros\/[^/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)) return null
  return `${url.origin}${url.pathname}`
}

/** Random secret for the script property SYNC_TOKEN. */
export function generateToken(bytes = 24): string {
  const data = new Uint8Array(bytes)
  crypto.getRandomValues(data)
  return Array.from(data, (b) => b.toString(16).padStart(2, '0')).join('')
}

type FetchFn = typeof fetch
const defaultFetch: FetchFn = (...args) => fetch(...args)

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json()
    if (typeof data === 'object' && data !== null && !Array.isArray(data))
      return data as Record<string, unknown>
  } catch {
    /* not JSON: for example the Google sign-in page */
  }
  throw new SyncError('bad-response')
}

/** Checks that the address is a working sync script. Sends nothing from the app. */
export async function pingScript(rawUrl: string, fetchFn: FetchFn = defaultFetch): Promise<void> {
  const url = parseScriptUrl(rawUrl)
  if (!url) throw new SyncError('invalid-url')
  let res: Response
  try {
    res = await fetchFn(url, { credentials: 'omit' })
  } catch {
    throw new SyncError('network')
  }
  const data = await readJson(res)
  if (data.ok !== true || data.service !== 'vocabulary-sync') throw new SyncError('bad-response')
}

const KNOWN_ERRORS: SyncErrorCode[] = [
  'unauthorized',
  'columns-not-found',
  'sheet-not-found',
  'empty',
  'server',
]

/**
 * Sends progress to the script. The body is plain text (JSON inside) so the browser makes a "simple"
 * request without a CORS preflight, which Apps Script cannot answer.
 */
export async function pushProgress(
  config: { url: string; token: string; gid: string | null },
  rows: readonly SyncRow[],
  fetchFn: FetchFn = defaultFetch,
): Promise<SyncResult> {
  const url = parseScriptUrl(config.url)
  if (!url) throw new SyncError('invalid-url')
  if (!config.token.trim()) throw new SyncError('no-token')
  let res: Response
  try {
    res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ version: 1, token: config.token.trim(), gid: config.gid, rows }),
      redirect: 'follow',
      credentials: 'omit',
    })
  } catch {
    throw new SyncError('network')
  }
  const data = await readJson(res)
  if (data.ok !== true) {
    const code = KNOWN_ERRORS.find((c) => c === data.error)
    throw new SyncError(code ?? 'bad-response')
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  return {
    updated: num(data.updated),
    unchanged: num(data.unchanged),
    missing: Array.isArray(data.missing)
      ? data.missing.filter((m): m is string => typeof m === 'string')
      : [],
  }
}
