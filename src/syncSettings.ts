export const SYNC_KEY = 'vocab-sync-v1'

export interface SyncSettings {
  url: string
  token: string
  last: { at: number; updated: number; unchanged: number; missing: number } | null
}

const EMPTY: SyncSettings = { url: '', token: '', last: null }

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function loadSyncSettings(): SyncSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return { ...EMPTY }
    const r = raw as Record<string, unknown>
    const last = r.last as Record<string, unknown> | null | undefined
    return {
      url: typeof r.url === 'string' ? r.url : '',
      token: typeof r.token === 'string' ? r.token : '',
      last:
        last && typeof last === 'object' && num(last.at) > 0
          ? {
              at: num(last.at),
              updated: num(last.updated),
              unchanged: num(last.unchanged),
              missing: num(last.missing),
            }
          : null,
    }
  } catch {
    return { ...EMPTY }
  }
}

export function saveSyncSettings(settings: SyncSettings): void {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(settings))
  } catch {
    /* storage unavailable */
  }
}
