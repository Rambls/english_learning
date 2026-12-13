import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { WORDS } from '../domain/words'
import { prompt, answerOf } from '../domain/srs'
import { swipeResult } from '../domain/swipe'
import { speak } from '../lib/speech'
import { languageName } from '../lib/intl'
import { useKeydown } from '../hooks/useKeydown'
import { useApp } from '../store'
import type { ItemProps } from '../types'
import WordInfo from './WordInfo'
import Icon from './Icon'

export default function CardItem({ i, dir, auto, onResult, showInfo = true, onReveal }: ItemProps) {
  const { t, i18n } = useTranslation()
  const { lang } = useApp()
  const [flipped, setFlipped] = useState(false)
  const w = WORDS[i]
  const frontLang = dir === 'en' ? 'en' : lang
  const backLang = dir === 'en' ? lang : 'en'

  useEffect(() => {
    if (auto && dir === 'en') speak(w.en)
  }, [auto, dir, w.en])
  useEffect(() => {
    onReveal?.(flipped)
  }, [flipped, onReveal])

  useKeydown((e) => {
    const tag = (e.target as HTMLElement).tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA') return
    // Space/Enter on a focused button or link must activate that control, not flip the card
    if ((e.code === 'Space' || e.key === 'Enter') && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault()
      setFlipped((f) => !f)
    } else if (e.key === 'ArrowRight' || e.key === '2') onResult(true, true)
    else if (e.key === 'ArrowLeft' || e.key === '1') onResult(false)
    else if (e.key.toLowerCase() === 's') speak(w.en)
  })

  // touch: drag the card right ("I know it") or left ("still learning")
  const start = useRef<{ x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const [drag, setDrag] = useState(0)
  const onPointerDown = (e: PointerEvent) => {
    dragged.current = false
    if (e.pointerType !== 'mouse') start.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!start.current) return
    const dx = e.clientX - start.current.x
    if (Math.abs(dx) > 10) dragged.current = true
    setDrag(dx)
  }
  const release = () => {
    start.current = null
    setDrag(0)
  }
  const onPointerUp = (e: PointerEvent) => {
    if (!start.current) return
    const known = swipeResult(e.clientX - start.current.x, e.clientY - start.current.y)
    release()
    if (known !== null) onResult(known, known)
  }

  return (
    <>
      <div
        className={'flip' + (flipped ? ' on' : '') + (drag > 40 ? ' yes' : drag < -40 ? ' no' : '')}
        style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 30}deg)` } : undefined}
        onClick={() => {
          if (!dragged.current) setFlipped((f) => !f)
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={release}
        aria-live="polite"
      >
        <div className="flip-inner">
          <div className="face front" aria-hidden={flipped}>
            <span className="label">{languageName(frontLang, i18n.language)}</span>
            <b className="term" lang={frontLang}>
              {prompt(w, dir, lang)}
            </b>
            {dir === 'en' && (
              <button
                className="icon-btn"
                tabIndex={flipped ? -1 : 0}
                onClick={(e) => {
                  e.stopPropagation()
                  speak(w.en)
                }}
                aria-label={t('info.pronounce', { word: w.en })}
              >
                <Icon name="speaker" size={18} />
              </button>
            )}
            <span className="hint">{t('card.hint')}</span>
          </div>
          <div className="face back" aria-hidden={!flipped}>
            <span className="label">{languageName(backLang, i18n.language)}</span>
            <b className="term" lang={backLang}>
              {answerOf(w, dir, lang)}
            </b>
            {flipped && showInfo && <WordInfo i={i} />}
          </div>
        </div>
      </div>
      <div className="row actions">
        <button className="btn" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>
          <Icon name="refresh" size={18} /> {t('card.flip')} <kbd>{t('keys.space')}</kbd>
        </button>
      </div>
      <div className="row actions dock">
        <button className="btn danger" onClick={() => onResult(false)}>
          <Icon name="x" size={18} /> {t('card.stillLearning')} <kbd>←</kbd>
        </button>
        <button className="btn success" onClick={() => onResult(true, true)}>
          <Icon name="check" size={18} /> {t('card.know')} <kbd>→</kbd>
        </button>
      </div>
      <p className="muted center small-note keys-help">{t('card.keysHelp', { space: t('keys.space') })}</p>
      <p className="muted center small-note swipe-help">{t('card.swipeHelp')}</p>
    </>
  )
}
