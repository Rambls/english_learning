import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ParseKeys } from 'i18next'
import { useApp } from '../store'
import { createRun, applyResult, makeRun } from '../domain/session'
import { shuffle } from '../domain/srs'
import { useDesktop } from '../hooks/useMedia'
import { WORDS, nativeOf } from '../domain/words'
import WordInfo from './WordInfo'
import Icon from './Icon'
import type { PracticeConfig, Run } from '../types'

interface SessionProps
  extends
    Pick<PracticeConfig, 'Item' | 'mode'>,
    Partial<Pick<PracticeConfig, 'pool' | 'dirKey' | 'shortcuts'>> {
  onExit: () => void
  /** Fixed set of words to practise (a teacher's assignment) instead of the usual queue. */
  words?: number[]
  onAnswer?: (i: number, ok: boolean) => void
}

// Session shell: word queue, step-by-step learning of new words, summary.
// A new word must be recalled twice per session (a few cards apart)
// before it enters the spaced-repetition schedule.
export default function Session(props: SessionProps) {
  const { Item, mode, onExit, pool, dirKey = 'dir', shortcuts = [], words, onAnswer } = props
  const { t } = useTranslation()
  const { state, answer, lang } = useApp()
  const title = t(`practice.${mode}.title`)
  const desktop = useDesktop()
  const [reveal, setReveal] = useState(false)

  const newRun = (): Run => {
    if (!words) return createRun(state.cards, state.set.size, pool)
    const queue = shuffle(words.filter((w) => !pool || pool.includes(w)))
    return makeRun(
      queue,
      queue.filter((w) => !state.cards[w]),
    )
  }
  const [run, setRun] = useState<Run>(newRun)

  const i = run.queue[run.pos]
  const done = run.pos >= run.queue.length

  const onResult = (ok: boolean, strong?: boolean) => {
    const { run: next, record } = applyResult(run, ok)
    if (record) {
      answer(record.i, record.ok, strong)
      onAnswer?.(record.i, record.ok)
    }
    setReveal(false)
    setRun(next)
  }
  const restart = () => setRun(newRun())
  const repeatMissed = () => setRun(makeRun(shuffle(run.wrong)))

  if (done) {
    const pct = Math.round((run.ok / Math.max(1, run.total)) * 100)
    return (
      <div className="panel center summary">
        <span className="done-mark">
          <Icon name="check" size={34} />
        </span>
        <h2>{t('session.complete')}</h2>
        <p className="muted">{t('session.summary', { ok: run.ok, total: run.total, pct })}</p>
        {run.wrong.length > 0 && (
          <>
            <h3 className="h-sm">{t('session.mistakes')}</h3>
            <ul className="picked missed">
              {run.wrong.map((k) => (
                <li key={k}>
                  <b lang="en">{WORDS[k].en}</b>
                  <span lang={lang} className="muted">
                    {nativeOf(WORDS[k], lang)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="muted small-note">{t('session.missed')}</p>
          </>
        )}
        <div className="row">
          {run.wrong.length > 0 && (
            <button className="btn primary" onClick={repeatMissed}>
              <Icon name="repeat" size={18} /> {t('session.repeatMissed', { count: run.wrong.length })}
            </button>
          )}
          <button className={'btn' + (run.wrong.length ? '' : ' primary')} onClick={restart}>
            {t('session.again')}
          </button>
          <button className="btn" onClick={onExit}>
            {t('session.toHome')}
          </button>
        </div>
      </div>
    )
  }

  const seenFresh = run.fresh.includes(i) && run.passes[i] > 0
  const shown = Math.min(run.pos + 1, run.queue.length)
  const w = WORDS[i]
  return (
    <div className="session-layout">
      <div className="session-main">
        <div className="navbar">
          <button className="back" onClick={onExit}>
            <Icon name="chevleft" size={22} /> {t('session.back')}
          </button>
          <span className="navbar-t">{title}</span>
          <span className="navbar-c" aria-live="polite">
            {t('session.counter', { shown, total: run.queue.length })}
          </span>
        </div>
        <div
          className="mini-bar"
          role="progressbar"
          aria-label={t('session.progress')}
          aria-valuemin={0}
          aria-valuemax={run.queue.length}
          aria-valuenow={run.pos}
        >
          <i style={{ width: `${(run.pos / run.queue.length) * 100}%` }} />
        </div>
        {seenFresh && (
          <p className="step-tag" role="status">
            <Icon name="repeat" size={16} /> {t('session.reinforce')}
          </p>
        )}
        <Item
          key={`${run.pos}-${i}`}
          i={i}
          dir={state.set[dirKey]}
          auto={state.set.auto}
          onResult={onResult}
          showInfo={!desktop}
          onReveal={setReveal}
        />
      </div>

      {desktop && (
        <aside className="session-side" aria-label={t('session.sideLabel')}>
          <section className="card">
            <h2 className="h-sm">{t('session.details')}</h2>
            {reveal ? (
              <>
                <p className="side-word">
                  <b lang="en">{w.en}</b>{' '}
                  <span lang={lang} className="muted">
                    {nativeOf(w, lang)}
                  </span>
                </p>
                <WordInfo key={i} i={i} />
              </>
            ) : (
              <p className="muted small-note">{t('session.detailsEmpty')}</p>
            )}
          </section>
          <section className="card">
            <h2 className="h-sm">{t('session.thisSession')}</h2>
            <dl className="facts">
              <div>
                <dt>{t('session.correctFirst')}</dt>
                <dd>{run.ok}</dd>
              </div>
              <div>
                <dt>{t('session.toRevisit')}</dt>
                <dd>{run.wrong.length}</dd>
              </div>
              <div>
                <dt>{t('session.remaining')}</dt>
                <dd>{run.queue.length - run.pos}</dd>
              </div>
            </dl>
          </section>
          {shortcuts.length > 0 && (
            <section className="card">
              <h2 className="h-sm">{t('session.keyboard')}</h2>
              <ul className="keys">
                {shortcuts.map(([k, label]) => (
                  <li key={k}>
                    <kbd>{k.startsWith('keys.') ? t(k as ParseKeys) : k}</kbd> {t(label)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      )}
    </div>
  )
}
