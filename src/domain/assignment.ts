import type { Word } from '../types'
import { keyOf } from './wordlist'

export const MAX_ASSIGNED = 5
const MAX_NOTE = 200

/** Words a teacher picked. Words are identified by their English text, so lists on two devices can differ. */
export interface Assignment {
  words: string[]
  note: string
}

/** Cleans up any value into a valid assignment, or null when there are no words. */
export function toAssignment(raw: unknown): Assignment | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { words, note } = raw as { words?: unknown; note?: unknown }
  if (!Array.isArray(words)) return null
  const seen = new Set<string>()
  const clean: string[] = []
  for (const w of words) {
    if (typeof w !== 'string' || !w.trim() || seen.has(keyOf(w))) continue
    seen.add(keyOf(w))
    clean.push(w.trim().slice(0, 100))
  }
  if (!clean.length) return null
  return {
    words: clean.slice(0, MAX_ASSIGNED),
    note: typeof note === 'string' ? note.trim().slice(0, MAX_NOTE) : '',
  }
}

/** URL-safe code (base64 of UTF-8 JSON) that the teacher sends to the student. */
export function encodeAssignment(a: Assignment): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ words: a.words, note: a.note }))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** Accepts a bare code or a whole link ending in #/assignment/<code>. */
export function decodeAssignment(input: string): Assignment | null {
  const code = input.trim().split('#/assignment/').pop() ?? ''
  if (!/^[A-Za-z0-9_-]{8,4000}$/.test(code)) return null
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    return toAssignment(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}

/** Finds the assigned words in the local list; words the student does not have are returned as `missing`. */
export function resolveWords(list: readonly Word[], names: readonly string[]) {
  const index = new Map(list.map((w, i) => [keyOf(w.en), i]))
  const found: number[] = []
  const missing: string[] = []
  for (const name of names) {
    const i = index.get(keyOf(name))
    if (i === undefined) missing.push(name)
    else found.push(i)
  }
  return { found, missing }
}
