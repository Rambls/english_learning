import { keyOf } from '../domain/wordlist'
import type { CustomWords, ParsedWord, ProgressState, Word } from '../types'

/** Account data besides card progress. Stored as one JSON document per user. */
export interface Profile {
  set: ProgressState['set']
  /** Associations by lower-case English word: word numbers can differ between devices. */
  mem: Record<string, string>
  log: ProgressState['log']
  words: CustomWords
  /** Raw stored assignment (validated when it is read). */
  assignment: unknown
  sheetUrl: string
}

/** JSON with sorted keys: the database does not keep key order, so plain stringify would differ. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (typeof v !== 'object' || v === null) return JSON.stringify(v) ?? 'null'
  const entries = Object.entries(v)
    .filter(([, x]) => x !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1))
  return `{${entries.map(([k, x]) => `${JSON.stringify(k)}:${stable(x)}`).join(',')}}`
}

export const same = (a: unknown, b: unknown) => stable(a) === stable(b)

/**
 * The word list is read at start-up, so different imported words need one restart.
 * `stored` must be what is on this device right now (not a blanked view of it), and `restartedFor`
 * what the previous restart was for: the same words never restart the app twice.
 */
export const needsRestart = (stored: CustomWords, wanted: CustomWords, restartedFor: string | null) =>
  !same(stored, wanted) && restartedFor !== stable(wanted)

export function memByWord(mem: ProgressState['mem'], words: readonly Word[]): Profile['mem'] {
  const out: Profile['mem'] = {}
  for (const [i, text] of Object.entries(mem)) {
    const word = words[Number(i)]
    if (word) out[keyOf(word.en)] = text
  }
  return out
}

export function memByIndex(mem: Profile['mem'], words: readonly Word[]): ProgressState['mem'] {
  const out: ProgressState['mem'] = {}
  words.forEach((word, i) => {
    const text = mem[keyOf(word.en)]
    if (text) out[i] = text
  })
  return out
}

/**
 * Three-way merge of one dictionary. `base` is what this device saw at its last sync:
 * a key changed here since then keeps the local value (including deletion), otherwise the account wins.
 */
function mergeMap<T>(
  base: Record<string, T> | undefined,
  local: Record<string, T>,
  remote: Record<string, T>,
): Record<string, T> {
  const out: Record<string, T> = {}
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const here = local[key]
    const changedHere = base ? !same(base[key], here) : remote[key] === undefined
    const value = changedHere ? here : remote[key]
    if (value !== undefined) out[key] = value
  }
  return out
}

const byWord = (list: ParsedWord[]) => Object.fromEntries(list.map((w) => [keyOf(w.word.en), w]))

export function mergeProfile(base: Profile | null, local: Profile, remote: Profile | null): Profile {
  if (!remote) return local
  const log: Profile['log'] = { ...remote.log }
  for (const [day, n] of Object.entries(local.log)) log[day] = Math.max(n, log[day] ?? 0)
  const pick = <T>(b: T | undefined, l: T, r: T): T => (base && !same(b, l) ? l : r)
  return {
    set: mergeMap<unknown>(
      base?.set as unknown as Record<string, unknown> | undefined,
      local.set as unknown as Record<string, unknown>,
      remote.set as unknown as Record<string, unknown>,
    ) as unknown as Profile['set'],
    mem: mergeMap(base?.mem, local.mem, remote.mem),
    log,
    words: {
      added: Object.values(
        mergeMap(
          base ? byWord(base.words.added) : undefined,
          byWord(local.words.added),
          byWord(remote.words.added),
        ),
      ),
      tr: mergeMap(base?.words.tr, local.words.tr, remote.words.tr),
    },
    assignment: pick(base?.assignment, local.assignment, remote.assignment ?? local.assignment),
    sheetUrl: pick(base?.sheetUrl, local.sheetUrl, remote.sheetUrl || local.sheetUrl),
  }
}
