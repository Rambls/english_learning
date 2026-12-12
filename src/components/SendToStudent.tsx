import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cloudEnabled } from '../cloud/client'
import { useCloud } from '../cloud/CloudProvider'
import {
  fetchAssignments,
  fetchPeople,
  sendAssignment,
  type CloudAssignment,
  type Profile,
} from '../cloud/api'

/** Teacher side of server assignments: send the chosen words to a student and see their results. */
export default function SendToStudent({ words, note }: { words: string[]; note: string }) {
  const { t } = useTranslation()
  const { user } = useCloud()
  const [students, setStudents] = useState<Profile[]>([])
  const [student, setStudent] = useState('')
  const [sent, setSent] = useState<CloudAssignment[]>([])
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle')
  const userId = user?.id

  const load = useCallback(async () => {
    if (!userId) return
    try {
      const [people, all] = await Promise.all([fetchPeople(userId), fetchAssignments()])
      setStudents(people.students)
      setStudent((s) => s || people.students[0]?.id || '')
      setSent(all.filter((a) => a.teacher_id === userId))
    } catch {
      setStatus('error')
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  if (!cloudEnabled) return null
  if (!user)
    return (
      <p className="muted small-note">
        <Link to="/account">{t('cloud.signInToSend')}</Link>
      </p>
    )

  const nameOf = (id: string) => students.find((s) => s.id === id)?.name || t('cloud.student')
  return (
    <div className="send">
      {students.length === 0 ? (
        <p className="muted small-note">
          <Link to="/account">{t('cloud.noStudents')}</Link>
        </p>
      ) : (
        <>
          <select
            className="input small"
            aria-label={t('cloud.student')}
            value={student}
            onChange={(e) => setStudent(e.target.value)}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || s.invite_code}
              </option>
            ))}
          </select>
          <button
            className="btn success wide"
            disabled={words.length === 0 || !student}
            onClick={async () => {
              try {
                await sendAssignment(student, words, note)
                setStatus('sent')
                await load()
              } catch {
                setStatus('error')
              }
            }}
          >
            {t('cloud.send')}
          </button>
        </>
      )}
      <div role="status">
        {status === 'sent' && <p className="ok-t">{t('cloud.sentOk')}</p>}
        {status === 'error' && <p className="bad-t">{t('cloud.failed')}</p>}
      </div>
      {sent.length > 0 && (
        <>
          <h3 className="h-sm">{t('cloud.sentList')}</h3>
          <ul className="sent">
            {sent.map((a) => (
              <li key={a.id}>
                <b>{nameOf(a.student_id)}</b>
                {a.words.map((word) => {
                  const r = a.assignment_results.find((x) => x.word === word)
                  return (
                    <span key={word} className="muted">
                      <span lang="en">{word}</span>:{' '}
                      {r ? t('assignment.reportLine', { ok: r.ok, miss: r.miss }) : t('cloud.notYet')}
                    </span>
                  )
                })}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
