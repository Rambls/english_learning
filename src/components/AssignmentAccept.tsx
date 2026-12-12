import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { decodeAssignment, resolveWords } from '../domain/assignment'
import { acceptAssignment, loadAssignment } from '../assignmentStore'
import { useApp } from '../store'

/** Opened from the teacher's link: the student sees the words before accepting them. */
export default function AssignmentAccept() {
  const { t } = useTranslation()
  const { lang } = useApp()
  const navigate = useNavigate()
  const { code } = useParams()
  const assignment = decodeAssignment(code ?? '')

  if (!assignment) {
    return (
      <div className="card">
        <p className="bad-t">{t('assignment.invalid')}</p>
        <Link className="btn" to="/">
          {t('session.toHome')}
        </Link>
      </div>
    )
  }

  const { found, missing } = resolveWords(WORDS, assignment.words)
  return (
    <div className="card homework">
      {assignment.note && <p className="note">{assignment.note}</p>}
      <ul className="picked">
        {found.map((i) => (
          <li key={i}>
            <span>
              <b lang="en">{WORDS[i].en}</b> <span className="muted">{nativeOf(WORDS[i], lang)}</span>
            </span>
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p className="bad-t">{t('assignment.missing', { list: missing.join(', ') })}</p>}
      {loadAssignment() && <p className="muted small-note">{t('assignment.replaces')}</p>}
      <div className="row left">
        <button
          className="btn primary"
          disabled={found.length === 0}
          onClick={() => {
            acceptAssignment(assignment)
            navigate('/', { replace: true })
          }}
        >
          {t('assignment.accept')}
        </button>
        <Link className="btn" to="/">
          {t('assignment.cancel')}
        </Link>
      </div>
    </div>
  )
}
