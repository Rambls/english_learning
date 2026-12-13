import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp, computeStats } from '../store'
import { PRACTICE } from '../practice'
import Icon from './Icon'
import AssignmentCard from './AssignmentCard'

function Ring({ value, total }: { value: number; total: number }) {
  const { t } = useTranslation()
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg
      viewBox="0 0 120 120"
      className="ring"
      role="img"
      aria-label={t('home.ringLabel', { learned: value, total })}
    >
      <circle cx="60" cy="60" r={r} className="ring-bg" />
      <circle
        cx="60"
        cy="60"
        r={r}
        className="ring-fg"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / total)}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="60" textAnchor="middle" className="ring-n">
        {value}
      </text>
      <text x="60" y="78" textAnchor="middle" className="ring-t">
        {t('home.ringOf', { total })}
      </text>
    </svg>
  )
}

export default function Home() {
  const { t } = useTranslation()
  const { state } = useApp()
  const s = computeStats(state)
  const goal = state.set.goal
  const goalPct = Math.min(100, Math.round((s.today / goal) * 100))
  // what the next session will hold: due words first, then new ones
  const review = Math.min(s.due, state.set.size)
  const fresh = Math.min(s.fresh, state.set.size - review)
  return (
    <div className="home-grid">
      <div className="stack">
        <section className="card today" aria-labelledby="h-today">
          <div className="between">
            <h2 id="h-today" className="today-t">
              {t('home.today')}
            </h2>
            <span className="streak">
              <Icon name="flame" size={18} /> {s.streak} {t('home.streak', { count: s.streak })}
            </span>
          </div>
          <p className="muted">
            {review + fresh > 0 ? t('home.plan', { review, fresh }) : t('home.allDone')}
          </p>
          <Link className="btn primary wide big" to="/practice/cards">
            {t('home.start')} <Icon name="right" size={20} />
          </Link>
          <div className="between small-note">
            <span>{t('home.goal')}</span>
            <span className="muted">{t('home.goalCount', { today: s.today, goal })}</span>
          </div>
          <div
            className="mini-bar big"
            role="progressbar"
            aria-label={t('home.goal')}
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(s.today, goal)}
          >
            <i style={{ width: `${goalPct}%` }} />
          </div>
          {goalPct >= 100 && (
            <p className="ok-t">
              <Icon name="check" size={18} /> {t('home.goalDone')}
            </p>
          )}
        </section>

        <AssignmentCard />

        <section className="card hero" aria-labelledby="h-progress">
          <Ring value={s.learned} total={s.total} />
          <div className="hero-side">
            <h2 id="h-progress" className="h-sm">
              {t('home.progress')}
            </h2>
            <ul className="legend">
              <li>
                <i className="dot learned" aria-hidden="true" /> {t('status.learned')} <b>{s.learned}</b>
              </li>
              <li>
                <i className="dot learning" aria-hidden="true" /> {t('status.learning')} <b>{s.learning}</b>
              </li>
              <li>
                <i className="dot new" aria-hidden="true" /> {t('status.new')} <b>{s.fresh}</b>
              </li>
            </ul>
          </div>
        </section>
      </div>

      <section aria-labelledby="h-start">
        <h2 id="h-start" className="group-h">
          {t('home.exercises', { count: state.set.size })}
        </h2>
        <ul className="group">
          {PRACTICE.map(({ mode, icon, color }) => (
            <li key={mode}>
              <Link className="cell cell-btn" to={`/practice/${mode}`}>
                <span className={'cell-icon ' + color}>
                  <Icon name={icon} size={18} />
                </span>
                <span className="cell-text">
                  <b>{t(`practice.${mode}.title`)}</b>
                  <small>{t(`practice.${mode}.text`)}</small>
                </span>
                <Icon name="chev" size={18} className="chev" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="group-f">{t('home.order')}</p>
      </section>
    </div>
  )
}
