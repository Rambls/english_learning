import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { decodeAssignment, resolveWords } from '../domain/assignment'
import { keyOf } from '../domain/wordlist'
import { CLOZE_POOL } from '../domain/cloze'
import { acceptAssignment, loadAssignment, removeAssignment } from '../assignmentStore'
import IncomingAssignment from './IncomingAssignment'
import type { CloudAssignment } from '../cloud/api'
import { PRACTICE } from '../practice'
import { copyText } from '../lib/clipboard'
import { useApp } from '../store'
import Icon from './Icon'

/** Home block for the student: the teacher's words, practice buttons and a result to send back. */
export default function AssignmentCard() {
  const { t } = useTranslation()
  const { lang } = useApp()
  const navigate = useNavigate()
  const [assignment, setAssignment] = useState(loadAssignment)
  const [input, setInput] = useState('')
  const [bad, setBad] = useState(false)
  const [copied, setCopied] = useState(false)

  const acceptCloud = (a: CloudAssignment) => {
    acceptAssignment({ words: a.words, note: a.note }, a.id)
    setAssignment(loadAssignment())
  }
  const incoming = <IncomingAssignment currentId={assignment?.cloudId} onAccept={acceptCloud} />

  if (!assignment) {
    return (
      <>
        {incoming}
        <section className="card span2" aria-labelledby="h-homework">
          <h2 id="h-homework" className="h-sm">
            {t('assignment.title')}
          </h2>
          <p className="muted small-note">{t('assignment.empty')}</p>
          <form
            className="code-form"
            onSubmit={(e) => {
              e.preventDefault()
              const found = decodeAssignment(input)
              setBad(!found)
              if (found) navigate(`/assignment/${input.trim().split('#/assignment/').pop()}`)
            }}
          >
            <label className="sr-only" htmlFor="assignment-code">
              {t('assignment.codeLabel')}
            </label>
            <input
              id="assignment-code"
              className="input small"
              autoComplete="off"
              spellCheck={false}
              placeholder={t('assignment.codeLabel')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button className="btn primary small" type="submit">
              {t('assignment.open')}
            </button>
          </form>
          <div role="alert">{bad && <p className="bad-t">{t('assignment.invalid')}</p>}</div>
        </section>
      </>
    )
  }

  const { found, missing } = resolveWords(WORDS, assignment.words)
  const resultOf = (i: number) => assignment.results[keyOf(WORDS[i].en)] ?? { ok: 0, miss: 0 }
  const done = found.filter((i) => resultOf(i).ok > 0).length
  const clozeOk = found.some((i) => CLOZE_POOL.includes(i))

  const report = () =>
    [
      t('assignment.reportTitle', { done, total: found.length }),
      ...found.map((i) => {
        const r = resultOf(i)
        return `${WORDS[i].en}: ${t('assignment.reportLine', { ok: r.ok, miss: r.miss })}`
      }),
    ].join('\n')

  return (
    <>
      {incoming}
      <section className="card span2 homework" aria-labelledby="h-homework">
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
        {missing.length > 0 && (
          <p className="bad-t">{t('assignment.missing', { list: missing.join(', ') })}</p>
        )}

        <div className="row left">
          {PRACTICE.filter((p) => p.mode !== 'cloze' || clozeOk).map(({ mode, icon }) => (
            <Link key={mode} className="btn small" to={`/practice/${mode}?set=assignment`}>
              <Icon name={icon} size={16} /> {t(`practice.${mode}.title`)}
            </Link>
          ))}
        </div>
        <div className="row left">
          <button
            className="btn small"
            onClick={async () => {
              if (await copyText(report())) setCopied(true)
            }}
          >
            {copied ? t('sync.copied') : t('assignment.copyResult')}
          </button>
          <button
            className="btn small danger"
            onClick={() => {
              if (!confirm(t('assignment.confirmRemove'))) return
              removeAssignment()
              setAssignment(null)
            }}
          >
            {t('assignment.remove')}
          </button>
        </div>
      </section>
    </>
  )
}
