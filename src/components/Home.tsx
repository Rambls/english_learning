import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp, computeStats } from '../store'
import { nativeOf } from '../domain/words'
import { WORDS } from '../domain/words'
import { dayKey } from '../domain/progress'
import { useAssignment } from '../hooks/useAssignment'
import { useProfile } from '../cloud/role'
import { PRACTICE } from '../practice'
import Icon from './Icon'
import AssignmentCard from './AssignmentCard'

const DAYS_SHOWN = 7
const WORDS_SHOWN = 3

/** Student home: greeting and search, the thing to continue, ways to practise, words and the week. */
export default function Home() {
  const { t, i18n } = useTranslation()
  const { state, lang } = useApp()
  const { name } = useProfile()
  const navigate = useNavigate()
  const homework = useAssignment()
  const [query, setQuery] = useState('')
  const s = computeStats(state)
  const goal = state.set.goal
  const goalPct = Math.min(100, Math.round((s.today / goal) * 100))
  // what the next session will hold: due words first, then new ones
  const review = Math.min(s.due, state.set.size)
  const fresh = Math.min(s.fresh, state.set.size - review)
  const plan = t('home.plan', { review, fresh })

  // an unfinished assignment comes first; the usual review stays one tap away
  const { pending, done, total, assigned } = homework
  const count = pending ? total - done : review + fresh
  const pct = pending ? Math.round((done / total) * 100) : goalPct
  const action =
    count === 0
      ? t('home.anyway')
      : pending
        ? t(done ? 'home.continueHomework' : 'home.startHomework')
        : t('home.start')

  const now = Date.now()
  const all = WORDS.map((w, i) => ({ w, i, card: state.cards[i] }))
  // words of an unfinished assignment are already listed with it
  const listed = new Set(pending ? assigned : [])
  const nextWords = [...all.filter(({ card }) => card && card.d <= now), ...all.filter(({ card }) => !card)]
    .filter(({ i }) => !listed.has(i))
    .slice(0, WORDS_SHOWN)

  const week = Array.from({ length: DAYS_SHOWN }, (_, k) => {
    const d = new Date()
    d.setDate(d.getDate() - (DAYS_SHOWN - 1 - k))
    const key = dayKey(d)
    return {
      key,
      on: Boolean(state.log[key]),
      weekday: new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(d),
      date: d.getDate(),
      today: k === DAYS_SHOWN - 1,
    }
  })

  const search = (e: FormEvent) => {
    e.preventDefault()
    navigate(query.trim() ? `/words?q=${encodeURIComponent(query.trim())}` : '/words')
  }

  return (
    <div className="fx-home">
      <div className="fx-main">
        <div className="fx-hello">
          {name && <p>{t('home.hello', { name })}</p>}
          <p className="fx-headline">{t('home.headline')}</p>
        </div>

        <form className="fx-search" role="search" onSubmit={search}>
          <label className="sr-only" htmlFor="home-search">
            {t('list.search')}
          </label>
          <input
            id="home-search"
            type="search"
            placeholder={t('list.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" aria-label={t('list.search')}>
            <Icon name="search" size={20} />
          </button>
        </form>

        <section aria-labelledby="fx-continue">
          <div className="fx-head">
            <h2 id="fx-continue">{t(pending ? 'home.fromTeacher' : 'home.today')}</h2>
            {pending && <Link to="/practice/cards">{t('home.usual')}</Link>}
          </div>
          <Link
            className="fx-banner"
            to={count > 0 ? '/practice/cards' + (pending ? '?set=assignment' : '') : '/practice'}
          >
            <span className="fx-art" aria-hidden="true">
              <i />
              <b />
            </span>
            <span className="fx-banner-title">
              {count > 0 ? (
                <>
                  <span className="fx-count">{count}</span>{' '}
                  {t(pending ? 'home.toFinish' : 'home.waiting', { count })}
                </>
              ) : (
                t('home.allDone')
              )}
            </span>
            <span className="fx-banner-sub">
              {pending ? t('home.percent', { pct }) : count > 0 ? plan : t('home.goalDone')}
            </span>
            <span className="fx-bar" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </span>
            <span className="fx-play">
              <span className="sr-only">{action}</span>
              <Icon name="right" size={22} />
            </span>
          </Link>
        </section>

        {pending && <AssignmentCard {...homework} />}

        <section className="fx-ways" aria-labelledby="fx-ways">
          <div className="fx-head">
            <h2 id="fx-ways">{t('nav.practice')}</h2>
            <Link to="/practice">{t('home.viewAll')}</Link>
          </div>
          <ul className="fx-tiles">
            {PRACTICE.map(({ mode, icon, color }) => (
              <li key={mode}>
                <Link to={`/practice/${mode}`}>
                  <span className={'cell-icon ' + color}>
                    <Icon name={icon} />
                  </span>
                  {/* the full name does not fit under a tile */}
                  {mode === 'cloze' ? t('home.blank') : t(`practice.${mode}.title`)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="fx-side">
        <section className="card fx-week" aria-label={t('home.goal')}>
          <ul
            className="fx-days"
            role="img"
            aria-label={t('home.calendar', { done: week.filter((d) => d.on).length, total: DAYS_SHOWN })}
          >
            {week.map((d) => (
              <li key={d.key} className={[d.on && 'on', d.today && 'today'].filter(Boolean).join(' ')}>
                {d.weekday}
                <b>{d.date}</b>
                <i />
              </li>
            ))}
          </ul>
          <div className="between">
            <span>{goalPct >= 100 ? t('home.goalDone') : t('home.goal')}</span>
            <span className="muted">{t('home.goalCount', { today: s.today, goal })}</span>
          </div>
          <div
            className="mini-bar"
            role="progressbar"
            aria-label={t('home.goal')}
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(s.today, goal)}
          >
            <i style={{ width: `${goalPct}%` }} />
          </div>
          <p className="fx-streak">
            <Icon name="flame" size={18} /> {s.streak} {t('home.streak', { count: s.streak })}
          </p>
        </section>

        {nextWords.length > 0 && (
          <section aria-labelledby="fx-words">
            <div className="fx-head">
              <h2 id="fx-words">{t('home.nextWords')}</h2>
              <Link to="/words">{t('home.viewAll')}</Link>
            </div>
            <ul className="fx-rows">
              {nextWords.map(({ w, i, card }) => (
                <li key={i}>
                  <Link to={`/words/${i}`}>
                    <span className="fx-thumb" aria-hidden="true">
                      {w.en.charAt(0).toUpperCase()}
                    </span>
                    <span className="cell-text">
                      <b lang="en">{w.en}</b>
                      <small lang={lang}>{nativeOf(w, lang)}</small>
                    </span>
                    <span className={'fx-status' + (card ? ' due' : '')}>
                      {t(card ? 'home.toRepeat' : 'home.newWord')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!pending && <AssignmentCard {...homework} />}
      </div>
    </div>
  )
}
