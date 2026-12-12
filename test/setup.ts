// Tests use the seed files as the word list; the app itself loads it from the database.
import words from '../supabase/seed/words.json'
import dict from '../supabase/seed/dict.json'
import { rebuildCloze } from '../src/domain/cloze'
import { setWordList, type WordRow } from '../src/domain/words'

const rows: WordRow[] = words.map((w, position) => {
  const d = dict[position] as { ipa: string; def: string; ex: string[]; note?: WordRow['note'] }
  return { position, en: w.en, tr: w.tr, ipa: d.ipa, def: d.def, ex: d.ex, note: d.note ?? null }
})

setWordList(rows)
rebuildCloze()
