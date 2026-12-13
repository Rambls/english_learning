import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { norm } from '../domain/srs'
import { CLOZE } from '../domain/cloze'
import { useApp } from '../store'
import WordInfo from './WordInfo'
import Icon from './Icon'
import type { ItemProps } from '../types'

export default function ClozeItem({ i, onResult, showInfo = true, onReveal }: ItemProps) {
  const { t } = useTranslation()
  const { lang } = useApp()
  const w = WORDS[i]
  const c = useMemo(() => {
    const l = CLOZE[i]
    return l[(Math.random() * l.length) | 0]
  }, [i])
  const [val, setVal] = useState('')
  const [st, setSt] = useState<'idle' | 'wrong' | 'right' | 'shown'>('idle')
  const [hint, setHint] = useState(false)
  const [tries, setTries] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])

  const finished = st === 'right' || st === 'shown'
  useEffect(() => {
    onReveal?.(finished)
  }, [finished, onReveal])
  const submit = () => {
    if (finished) {
      onResult(st === 'right' && tries === 0)
      return
    }
    if (c.alts.map(norm).includes(norm(val))) setSt('right')
    else {
      setSt('wrong')
      setTries((n) => n + 1)
    }
  }

  return (
    <>
      <div className="panel center question">
        <span className="label">{t('cloze.prompt')}</span>
        <p className="cloze" lang="en">
          {c.before}
          <span
            className={'blank' + (finished ? ' filled' : '')}
            aria-label={finished ? undefined : t('cloze.blank')}
          >
            {finished ? c.answer : '_____'}
          </span>
          {c.after}
        </p>
        <span className="muted" lang={lang}>
          {nativeOf(w, lang)}
        </span>
        {hint && !finished && (
          <span className="hint-text">
            {t('cloze.hint', { letter: c.answer[0], count: c.answer.length })}
          </span>
        )}
      </div>
      <input
        ref={ref}
        className={'input ' + (st === 'wrong' ? 'bad' : st === 'right' ? 'ok' : '')}
        value={val}
        disabled={finished}
        placeholder={t('cloze.placeholder')}
        aria-label={t('cloze.aria')}
        lang="en"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          setVal(e.target.value)
          if (st === 'wrong') setSt('idle')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit()
        }}
      />
      <div role="alert">{st === 'wrong' && <p className="bad-t center">{t('write.tryAgain')}</p>}</div>
      {finished ? (
        <div className={'panel feedback ' + (st === 'right' ? 'good' : 'bad')} role="status">
          <p className={st === 'right' ? 'ok-t' : 'bad-t'}>
            <Icon name={st === 'right' ? 'check' : 'eye'} size={18} />{' '}
            {st === 'right' ? t('write.correct') : t('write.answer')}: <b>{c.answer}</b>
          </p>
          {showInfo && <WordInfo i={i} />}
          <button key="next" className="btn primary wide dock" onClick={submit} autoFocus>
            {t('write.next')} <kbd>{t('keys.enter')}</kbd>
          </button>
        </div>
      ) : (
        <div className="row dock">
          <button className="btn primary" onClick={submit}>
            {t('write.check')}
          </button>
          <button className="btn" onClick={() => setHint(true)}>
            {t('write.hintBtn')}
          </button>
          <button className="btn ghost" onClick={() => setSt('shown')}>
            {t('write.show')}
          </button>
        </div>
      )}
    </>
  )
}
