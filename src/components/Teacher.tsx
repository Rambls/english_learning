import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { norm } from '../domain/srs'
import { MAX_ASSIGNED, encodeAssignment } from '../domain/assignment'
import { acceptAssignment } from '../assignmentStore'
import { copyText } from '../lib/clipboard'
import { useApp, statusOf } from '../store'
import Icon from './Icon'
import SendToStudent from './SendToStudent'

const SHOWN = 40

/** Teacher page: pick up to five words, then send the student a code or a link. */
export default function Teacher() {
  const { t } = useTranslation()
  const { state, lang } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  const matches = useMemo(() => {
    const needle = norm(query)
    return WORDS.map((w, i) => ({ w, i })).filter(
      ({ w }) => !needle || norm(w.en).includes(needle) || norm(nativeOf(w, lang)).includes(needle),
    )
  }, [query, lang])

  const full = picked.length >= MAX_ASSIGNED
  const toggle = (i: number) =>
    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length >= MAX_ASSIGNED ? p : [...p, i]))

  const assignment = { words: picked.map((i) => WORDS[i].en), note: note.trim() }
  const code = picked.length ? encodeAssignment(assignment) : ''
  const link = code ? `${window.location.origin}${window.location.pathname}#/assignment/${code}` : ''

  const copy = async (what: 'code' | 'link') => {
    if (await copyText(what === 'code' ? code : link)) {
      setCopied(what)
      window.setTimeout(() => setCopied(null), 2500)
    }
  }

  return (
    <div className="teacher-grid">
      <div>
        <div className="ios-search">
          <Icon name="search" size={18} className="ios-search-i" />
          <label className="sr-only" htmlFor="teacher-search">
            {t('list.search')}
          </label>
          <input
            id="teacher-search"
            type="search"
            placeholder={t('list.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <p className="group-h">{t('list.count', { count: matches.length })}</p>
        <ul className="group">
          {matches.slice(0, SHOWN).map(({ w, i }) => {
            const on = picked.includes(i)
            return (
              <li key={i}>
                <button
                  className="cell cell-btn"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(i)}
                >
                  <span className={'pick' + (on ? ' on' : '')} aria-hidden="true">
                    <Icon name="check" size={16} />
                  </span>
                  <span className="cell-text">
                    <b lang="en">{w.en}</b>
                    <small lang={lang}>{nativeOf(w, lang)}</small>
                  </span>
                  <span className={'lvl ' + statusOf(state.cards[i])}>
                    {t(`status.${statusOf(state.cards[i])}`)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {matches.length > SHOWN && <p className="group-f">{t('teacher.refine', { count: SHOWN })}</p>}
      </div>

      <aside className="card teacher-panel" aria-labelledby="h-picked">
        <h2 id="h-picked" className="h-sm" aria-live="polite">
          {t('teacher.picked', { n: picked.length, max: MAX_ASSIGNED })}
        </h2>
        {picked.length === 0 && (
          <p className="muted small-note">{t('teacher.hint', { max: MAX_ASSIGNED })}</p>
        )}
        <ul className="picked">
          {picked.map((i) => (
            <li key={i}>
              <span>
                <b lang="en">{WORDS[i].en}</b> <span className="muted">{nativeOf(WORDS[i], lang)}</span>
              </span>
              <button
                className="icon-btn"
                onClick={() => toggle(i)}
                aria-label={t('teacher.remove', { word: WORDS[i].en })}
              >
                <Icon name="x" size={16} />
              </button>
            </li>
          ))}
        </ul>

        <label className="sr-only" htmlFor="teacher-note">
          {t('teacher.note')}
        </label>
        <input
          id="teacher-note"
          className="input small"
          maxLength={200}
          placeholder={t('teacher.note')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <SendToStudent words={assignment.words} note={assignment.note} />

        {code && (
          <>
            <label className="group-h" htmlFor="teacher-code">
              {t('teacher.code')}
            </label>
            <textarea
              id="teacher-code"
              className="input code"
              readOnly
              rows={3}
              value={code}
              onFocus={(e) => e.target.select()}
            />
            <button className="btn primary wide" onClick={() => void copy('code')}>
              {copied === 'code' ? t('sync.copied') : t('teacher.copyCode')}
            </button>
            <button className="btn wide" onClick={() => void copy('link')}>
              {copied === 'link' ? t('sync.copied') : t('teacher.copyLink')}
            </button>
            <button
              className="btn ghost wide"
              onClick={() => {
                acceptAssignment(assignment)
                navigate('/')
              }}
            >
              {t('teacher.assignHere')}
            </button>
            <p className="muted small-note">{t('teacher.how')}</p>
          </>
        )}
      </aside>
    </div>
  )
}
