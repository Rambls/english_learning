import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { resolveWords } from '../domain/assignment'
import { keyOf } from '../domain/wordlist'
import { CLOZE_POOL } from '../domain/cloze'
import { acceptAssignment, loadAssignment, removeAssignment } from '../assignmentStore'
import { useCloud } from '../cloud/CloudProvider'
import { fetchAssignments } from '../cloud/api'
import { PRACTICE } from '../practice'
import { useApp } from '../store'
import Icon from './Icon'
import Empty from './Empty'

/** Student home: the words the teacher assigned. They appear by themselves; results are sent back. */
export default function AssignmentCard() {
  const { t } = useTranslation()
  const { lang } = useApp()
  const { user } = useCloud()
  const [assignment, setAssignment] = useState(loadAssignment)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchAssignments()
      .then((all) => {
        if (cancelled) return
        const latest = all.find((a) => a.student_id === userId)
        const local = loadAssignment()
        if (!latest) {
          if (local) removeAssignment()
        } else if (local?.cloudId !== latest.id) {
          const results = Object.fromEntries(
            latest.assignment_results.map((r) => [keyOf(r.word), { ok: r.ok, miss: r.miss }]),
          )
          acceptAssignment({ words: latest.words, note: latest.note }, latest.id, results)
        }
        setAssignment(loadAssignment())
      })
      .catch(() => {
        /* offline: keep showing the stored assignment */
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (!assignment) {
    return (
      <section className="card" aria-labelledby="h-homework">
        <h2 id="h-homework" className="h-sm">
          {t('assignment.title')}
        </h2>
        <Empty icon="teacher" title={t('assignment.none')} />
      </section>
    )
  }

  const { found, missing } = resolveWords(WORDS, assignment.words)
  const resultOf = (i: number) => assignment.results[keyOf(WORDS[i].en)] ?? { ok: 0, miss: 0 }
  const done = found.filter((i) => resultOf(i).ok > 0).length
  const clozeOk = found.some((i) => CLOZE_POOL.includes(i))

  return (
    <section className="card homework" aria-labelledby="h-homework">
      <div className="between">
        <h2 id="h-homework" className="h-sm">
          {t('assignment.title')}
        </h2>
        <span className="muted">{t('assignment.progress', { done, total: found.length })}</span>
      </div>
      {assignment.note && <p className="note">{assignment.note}</p>}
      <ul className="picked">
        {found.map((i) => (
          <li key={i}>
            <Link to={`/words/${i}`}>
              <b lang="en">{WORDS[i].en}</b> <span className="muted">{nativeOf(WORDS[i], lang)}</span>
            </Link>
            {resultOf(i).ok > 0 && (
              <span className="ok-t">
                <Icon name="check" size={16} /> {t('assignment.done')}
              </span>
            )}
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p className="bad-t">{t('assignment.missing', { list: missing.join(', ') })}</p>}
      <div className="row left">
        {PRACTICE.filter((p) => p.mode !== 'cloze' || clozeOk).map(({ mode, icon }) => (
          <Link key={mode} className="btn small" to={`/practice/${mode}?set=assignment`}>
            <Icon name={icon} size={16} /> {t(`practice.${mode}.title`)}
          </Link>
        ))}
      </div>
    </section>
  )
}
