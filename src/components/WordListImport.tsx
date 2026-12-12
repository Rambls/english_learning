import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BUILT_IN_COUNT, CUSTOM_COUNT, WORDS } from '../domain/words'
import { SheetError, fetchSheetCsv, parseCsv, parseSheetUrl, parseWordTable } from '../domain/sheet'
import { EMPTY_CUSTOM, applyPlan, planImport } from '../domain/wordlist'
import { SHEET_URL_KEY, loadCustomWords, saveCustomWords } from '../customWords'
import { languageName } from '../lib/intl'
import type { ImportPlan, SheetErrorCode } from '../types'
import Icon from './Icon'

type Phase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; plan: ImportPlan; languages: string[]; skipped: number }
  | { kind: 'error'; code: SheetErrorCode }

const PREVIEW_LIMIT = 8

function savedUrl(): string {
  try {
    return localStorage.getItem(SHEET_URL_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Settings block: load words from a public Google Sheet, review the changes, then apply them. */
export default function WordListImport() {
  const { t, i18n } = useTranslation()
  const [url, setUrl] = useState(savedUrl)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })

  const check = async () => {
    const ref = parseSheetUrl(url)
    if (!ref) {
      setPhase({ kind: 'error', code: 'invalid-url' })
      return
    }
    try {
      localStorage.setItem(SHEET_URL_KEY, url.trim())
    } catch {
      /* ignore */
    }
    setPhase({ kind: 'loading' })
    try {
      const table = parseWordTable(parseCsv(await fetchSheetCsv(ref)))
      setPhase({
        kind: 'ready',
        plan: planImport(WORDS, table.words),
        languages: table.languages,
        skipped: table.skipped,
      })
    } catch (e) {
      setPhase({ kind: 'error', code: e instanceof SheetError ? e.code : 'network' })
    }
  }

  const apply = (plan: ImportPlan) => {
    saveCustomWords(applyPlan(loadCustomWords(), plan))
    window.location.reload() // the word list is read once at start-up
  }

  const removeImported = () => {
    if (!confirm(t('wordlist.confirmReset'))) return
    saveCustomWords(EMPTY_CUSTOM)
    window.location.reload()
  }

  return (
    <section aria-labelledby="h-words" className="span2">
      <h2 id="h-words" className="group-h">
        {t('wordlist.title')}
      </h2>
      <div className="card sheet">
        <p className="muted small-note">{t('wordlist.intro')}</p>
        <p className="small-note">
          {t('wordlist.current', { builtIn: BUILT_IN_COUNT, custom: CUSTOM_COUNT })}
        </p>

        <form
          className="sheet-form"
          onSubmit={(e) => {
            e.preventDefault()
            void check()
          }}
        >
          <label className="sr-only" htmlFor="sheet-url">
            {t('wordlist.urlLabel')}
          </label>
          <input
            id="sheet-url"
            className="input"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={t('wordlist.urlPlaceholder')}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn primary" type="submit" disabled={phase.kind === 'loading'}>
            <Icon name="download" size={18} />{' '}
            {phase.kind === 'loading' ? t('wordlist.checking') : t('wordlist.check')}
          </button>
        </form>

        <div role="status" aria-live="polite">
          {phase.kind === 'ready' && <Preview phase={phase} onApply={apply} lang={i18n.language} />}
        </div>
        <div role="alert">
          {phase.kind === 'error' && <p className="bad-t">{t(`wordlist.errors.${phase.code}`)}</p>}
        </div>

        {CUSTOM_COUNT > 0 && (
          <button className="btn danger small" onClick={removeImported}>
            {t('wordlist.reset')}
          </button>
        )}
      </div>
    </section>
  )
}

function Preview({
  phase,
  onApply,
  lang,
}: {
  phase: Extract<Phase, { kind: 'ready' }>
  onApply: (plan: ImportPlan) => void
  lang: string
}) {
  const { t } = useTranslation()
  const { plan, languages, skipped } = phase
  const changes = plan.added.length + plan.updated.length
  const shown = plan.added.slice(0, PREVIEW_LIMIT)
  return (
    <div className="sheet-preview">
      <p>
        <b>{t('wordlist.found', { count: plan.total })}</b>
      </p>
      <p className="muted small-note">
        {t('wordlist.summary', {
          added: plan.added.length,
          updated: plan.updated.length,
          same: plan.unchanged,
        })}
      </p>
      <p className="muted small-note">
        {t('wordlist.languages', { list: languages.map((code) => languageName(code, lang)).join(', ') })}
      </p>
      {skipped > 0 && <p className="muted small-note">{t('wordlist.skipped', { count: skipped })}</p>}
      {plan.duplicates > 0 && (
        <p className="muted small-note">{t('wordlist.duplicates', { count: plan.duplicates })}</p>
      )}

      {shown.length > 0 && (
        <>
          <h3 className="h-sm">{t('wordlist.newWords')}</h3>
          <ul className="sheet-new">
            {shown.map(({ word }) => (
              <li key={word.en}>
                <b lang="en">{word.en}</b> <span className="muted">{Object.values(word.tr)[0]}</span>
              </li>
            ))}
          </ul>
          {plan.added.length > shown.length && (
            <p className="muted small-note">
              {t('wordlist.more', { count: plan.added.length - shown.length })}
            </p>
          )}
        </>
      )}

      {changes === 0 ? (
        <p className="ok-t">
          <Icon name="check" size={18} /> {t('wordlist.nothing')}
        </p>
      ) : (
        <>
          <button className="btn success wide" onClick={() => onApply(plan)}>
            <Icon name="check" size={18} />{' '}
            {plan.added.length > 0 ? t('wordlist.import', { count: plan.added.length }) : t('wordlist.apply')}
          </button>
          <p className="muted small-note">{t('wordlist.reloadNote')}</p>
        </>
      )}
    </div>
  )
}
