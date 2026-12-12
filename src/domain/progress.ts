import { WORDS, TRANSLATION_LANGS } from './words'
import { isLocale } from '../locales'
import type { Action, Card, Dir, ProgressState, Settings, Stats, Status, Word } from '../types'

export const DAY = 864e5
/** Days until the next review for each Leitner box (0..5). */
export const INTERVALS = [0, 1, 3, 7, 14, 30]
export const LEARNED_BOX = 3

/**
 * dir / writeDir: which side is shown as the question.
 *   'en'     English word  -> translation
 *   'native' translation   -> English word
 * locale: interface language. learnLang: language of the translations being learned.
 */
export const DEFAULT_SET: Settings = {
  locale: 'en',
  learnLang: TRANSLATION_LANGS[0] ?? 'uk',
  dir: 'en',
  writeDir: 'native',
  size: 10,
  goal: 20,
  auto: false,
  fontScale: 100,
  motion: 'auto',
  contrast: false,
}

const SIZES = [10, 20, 30]
const GOALS = [10, 20, 50]
const FONT_SCALES = [100, 115, 130]
const DIRS: Dir[] = ['en', 'native']
const MOTIONS: Settings['motion'][] = ['auto', 'reduce']

export const dayKey = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const statusOf = (card: Card | undefined): Status =>
  !card ? 'new' : card.b >= LEARNED_BOX ? 'learned' : 'learning'

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Returns `value` when it is one of `allowed`, otherwise `fallback`. */
function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

/** Makes untrusted data (localStorage, imported file) safe to use. */
export function sanitize(raw: unknown, total: number = WORDS.length): ProgressState {
  const src = isRecord(raw) ? raw : {}

  const cards: Record<number, Card> = {}
  for (const [k, c] of Object.entries(isRecord(src.cards) ? src.cards : {})) {
    const idx = Number(k)
    if (!Number.isInteger(idx) || idx < 0 || idx >= total) continue
    if (!isRecord(c) || !isNum(c.b) || c.b < 0 || c.b >= INTERVALS.length || !isNum(c.d)) continue
    cards[idx] = { b: Math.floor(c.b), d: c.d, w: isNum(c.w) && c.w >= 0 ? Math.floor(c.w) : 0 }
    if (isNum(c.u)) cards[idx].u = c.u
  }

  const log: Record<string, number> = {}
  for (const [k, v] of Object.entries(isRecord(src.log) ? src.log : {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isNum(v) && v >= 0) log[k] = Math.floor(v)
  }

  const mem: Record<number, string> = {}
  for (const [k, v] of Object.entries(isRecord(src.mem) ? src.mem : {})) {
    const idx = Number(k)
    if (Number.isInteger(idx) && idx >= 0 && idx < total && typeof v === 'string' && v.trim()) {
      mem[idx] = v.trim().slice(0, 200)
    }
  }

  const s: Record<string, unknown> = { ...(isRecord(src.set) ? src.set : {}) }
  // older saves used 'uk' for "the translation side"
  for (const k of ['dir', 'writeDir']) if (s[k] === 'uk') s[k] = 'native'
  const set: Settings = {
    locale: isLocale(s.locale) ? s.locale : DEFAULT_SET.locale,
    learnLang: pick(s.learnLang, TRANSLATION_LANGS, DEFAULT_SET.learnLang),
    dir: pick(s.dir, DIRS, DEFAULT_SET.dir),
    writeDir: pick(s.writeDir, DIRS, DEFAULT_SET.writeDir),
    size: pick(s.size, SIZES, DEFAULT_SET.size),
    goal: pick(s.goal, GOALS, DEFAULT_SET.goal),
    auto: typeof s.auto === 'boolean' ? s.auto : DEFAULT_SET.auto,
    fontScale: pick(s.fontScale, FONT_SCALES, DEFAULT_SET.fontScale),
    motion: pick(s.motion, MOTIONS, DEFAULT_SET.motion),
    contrast: typeof s.contrast === 'boolean' ? s.contrast : DEFAULT_SET.contrast,
  }
  return { cards, log, mem, set }
}

/** Initial state when nothing is saved yet: use the Excel "Learned" flags (or the v1 save). */
export function migrate(
  words: Word[],
  legacy: Record<number, unknown> | null,
  now: number = Date.now(),
): ProgressState {
  const cards: Record<number, Card> = {}
  words.forEach((w, i) => {
    const known = legacy ? legacy[i] : w.learned
    if (known) cards[i] = { b: LEARNED_BOX, d: now + 7 * DAY, w: 0 }
  })
  return { cards, log: {}, mem: {}, set: { ...DEFAULT_SET } }
}

/** Box after an answer. A "strong" correct answer on a new word (card flip "I know it") jumps to Learned. */
export function nextBox(prev: Pick<Card, 'b'> | undefined, ok: boolean, strong: boolean): number {
  if (!ok) return 0
  if (!prev) return strong ? LEARNED_BOX : 2
  return Math.min(INTERVALS.length - 1, prev.b + 1)
}

/** Pure reducer: the current time travels inside the action. */
export function reducer(s: ProgressState, a: Action): ProgressState {
  switch (a.type) {
    case 'answer': {
      const prev = s.cards[a.i]
      const b = nextBox(prev, a.ok, a.strong)
      const card: Card = { b, d: a.now + INTERVALS[b] * DAY, w: (prev?.w || 0) + (a.ok ? 0 : 1), u: a.now }
      const k = dayKey(new Date(a.now))
      return { ...s, cards: { ...s.cards, [a.i]: card }, log: { ...s.log, [k]: (s.log[k] || 0) + 1 } }
    }
    case 'setLearned': {
      const cards = { ...s.cards }
      if (a.value) cards[a.i] = { b: LEARNED_BOX, d: a.now + 7 * DAY, w: cards[a.i]?.w || 0, u: a.now }
      else delete cards[a.i]
      return { ...s, cards }
    }
    case 'set':
      return { ...s, set: sanitize({ set: { ...s.set, ...a.patch } }).set }
    case 'mem': {
      const mem = { ...s.mem }
      if (a.text.trim()) mem[a.i] = a.text.trim().slice(0, 200)
      else delete mem[a.i]
      return { ...s, mem }
    }
    case 'replaceCards':
      return { ...s, cards: a.cards }
    case 'applyProfile':
      // data from the server is untrusted like any other: validate it, keep the cards
      return { ...sanitize({ set: a.set, mem: a.mem, log: a.log }), cards: s.cards }
    case 'import':
      return sanitize(a.data)
    case 'reset':
      return { cards: {}, log: {}, mem: {}, set: s.set }
  }
}

export function computeStats(
  state: ProgressState,
  total: number = WORDS.length,
  now: number = Date.now(),
): Stats {
  let learned = 0
  let learning = 0
  let due = 0
  for (const c of Object.values(state.cards)) {
    if (c.b >= LEARNED_BOX) learned++
    else learning++
    if (c.d <= now) due++
  }
  const today = state.log[dayKey(new Date(now))] || 0
  let streak = 0
  const d = new Date(now)
  if (!state.log[dayKey(d)]) d.setDate(d.getDate() - 1)
  while (state.log[dayKey(d)]) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return { total, learned, learning, fresh: total - learned - learning, due, today, streak }
}
