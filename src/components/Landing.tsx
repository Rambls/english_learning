import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import { INTERVALS } from '../domain/progress'
import { PRACTICE } from '../practice'
import Icon from './Icon'
import LanguageSwitch from './LanguageSwitch'
import { LOGIN_HASH } from './SignedOut'

/** The word on the illustration card: content, not interface text, so it is not translated. */
const SAMPLE = { word: 'curious', ipa: '/ˈkjʊəriəs/', translation: 'цікавий' }

const STEPS = ['answer', 'spread', 'due'] as const
const TEACHER_POINTS = ['assign', 'progress', 'hard'] as const

/** Public page for signed-out visitors. */
export default function Landing() {
  const { t } = useTranslation()

  return (
    <div className="landing">
      <header className="lp-header">
        <span className="lp-brand">
          <span className="lp-logo">
            <Icon name="book" size={22} />
          </span>
          {t('app.brand')}
        </span>
        <div className="lp-lang">
          <LanguageSwitch />
        </div>
        <Button className="lp-signin" variant="default" component="a" href={LOGIN_HASH}>
          {t('cloud.signIn')}
        </Button>
      </header>

      <main tabIndex={-1}>
        <section className="lp-hero">
          <div className="lp-intro">
            <h1>{t('login.tagline')}</h1>
            <p>{t('landing.lead')}</p>
            <Button size="lg" component="a" href={LOGIN_HASH} rightSection={<Icon name="right" />}>
              {t('landing.start')}
            </Button>
            <p className="muted lp-note">{t('landing.startNote')}</p>
          </div>

          <figure className="lp-demo">
            <figcaption className="sr-only">{t('landing.sample')}</figcaption>
            <div className="card lp-flash">
              <span className="lp-word" lang="en">
                {SAMPLE.word}
              </span>
              <span className="muted">{SAMPLE.ipa}</span>
              <span className="lp-translation" lang="uk">
                {SAMPLE.translation}
              </span>
              <div className="lp-answers" aria-hidden="true">
                <span className="lp-answer no">
                  <Icon name="repeat" size={16} /> {t('card.stillLearning')}
                </span>
                <span className="lp-answer yes">
                  <Icon name="check" size={16} /> {t('card.know')}
                </span>
              </div>
            </div>
          </figure>
        </section>

        <section aria-labelledby="lp-modes">
          <h2 id="lp-modes">{t('landing.modesTitle')}</h2>
          <ul className="lp-grid">
            {PRACTICE.map((p) => (
              <li key={p.mode} className="card">
                <span className={'cell-icon ' + p.color}>
                  <Icon name={p.icon} />
                </span>
                <h3>{t(`practice.${p.mode}.title`)}</h3>
                <p className="muted">{t(`practice.${p.mode}.text`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="lp-repeat">
          <h2 id="lp-repeat">{t('landing.repeatTitle')}</h2>
          <ol className="lp-grid lp-steps">
            {STEPS.map((step) => (
              <li key={step} className="card">
                <h3>{t(`landing.steps.${step}.title`)}</h3>
                <p className="muted">{t(`landing.steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
          <div className="lp-ladder">
            <span className="muted">{t('landing.ladder')}</span>
            <ol>
              {INTERVALS.slice(1).map((days) => (
                <li key={days}>{t('landing.days', { count: days })}</li>
              ))}
            </ol>
          </div>
        </section>

        <section className="card lp-teacher" aria-labelledby="lp-teachers">
          <div>
            <span className="cell-icon blue">
              <Icon name="teacher" />
            </span>
            <h2 id="lp-teachers">{t('landing.teacherTitle')}</h2>
          </div>
          <ul>
            {TEACHER_POINTS.map((point) => (
              <li key={point}>
                <Icon name="check" size={18} /> {t(`landing.teacher.${point}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className="card hero-surface lp-final" aria-labelledby="lp-final">
          <h2 id="lp-final">{t('landing.finalTitle')}</h2>
          <Button size="lg" variant="white" color="dark" component="a" href={LOGIN_HASH}>
            {t('landing.start')}
          </Button>
        </section>
      </main>

      <footer className="lp-footer muted">{t('app.brand')}</footer>
    </div>
  )
}
