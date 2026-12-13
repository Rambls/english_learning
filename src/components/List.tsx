import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WORDS, nativeOf } from '../domain/words'
import { useApp, statusOf } from '../store'
import { norm } from '../domain/srs'
import { useDesktop } from '../hooks/useMedia'
import WordInfo from './WordInfo'
import Icon from './Icon'
import type { Status } from '../types'

const FILTERS = ['all', 'new', 'learning', 'learned', 'hard'] as const
type Filter = (typeof FILTERS)[number]

export default function List() {
  const { t } = useTranslation()
  const { state, setLearned, lang } = useApp()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const { id } = useParams()
  const [params] = useSearchParams()
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const [f, setF] = useState<Filter>('all')

  // The selected word lives in the URL (#/words/12), so it can be linked and survives refresh.
  const selected = /^\d+$/.test(id ?? '') && Number(id) < WORDS.length ? Number(id) : null
  const select = (i: number) =>
    navigate(i === selected && !desktop ? '/words' : `/words/${i}`, { replace: true })

  const rows = useMemo(() => {
    const needle = norm(q)
    return WORDS.map((w, i) => ({ w, i, c: state.cards[i] })).filter(({ w, c }) => {
      if (needle && !norm(w.en).includes(needle) && !norm(nativeOf(w, lang)).includes(needle)) return false
      if (f === 'hard') return (c?.w || 0) >= 2
      return f === 'all' || statusOf(c) === f
    })
  }, [q, f, lang, state.cards])

  const counts = useMemo(() => {
    const n: Record<Filter, number> = { all: WORDS.length, new: 0, learning: 0, learned: 0, hard: 0 }
    WORDS.forEach((_, i) => {
      const c = state.cards[i]
      n[statusOf(c)]++
      if ((c?.w || 0) >= 2) n.hard++
    })
    return n
  }, [state.cards])

  // On a phone the word opens inside the list: bring it into view when arriving from another screen.
  // After a frame, so that the frame's own scroll to the top has already happened.
  useEffect(() => {
    if (desktop || selected === null) return
    const frame = requestAnimationFrame(() =>
      document.querySelector('.row-item[data-open]')?.scrollIntoView({ block: 'start' }),
    )
    return () => cancelAnimationFrame(frame)
    // only on arrival: a tapped row is already on screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currentIndex = desktop ? (selected ?? rows[0]?.i ?? null) : null
  const current =
    currentIndex === null ? null : { w: WORDS[currentIndex], i: currentIndex, c: state.cards[currentIndex] }
  const curStatus: Status = current ? statusOf(current.c) : 'new'

  const list = (
    <>
      <div className="ios-search">
        <Icon name="search" size={18} className="ios-search-i" />
        <label className="sr-only" htmlFor="search">
          {t('list.search')}
        </label>
        <input
          id="search"
          type="search"
          placeholder={t('list.searchPlaceholder')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="chips" role="group" aria-label={t('list.filterLabel')}>
        {FILTERS.map((k) => (
          <button
            key={k}
            className={'chip' + (f === k ? ' on' : '')}
            aria-pressed={f === k}
            onClick={() => setF(k)}
          >
            {t(`list.filters.${k}`)} <span className="fx-n">{counts[k]}</span>
          </button>
        ))}
      </div>
      <p className="group-h" role="status">
        {t('list.count', { count: rows.length })}
      </p>
      <ul className="group">
        {rows.map(({ w, i, c }) => {
          const st = statusOf(c)
          const isCurrent = desktop ? current?.i === i : selected === i
          return (
            <li
              key={i}
              className={'row-item' + (desktop && isCurrent ? ' selected' : '')}
              data-open={!desktop && isCurrent ? true : undefined}
            >
              <div className="row-main">
                <button
                  className={'check' + (st === 'learned' ? ' on' : '')}
                  aria-pressed={st === 'learned'}
                  aria-label={t('list.learnedAria', { word: w.en })}
                  onClick={() => setLearned(i, st !== 'learned')}
                >
                  <Icon name="check" size={16} />
                </button>
                <button
                  className="row-toggle"
                  onClick={() => select(i)}
                  {...(desktop
                    ? { 'aria-current': isCurrent ? 'true' : undefined }
                    : { 'aria-expanded': isCurrent })}
                >
                  <span className="row-text">
                    <b lang="en">{w.en}</b>
                    <span lang={lang}>{nativeOf(w, lang)}</span>
                  </span>
                  <span className={'lvl ' + st}>{t(`status.${st}`)}</span>
                  <Icon name="chev" size={16} className={'chev' + (!desktop && isCurrent ? ' down' : '')} />
                </button>
              </div>
              {!desktop && isCurrent && (
                <div className="row-open">
                  <WordInfo i={i} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {rows.length === 0 && <p className="muted center">{t('list.empty')}</p>}
    </>
  )

  if (!desktop) return <div>{list}</div>

  return (
    <div className="words-grid">
      <div>{list}</div>
      <aside className="word-detail card" aria-label={t('list.details')}>
        {current ? (
          <>
            <p className="label">{t(`status.${curStatus}`)}</p>
            <h2 className="detail-term" lang="en">
              {current.w.en}
            </h2>
            <p className="detail-uk" lang={lang}>
              {nativeOf(current.w, lang)}
            </p>
            <WordInfo key={current.i} i={current.i} />
            <button className="btn wide" onClick={() => setLearned(current.i, curStatus !== 'learned')}>
              <Icon name="check" size={18} /> {curStatus === 'learned' ? t('list.markNot') : t('list.mark')}
            </button>
          </>
        ) : (
          <p className="muted">{t('list.select')}</p>
        )}
      </aside>
    </div>
  )
}
