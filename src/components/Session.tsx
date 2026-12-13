import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ParseKeys } from 'i18next'
import { useApp } from '../store'
import { createRun, applyResult, makeRun } from '../domain/session'
import { shuffle } from '../domain/srs'
import { INTERVALS, nextBox } from '../domain/progress'
import { WORDS, nativeOf } from '../domain/words'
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
  // days until the word returns if it is known now; none while it still repeats in this session
  const firstPass = run.fresh.includes(i) && !(run.passes[i] > 0) && !run.wrong.includes(i)
  const knowInDays = firstPass ? undefined : INTERVALS[nextBox(state.cards[i], true, true)]
  return (
    <div className="fx-session">
      <div className="fx-session-top">
        <button
          className="fx-close"
          onClick={onExit}
          aria-label={t('session.back')}
          title={t('session.back')}
        >
          <Icon name="x" size={22} />
        </button>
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
        <span className="fx-counter" aria-live="polite">
          {t('session.counter', { shown, total: run.queue.length })}
        </span>
      </div>
      <p className="fx-mode">{title}</p>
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
        knowInDays={knowInDays}
      />
      {shortcuts.length > 0 && (
        <ul className="fx-keys" aria-label={t('session.keyboard')}>
          {shortcuts.map(([k, label]) => (
            <li key={k}>
              <kbd>{k.startsWith('keys.') ? t(k as ParseKeys) : k}</kbd> {t(label)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
