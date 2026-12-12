import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../cloud/client'
import { LOCALES, type LocaleCode } from '../locales'
import { LOGIN_LOCALE_KEY } from '../storage'
import Icon from './Icon'

type Message = { error: boolean; text: string } | null

/** Google's "G" mark, as required for a "Continue with Google" button. */
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6C12.2 13.6 17.6 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.2-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"
      />
      <path
        fill="#FBBC05"
        d="M10.4 28.8c-.5-1.5-.8-3.1-.8-4.8s.3-3.3.8-4.8l-7.8-6C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.4 0-11.8-4.1-13.6-9.8l-7.8 6C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  )
}

export default function LoginPage() {
  const { t, i18n } = useTranslation()
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const fromFile = window.location.protocol === 'file:'

  const explain = (error: string) => {
    if (error.includes('Invalid login credentials')) return t('login.invalid')
    if (error.includes('already registered')) return t('login.exists')
    if (error.includes('Email not confirmed')) return t('cloud.confirmEmail')
    return error
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMessage(null)
    const { data, error } = creating
      ? await supabase.auth.signUp({ email, password, options: { data: { name } } })
      : await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMessage({ error: true, text: explain(error.message) })
    else if (creating && !data.session) setMessage({ error: false, text: t('cloud.confirmEmail') })
  }

  const google = async () => {
    if (!supabase) return
    setMessage(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    })
    if (error) setMessage({ error: true, text: explain(error.message) })
  }

  const chooseLanguage = (code: LocaleCode) => {
    try {
      localStorage.setItem(LOGIN_LOCALE_KEY, code)
    } catch {
      /* the choice just will not be remembered */
    }
    void i18n.changeLanguage(code)
    document.documentElement.lang = code
  }

  const tab = (create: boolean, label: string) => (
    <button
      type="button"
      aria-pressed={creating === create}
      onClick={() => {
        setCreating(create)
        setMessage(null)
      }}
    >
      {label}
    </button>
  )

  return (
    <main className="login">
      <section className="login-hero">
        <div className="login-brand">
          <span className="login-logo">
            <Icon name="book" size={26} />
          </span>
          {t('app.brand')}
        </div>
        <h1>{t('login.tagline')}</h1>
        <ul>
          {(['login.point1', 'login.point2', 'login.point3'] as const).map((key) => (
            <li key={key}>
              <Icon name="check" size={18} /> {t(key)}
            </li>
          ))}
        </ul>
      </section>

      <section className="login-panel">
        <div className="login-lang" role="group" aria-label={t('settings.interfaceLang')}>
          {(Object.keys(LOCALES) as LocaleCode[]).map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={i18n.language === code}
              onClick={() => chooseLanguage(code)}
            >
              {LOCALES[code]}
            </button>
          ))}
        </div>

        <form className="login-card" onSubmit={(e) => void submit(e)}>
          <h2>{creating ? t('cloud.createTitle') : t('login.welcome')}</h2>

          {fromFile ? (
            <p className="muted small-note">{t('cloud.googleNeedsSite')}</p>
          ) : (
            <button className="btn google" type="button" onClick={() => void google()}>
              <GoogleMark /> {t('cloud.google')}
            </button>
          )}
          <p className="divider">{t('cloud.or')}</p>

          <div className="seg login-tabs">
            {tab(false, t('cloud.signIn'))}
            {tab(true, t('cloud.create'))}
          </div>

          {creating && (
            <label className="field">
              <span>{t('cloud.name')}</span>
              <input
                className="input"
                autoComplete="name"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label className="field">
            <span>{t('cloud.email')}</span>
            <input
              className="input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="field">
            <label htmlFor="password">{t('cloud.password')}</label>
            <div className="password">
              <input
                id="password"
                className="input"
                type={visible ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={creating ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon-btn"
                aria-pressed={visible}
                aria-label={t('login.showPassword')}
                title={t('login.showPassword')}
                onClick={() => setVisible((v) => !v)}
              >
                <Icon name="eye" size={20} />
              </button>
            </div>
          </div>

          <div role="alert">{message?.error && <p className="login-note bad">{message.text}</p>}</div>
          <div role="status">
            {message && !message.error && <p className="login-note ok">{message.text}</p>}
          </div>

          <button className="btn primary wide" type="submit" disabled={busy}>
            {busy ? t('gate.loading') : creating ? t('cloud.create') : t('cloud.signIn')}
          </button>
        </form>
      </section>
    </main>
  )
}
