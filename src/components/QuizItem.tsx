import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS } from '../domain/words'
import { prompt, answerOf, shuffle } from '../domain/srs'
import { useKeydown } from '../hooks/useKeydown'
import WordInfo from './WordInfo'
import WriteItem from './WriteItem'
import { useApp } from '../store'
import Icon from './Icon'
import type { ItemProps } from '../types'

// Words you already know fairly well (box >= 2) are checked by typing in the quiz:
// recalling a word is harder, and so more useful, than recognising it among options.
export default function QuizItem(props: ItemProps) {
  const { t } = useTranslation()
  const { state } = useApp()
  const c = state.cards[props.i]
  if (c && c.b >= 2) {
    return (
      <>
        <p className="step-tag">
          <Icon name="trend" size={16} /> {t('quiz.known')}
        </p>
        <WriteItem {...props} dir={state.set.writeDir} />
      </>
    )
  }
  return <Choice {...props} />
}

function Choice({ i, dir, onResult, showInfo = true, onReveal }: ItemProps) {
  const { t } = useTranslation()
  const { lang } = useApp()
  const w = WORDS[i]
  const [picked, setPicked] = useState<number | null>(null)
  const options = useMemo(() => {
    const others = shuffle(
      WORDS.map((_, k) => k).filter(
        (k) => k !== i && answerOf(WORDS[k], dir, lang) !== answerOf(w, dir, lang),
      ),
    ).slice(0, 3)
    return shuffle([i, ...others])
  }, [i, dir, lang, w])

  const pick = (k: number) => {
    if (picked === null) setPicked(k)
  }
  useEffect(() => {
    onReveal?.(picked !== null)
  }, [picked, onReveal])

  useKeydown((e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    if (picked === null && /^[1-4]$/.test(e.key)) pick(options[+e.key - 1])
    else if (picked !== null && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      onResult(picked === i)
    }
  })

  return (
    <>
      <div className="panel center question">
        <span className="label">{t('quiz.choose')}</span>
        <b className="term" lang={dir === 'en' ? 'en' : lang}>
          {prompt(w, dir, lang)}
        </b>
      </div>
      <div className="opts" role="group" aria-label={t('quiz.options')}>
        {options.map((k, n) => {
          let cls = 'opt'
          if (picked !== null) cls += k === i ? ' ok' : k === picked ? ' bad' : ' dim'
          return (
            <button key={k} className={cls} onClick={() => pick(k)} aria-disabled={picked !== null}>
              <kbd aria-hidden="true">{n + 1}</kbd>
              <span lang={dir === 'en' ? lang : 'en'}>{answerOf(WORDS[k], dir, lang)}</span>
              {picked !== null && k === i && (
                <span className="mark">
                  <Icon name="check" size={16} /> {t('quiz.correctMark')}
                </span>
              )}
              {picked !== null && k === picked && k !== i && (
                <span className="mark">
                  <Icon name="x" size={16} /> {t('quiz.yourChoice')}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className={'panel feedback ' + (picked === i ? 'good' : 'bad')} role="status">
          <p className={picked === i ? 'ok-t' : 'bad-t'}>
            <Icon name={picked === i ? 'check' : 'x'} size={18} />{' '}
            {picked === i ? t('quiz.correct') : t('quiz.notQuite')}
          </p>
          {showInfo && <WordInfo i={i} />}
          <button className="btn primary wide dock" onClick={() => onResult(picked === i)}>
            {t('quiz.next')} <kbd>{t('keys.enter')}</kbd>
          </button>
        </div>
      )}
    </>
  )
}
