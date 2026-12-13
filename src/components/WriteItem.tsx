import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS } from '../domain/words'
import { prompt, answerOf, isCorrect } from '../domain/srs'
import { useApp } from '../store'
import WordInfo from './WordInfo'
import Icon from './Icon'
import type { ItemProps } from '../types'

export default function WriteItem({ i, dir, onResult, showInfo = true, onReveal }: ItemProps) {
  const { t } = useTranslation()
  const { lang } = useApp()
  const w = WORDS[i]
  const [val, setVal] = useState('')
  const [st, setSt] = useState<'idle' | 'wrong' | 'right' | 'shown'>('idle')
  const [hint, setHint] = useState(false)
  const [tries, setTries] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  const ans = answerOf(w, dir, lang)

  useEffect(() => {
    ref.current?.focus()
  }, [])

  const submit = () => {
    if (st === 'right' || st === 'shown') {
      onResult(st === 'right' && tries === 0)
      return
    }
    if (isCorrect(val, ans)) setSt('right')
    else {
      setSt('wrong')
      setTries((n) => n + 1)
    }
  }

  const finished = st === 'right' || st === 'shown'
  useEffect(() => {
    onReveal?.(finished)
  }, [finished, onReveal])
  const first = ans.split('/')[0].trim()

  return (
    <>
      <div className="panel center question">
        <span className="label">{t('write.prompt')}</span>
        <b className="term" lang={dir === 'en' ? 'en' : lang}>
          {prompt(w, dir, lang)}
        </b>
        {hint && !finished && (
          <span className="hint-text">{t('write.hint', { letter: first[0], count: first.length })}</span>
        )}
      </div>
      <input
        ref={ref}
        className={'input ' + (st === 'wrong' ? 'bad' : st === 'right' ? 'ok' : '')}
        value={val}
        disabled={finished}
        placeholder={t('write.placeholder')}
        aria-label={t('write.aria')}
        lang={dir === 'en' ? lang : 'en'}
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
            {st === 'right' ? t('write.correct') : t('write.answer')}: <b>{ans}</b>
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
