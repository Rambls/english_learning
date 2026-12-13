import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { resolveWords } from '../domain/assignment'
import { keyOf } from '../domain/wordlist'
import { CLOZE_POOL } from '../domain/cloze'
import type { useAssignment } from '../hooks/useAssignment'
import { PRACTICE } from '../practice'
import { useApp } from '../store'
import Icon from './Icon'

/** Student home: the words the teacher assigned, with results and the other ways to practise them. */
export default function AssignmentCard({
  assignment,
  offered,
  teachers,
  take,
}: ReturnType<typeof useAssignment>) {
  const { t } = useTranslation()
  const { lang } = useApp()

  if (!assignment) return <p className="group-f">{t('assignment.none')}</p>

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
      {offered.length > 1 && (
        <div className="user-links" role="group" aria-label={t('assignment.from')}>
          <span className="muted small-note">{t('assignment.from')}</span>
          {offered.map((a) => (
            <button
              key={a.id}
              className="link-chip"
              aria-pressed={a.id === assignment.cloudId}
              onClick={() => take(a)}
            >
              {teachers[a.teacher_id] || t('admin.teacher')}
            </button>
          ))}
        </div>
      )}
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
