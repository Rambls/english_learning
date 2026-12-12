import { loadCustomWords } from '../customWords'
import { rebuildCloze } from '../domain/cloze'
import { setWordList, type WordRow } from '../domain/words'
import { db } from './client'

/** Offline copy for a signed-in user; removed on sign-out. */
const CACHE_KEY = 'vocab-catalog-v1'

export function clearWordCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY)
  } catch {
    /* storage unavailable */
  }
}

function readCache(): WordRow[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')
    return Array.isArray(rows) ? (rows as WordRow[]) : []
  } catch {
    return []
  }
}

async function fetchCatalog(): Promise<WordRow[]> {
  const { data, error } = await db()
    .from('words')
    .select('position,en,tr,ipa,def,ex,note')
    .order('position')
    .limit(5000)
  if (error) throw new Error(error.message)
  return data as WordRow[]
}

/** 'empty': the database has no words (migration not applied). Throws when offline without a copy. */
export async function loadCatalog(): Promise<'ok' | 'empty'> {
  let rows: WordRow[]
  try {
    rows = await fetchCatalog()
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(rows))
    } catch {
      /* no offline copy */
    }
  } catch (e) {
    rows = readCache()
    if (!rows.length) throw e
  }
  if (!rows.length) return 'empty'
  setWordList(rows, loadCustomWords())
  rebuildCloze()
  return 'ok'
}
