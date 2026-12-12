import CardItem from './components/CardItem'
import QuizItem from './components/QuizItem'
import WriteItem from './components/WriteItem'
import ClozeItem from './components/ClozeItem'
import { CLOZE_POOL } from './domain/cloze'
import type { PracticeConfig, PracticeMode } from './types'

/**
 * Single source of truth for the four practice modes (routes, menus, home list, shortcuts).
 * Titles come from the translations: practice.<mode>.title / practice.<mode>.text.
 * A shortcut is [keycap, label key]; keycaps starting with "keys." are translated.
 */
export const PRACTICE: PracticeConfig[] = [
  {
    mode: 'cards',
    icon: 'layers',
    color: 'blue',
    Item: CardItem,
    shortcuts: [
      ['keys.space', 'shortcut.flip'],
      ['←', 'shortcut.stillLearning'],
      ['→', 'shortcut.know'],
      ['S', 'shortcut.pronounce'],
    ],
  },
  {
    mode: 'quiz',
    icon: 'choice',
    color: 'green',
    Item: QuizItem,
    shortcuts: [
      ['1–4', 'shortcut.choose'],
      ['keys.enter', 'shortcut.nextWord'],
    ],
  },
  {
    mode: 'write',
    icon: 'edit',
    color: 'orange',
    Item: WriteItem,
    dirKey: 'writeDir',
    shortcuts: [['keys.enter', 'shortcut.checkNext']],
  },
  {
    mode: 'cloze',
    icon: 'gap',
    color: 'purple',
    Item: ClozeItem,
    pool: CLOZE_POOL,
    shortcuts: [['keys.enter', 'shortcut.checkNext']],
  },
]

export const PRACTICE_BY_MODE = Object.fromEntries(PRACTICE.map((p) => [p.mode, p])) as Record<
  PracticeMode,
  PracticeConfig
>

export const isPracticeMode = (v: unknown): v is PracticeMode =>
  typeof v === 'string' && v in PRACTICE_BY_MODE
