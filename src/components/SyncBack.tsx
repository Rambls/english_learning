import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS } from '../domain/words'
import {
  SyncError,
  buildSyncRows,
  generateToken,
  pingScript,
  pushProgress,
  toCsv,
  toTsv,
} from '../domain/sync'
import type { SyncErrorCode, SyncResult } from '../domain/sync'
import { parseSheetUrl } from '../domain/sheet'
import { SHEET_URL_KEY } from '../customWords'
import { loadSyncSettings, saveSyncSettings } from '../syncSettings'
import { copyText, downloadText } from '../lib/clipboard'
import { useApp } from '../store'
import appsScript from '../lib/apps-script/Code.gs?raw'
import Icon from './Icon'

type Note = { kind: 'ok'; text: string } | { kind: 'error'; code: SyncErrorCode } | null

/** Tab id of the sheet that was imported, so the script updates the same tab. */
function importedGid(): string | null {
  try {
    return parseSheetUrl(localStorage.getItem(SHEET_URL_KEY) ?? '')?.gid ?? null
  } catch {
    return null
  }
}

/** Settings block: write Learning / Learned back to the Google Sheet (via the user's Apps Script) or export it. */
export default function SyncBack() {
  const { t, i18n } = useTranslation()
  const { state } = useApp()
  const [saved, setSaved] = useState(loadSyncSettings)
  const [busy, setBusy] = useState<'test' | 'send' | null>(null)
  const [note, setNote] = useState<Note>(null)
  const [result, setResult] = useState<SyncResult | null>(null)
  const [copied, setCopied] = useState<'script' | 'table' | null>(null)

  const update = (patch: Partial<typeof saved>) => {
    const next = { ...saved, ...patch }
    setSaved(next)
    saveSyncSettings(next)
  }
  const fail = (e: unknown) => setNote({ kind: 'error', code: e instanceof SyncError ? e.code : 'network' })

  const test = async () => {
    setBusy('test')
    setNote(null)
    setResult(null)
    try {
      await pingScript(saved.url)
      setNote({ kind: 'ok', text: t('sync.testOk') })
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  const send = async () => {
    setBusy('send')
    setNote(null)
    setResult(null)
    try {
      const res = await pushProgress(
        { url: saved.url, token: saved.token, gid: importedGid() },
        buildSyncRows(WORDS, state.cards),
      )
      setResult(res)
      update({
        last: { at: Date.now(), updated: res.updated, unchanged: res.unchanged, missing: res.missing.length },
      })
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  const flash = (what: 'script' | 'table') => {
    setCopied(what)
    window.setTimeout(() => setCopied(null), 2500)
  }

  const when = (at: number) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(at)

  return (
    <section aria-labelledby="h-sync" className="span2">
      <h2 id="h-sync" className="group-h">
        {t('sync.title')}
      </h2>
      <div className="card sheet">
        <p className="muted small-note">{t('sync.intro')}</p>

        <details className="sync-setup">
          <summary>{t('sync.setup')}</summary>
          <ol>
            <li>{t('sync.step1')}</li>
            <li>{t('sync.step2')}</li>
            <li>{t('sync.step3')}</li>
            <li>{t('sync.step4')}</li>
          </ol>
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
            <button
              className="btn small"
              onClick={async () => {
                if (await copyText(appsScript)) flash('script')
              }}
            >
              <Icon name="check" size={16} /> {copied === 'script' ? t('sync.copied') : t('sync.copyScript')}
            </button>
            <button className="btn small" onClick={() => update({ token: generateToken() })}>
              {t('sync.generate')}
            </button>
          </div>
          <pre className="sync-code" tabIndex={0} aria-label="Apps Script" lang="en">
            {appsScript}
          </pre>
        </details>

        <div className="sheet-form">
          <label className="sr-only" htmlFor="sync-url">
            {t('sync.urlLabel')}
          </label>
          <input
            id="sync-url"
            className="input"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={t('sync.urlPlaceholder')}
            value={saved.url}
            onChange={(e) => update({ url: e.target.value })}
          />
          <label className="sr-only" htmlFor="sync-token">
            {t('sync.tokenLabel')}
          </label>
          <input
            id="sync-token"
            className="input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder={t('sync.tokenPlaceholder')}
            value={saved.token}
            onChange={(e) => update({ token: e.target.value })}
          />
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
            <button className="btn" onClick={() => void test()} disabled={busy !== null}>
              {busy === 'test' ? t('sync.testing') : t('sync.test')}
            </button>
            <button className="btn primary" onClick={() => void send()} disabled={busy !== null}>
              <Icon name="upload" size={18} /> {busy === 'send' ? t('sync.sending') : t('sync.send')}
            </button>
          </div>
        </div>

        <div role="status" aria-live="polite">
          {note?.kind === 'ok' && (
            <p className="ok-t">
              <Icon name="check" size={18} /> {note.text}
            </p>
          )}
          {result && (
            <>
              <p className="ok-t">
                <Icon name="check" size={18} />{' '}
                {t('sync.sent', { count: result.updated, unchanged: result.unchanged })}
              </p>
              {result.missing.length > 0 && (
                <p className="muted small-note">{t('sync.missing', { count: result.missing.length })}</p>
              )}
            </>
          )}
        </div>
        <div role="alert">
          {note?.kind === 'error' && <p className="bad-t">{t(`sync.errors.${note.code}`)}</p>}
        </div>
        {saved.last && <p className="muted small-note">{t('sync.last', { when: when(saved.last.at) })}</p>}
        <p className="muted small-note">{t('sync.security')}</p>

        <div className="sync-fallback">
          <p className="small-note">{t('sync.noSetup')}</p>
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
            <button
              className="btn small"
              onClick={async () => {
                if (await copyText(toTsv(buildSyncRows(WORDS, state.cards)))) flash('table')
              }}
            >
              {copied === 'table' ? t('sync.copiedTable') : t('sync.copyTable')}
            </button>
            <button
              className="btn small"
              onClick={() =>
                downloadText('vocabulary-progress.csv', toCsv(buildSyncRows(WORDS, state.cards)))
              }
            >
              <Icon name="download" size={16} /> {t('sync.downloadCsv')}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
