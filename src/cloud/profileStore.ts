import { ASSIGNMENT_KEY } from '../assignmentStore'
import { SHEET_URL_KEY, loadCustomWords, sanitizeCustom, saveCustomWords } from '../customWords'
import { DEFAULT_SET, sanitize } from '../domain/progress'
import { EMPTY_CUSTOM } from '../domain/wordlist'
import type { ProgressState } from '../types'
import { memByWord, type Profile } from './profile'
import { WORDS } from '../domain/words'

const BASE_KEY = 'vocab-cloud-base'

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const parse = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}

/** Data of this device. `blank` is used when another person signs in here: nothing is carried over. */
export function readLocalProfile(state: ProgressState, blank: boolean): Profile {
  if (blank) {
    return {
      set: { ...DEFAULT_SET },
      mem: {},
      log: {},
      words: { ...EMPTY_CUSTOM },
      assignment: null,
      sheetUrl: '',
    }
  }
  return {
    set: state.set,
    mem: memByWord(state.mem, WORDS),
    log: state.log,
    words: loadCustomWords(),
    assignment: parse(read(ASSIGNMENT_KEY)),
    sheetUrl: read(SHEET_URL_KEY) ?? '',
  }
}

/** Server documents are validated like any other outside data. */
export function readRemoteProfile(raw: unknown): Profile | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  const { set, log } = sanitize({ set: r.set, log: r.log })
  const mem: Profile['mem'] = {}
  if (typeof r.mem === 'object' && r.mem !== null) {
    for (const [word, text] of Object.entries(r.mem))
      if (typeof text === 'string') mem[word] = text.slice(0, 200)
  }
  return {
    set,
    mem,
    log,
    words: sanitizeCustom(r.words),
    assignment: r.assignment ?? null,
    sheetUrl: typeof r.sheetUrl === 'string' ? r.sheetUrl : '',
  }
}

export function writeLocalExtras(p: Profile): void {
  saveCustomWords(p.words)
  try {
    if (p.assignment) localStorage.setItem(ASSIGNMENT_KEY, JSON.stringify(p.assignment))
    else localStorage.removeItem(ASSIGNMENT_KEY)
    if (p.sheetUrl) localStorage.setItem(SHEET_URL_KEY, p.sheetUrl)
    else localStorage.removeItem(SHEET_URL_KEY)
  } catch {
    /* storage unavailable */
  }
}

/** The document as this device last synced it, per account (needed for the three-way merge). */
export function readBase(userId: string): Profile | null {
  const stored = parse(read(BASE_KEY)) as { userId?: string; profile?: unknown } | null
  return stored?.userId === userId ? readRemoteProfile(stored.profile) : null
}

export function saveBase(userId: string, profile: Profile): void {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify({ userId, profile }))
  } catch {
    /* storage unavailable */
  }
}
