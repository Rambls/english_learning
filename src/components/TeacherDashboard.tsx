import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCloud } from '../cloud/CloudProvider'
import {
  deleteAssignment,
  fetchAssignments,
  fetchPeople,
  fetchProgress,
  type CloudAssignment,
  type Profile,
} from '../cloud/api'
import { studentStats, type StudentStats } from '../domain/studentStats'
import { WORDS, nativeOf } from '../domain/words'
import { keyOf } from '../domain/wordlist'
import { useApp } from '../store'
import { useProfile } from '../cloud/role'
import { useToast } from '../hooks/useToast'
import Empty from './Empty'
import Skeleton from './Skeleton'

/** Teacher home: the student's progress, difficult words and the assigned words with results. */
export default function TeacherDashboard() {
  const { t, i18n } = useTranslation()
  const { user } = useCloud()
  const { lang } = useApp()
  const { admin } = useProfile()
  const toast = useToast()
  const [students, setStudents] = useState<Profile[] | null>(null)
  const [params, setParams] = useSearchParams()
  const [chosen] = useState(() => params.get('student'))
  const [student, setStudent] = useState('')
  const [stats, setStats] = useState<StudentStats | null>(null)
  const [assignments, setAssignments] = useState<CloudAssignment[]>([])
  const [error, setError] = useState(false)
  const userId = user?.id
  // answers for a student who is no longer selected are ignored
  const shown = useRef(student)

  useEffect(() => {
    if (!userId) return
    fetchPeople(userId)
      .then((p) => {
        setStudents(p.students)
        setStudent((p.students.find((s) => s.id === chosen) ?? p.students[0])?.id ?? '')
      })
      .catch(() => setError(true))
  }, [userId, chosen])

  const load = useCallback(async () => {
    if (!student) return
    shown.current = student
    try {
      const [rows, all] = await Promise.all([fetchProgress(student), fetchAssignments(student)])
      if (shown.current !== student) return
      setStats(studentStats(rows, WORDS.length))
      // a student may have other teachers: show only what I sent
      setAssignments(all.filter((a) => a.teacher_id === userId))
      setError(false)
    } catch {
      setError(true)
    }
  }, [student, userId])

  useEffect(() => {
    void load()
  }, [load])

  if (error) return <p className="card bad-t">{t('cloud.failed')}</p>
  if (students === null) return <Skeleton />
  if (students.length === 0)
    return (
      <div className="card">
        <Empty icon="user" title={t('dash.noStudent')}>
          {admin && (
            <Link className="btn primary" to="/users">
              {t('empty.chooseStudent')}
            </Link>
          )}
        </Empty>
      </div>
    )

  const translation = new Map(WORDS.map((w) => [keyOf(w.en), nativeOf(w, lang)]))
  const current = students.find((s) => s.id === student)
  const when = (at: number) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(at)

  return (
    <div className="stack">
      <section className="card dash-head">
        {students.length > 1 ? (
          <select
            className="input small"
            aria-label={t('cloud.student')}
            value={student}
            onChange={(e) => {
              setStats(null)
              setAssignments([])
              setStudent(e.target.value)
              setParams({ student: e.target.value }, { replace: true })
            }}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : (
          <h2>{current?.name || t('cloud.student')}</h2>
        )}
        <p className="muted">
          {stats?.lastActive ? t('dash.lastActive', { when: when(stats.lastActive) }) : t('dash.notActive')}
        </p>
        <div className="row left">
          <Link className="btn primary" to={`/assign?student=${student}`}>
            {t('nav.assign')}
          </Link>
          <button className="btn" onClick={() => void load()}>
            {t('dash.refresh')}
          </button>
        </div>
      </section>

      {stats && (
        <>
          <section className="dash-stats">
            {(
              [
                [t('status.learned'), stats.learned],
                [t('status.learning'), stats.learning],
                [t('status.new'), stats.fresh],
                [t('home.due'), stats.due],
                [t('dash.today'), stats.today],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="card stat">
                <span className="stat-n">{value}</span>
                <span className="muted">{label}</span>
              </div>
            ))}
          </section>

          <section className="card">
            <h2 className="h-sm">{t('dash.hard')}</h2>
            {stats.hard.length === 0 && <Empty icon="check" title={t('dash.noHard')} />}
            <ul className="picked">
              {stats.hard.map((h) => (
                <li key={h.word}>
                  <span>
                    <b lang="en">{h.word}</b> <span className="muted">{translation.get(h.word)}</span>
                  </span>
                  <span className="bad-t">{t('dash.mistakes', { n: h.mistakes })}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section className="card">
        <h2 className="h-sm">{t('cloud.sentList')}</h2>
        {assignments.length === 0 && (
          <Empty icon="book" title={t('dash.noAssignments')}>
            <Link className="btn primary" to={`/assign?student=${student}`}>
              {t('nav.assign')}
            </Link>
          </Empty>
        )}
        <ul className="sent">
          {assignments.map((a) => (
            <li key={a.id}>
              <span className="between">
                <b>{when(Date.parse(a.created_at))}</b>
                <button
                  className="btn small danger"
                  onClick={() => {
                    if (confirm(t('dash.confirmDelete')))
                      void deleteAssignment(a.id)
                        .then(load)
                        .then(() => toast(t('toast.deleted')))
                        .catch(() => alert(t('cloud.failed')))
                  }}
                >
                  {t('dash.delete')}
                </button>
              </span>
              {a.note && <span className="muted">{a.note}</span>}
              {a.words.map((word) => {
                const r = a.assignment_results.find((x) => x.word === word)
                return (
                  <span key={word}>
                    <b lang="en">{word}</b>:{' '}
                    <span className="muted">
                      {r ? t('assignment.reportLine', { ok: r.ok, miss: r.miss }) : t('cloud.notYet')}
                    </span>
                  </span>
                )
              })}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
