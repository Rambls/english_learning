import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { norm, shuffle } from '../domain/srs'
import { MAX_ASSIGNED } from '../domain/assignment'
import { useCloud } from '../cloud/CloudProvider'
import { fetchPeople, sendAssignment, type Profile } from '../cloud/api'
import { useApp } from '../store'
import Icon from './Icon'
import Empty from './Empty'
import { useToast } from '../hooks/useToast'

const SHOWN = 40

/** Teacher: pick up to five words and assign them to the student. */
export default function Teacher() {
  const { t } = useTranslation()
  const { lang } = useApp()
  const { user } = useCloud()
  const navigate = useNavigate()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [note, setNote] = useState('')
  const [students, setStudents] = useState<Profile[] | null>(null)
  const [params] = useSearchParams()
  const [chosen] = useState(() => params.get('student'))
  const [student, setStudent] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    fetchPeople(userId)
      .then((p) => {
        setStudents(p.students)
        setStudent((p.students.find((s) => s.id === chosen) ?? p.students[0])?.id ?? '')
      })
      .catch(() => setFailed(true))
  }, [userId, chosen])

  const matches = useMemo(() => {
    const needle = norm(query)
    return WORDS.map((w, i) => ({ w, i })).filter(
      ({ w }) => !needle || norm(w.en).includes(needle) || norm(nativeOf(w, lang)).includes(needle),
    )
  }, [query, lang])

  const full = picked.length >= MAX_ASSIGNED
  const toggle = (i: number) =>
    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length >= MAX_ASSIGNED ? p : [...p, i]))

  // replaces the selection; with a search, picks among the words found
  const pickRandom = () => setPicked(shuffle(matches.map((m) => m.i)).slice(0, MAX_ASSIGNED))

  const assign = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await sendAssignment(
        student,
        picked.map((i) => WORDS[i].en),
        note.trim(),
      )
      toast(t('toast.sent', { count: picked.length }))
      navigate(`/?student=${student}`)
    } catch {
      setFailed(true)
      setBusy(false)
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
        {matches.length === 0 && <Empty icon="search" title={t('empty.noMatches')} />}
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
                </button>
              </li>
            )
          })}
        </ul>
        {matches.length > SHOWN && <p className="group-f">{t('teacher.refine', { count: SHOWN })}</p>}
      </div>

      <aside className="card teacher-panel" aria-labelledby="h-picked">
        {students && students.length > 0 ? (
          <select
            className="input small"
            aria-label={t('cloud.student')}
            value={student}
            onChange={(e) => setStudent(e.target.value)}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || t('cloud.student')}
              </option>
            ))}
          </select>
        ) : (
          <p className="muted small-note">{t(students ? 'dash.noStudent' : 'gate.loading')}</p>
        )}
        <h2 id="h-picked" className="h-sm" aria-live="polite">
          {t('teacher.picked', { n: picked.length, max: MAX_ASSIGNED })}
        </h2>
        <button className="btn" type="button" disabled={!matches.length} onClick={pickRandom}>
          <Icon name="repeat" size={18} /> {t('teacher.random', { count: MAX_ASSIGNED })}
        </button>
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
        <button
          className="btn success wide"
          disabled={busy || !student || !picked.length}
          onClick={() => void assign()}
        >
          {t('cloud.send')}
        </button>
        <div role="alert">{failed && <p className="bad-t">{t('cloud.failed')}</p>}</div>
      </aside>
    </div>
  )
}
