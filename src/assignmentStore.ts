import { toAssignment, type Assignment } from './domain/assignment'
import { keyOf } from './domain/wordlist'

export const ASSIGNMENT_KEY = 'vocab-assignment-v1'
/** Fired when data outside the React state changes, so it can be saved to the account. */
export const EXTRAS_EVENT = 'vocab-extras'

export interface ActiveAssignment extends Assignment {
  acceptedAt: number
  /** Set when the assignment came from the server; results are sent back there. */
  cloudId?: string
  /** Answers given in assignment practice, by lower-case English word. */
  results: Record<string, { ok: number; miss: number }>
}

export function loadAssignment(): ActiveAssignment | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(ASSIGNMENT_KEY) ?? 'null')
    const base = toAssignment(raw)
    if (!base) return null
    const { acceptedAt, results, cloudId } = raw as {
      acceptedAt?: unknown
      results?: unknown
      cloudId?: unknown
    }
    const clean: ActiveAssignment['results'] = {}
    if (typeof results === 'object' && results !== null) {
      for (const [k, v] of Object.entries(results as Record<string, { ok?: unknown; miss?: unknown }>)) {
        clean[k] = { ok: Number(v?.ok) || 0, miss: Number(v?.miss) || 0 }
      }
    }
    return {
      ...base,
      acceptedAt: Number(acceptedAt) || Date.now(),
      results: clean,
      ...(typeof cloudId === 'string' ? { cloudId } : {}),
    }
  } catch {
    return null
  }
}

function save(a: ActiveAssignment | null): void {
  try {
    if (a) localStorage.setItem(ASSIGNMENT_KEY, JSON.stringify(a))
    else localStorage.removeItem(ASSIGNMENT_KEY)
    window.dispatchEvent(new Event(EXTRAS_EVENT))
  } catch {
    /* storage unavailable */
  }
}

export const acceptAssignment = (
  a: Assignment,
  cloudId?: string,
  results: ActiveAssignment['results'] = {},
): void => save({ ...a, acceptedAt: Date.now(), results, ...(cloudId ? { cloudId } : {}) })

export const removeAssignment = (): void => save(null)

/** Stores one answer and returns the word's totals, plus the server id when there is one. */
export function recordAssignmentAnswer(en: string, ok: boolean) {
  const a = loadAssignment()
  if (!a) return null
  const key = keyOf(en)
  const prev = a.results[key] ?? { ok: 0, miss: 0 }
  const next = { ok: prev.ok + (ok ? 1 : 0), miss: prev.miss + (ok ? 0 : 1) }
  save({ ...a, results: { ...a.results, [key]: next } })
  // the server matches results by the words exactly as the teacher sent them
  return { ...next, cloudId: a.cloudId, word: a.words.find((w) => keyOf(w) === key) ?? en }
}
