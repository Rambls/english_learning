import CardItem from './components/CardItem'
import QuizItem from './components/QuizItem'
import WriteItem from './components/WriteItem'
import ClozeItem from './components/ClozeItem'
import { CLOZE_POOL } from './domain/cloze'
import type { PracticeConfig, PracticeMode } from './types'

/** Card backgrounds on Home (Unsplash). */
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=600&q=70&auto=format&fit=crop`

/**
 * Single source of truth for the four practice modes (routes, menus, home list, shortcuts).
 * Titles come from the translations: practice.<mode>.title / practice.<mode>.text.
 * A shortcut is [keycap, label key]; keycaps starting with "keys." are translated.
 */
export const PRACTICE: PracticeConfig[] = [
  {
    mode: 'cards',
    image: photo('1456513080510-7bf3a84b82f8'),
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
    image: photo('1434030216411-0b793f4b4173'),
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
    image: photo('1455390582262-044cdead277a'),
    icon: 'edit',
    color: 'orange',
    Item: WriteItem,
    dirKey: 'writeDir',
    shortcuts: [['keys.enter', 'shortcut.checkNext']],
  },
  {
    mode: 'cloze',
    image: photo('1481627834876-b7833e8f5570'),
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
