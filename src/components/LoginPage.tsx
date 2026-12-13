import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Divider, PasswordInput, SegmentedControl, TextInput } from '@mantine/core'
import { supabase } from '../cloud/client'
import { inTelegram } from '../lib/telegram'
import Icon from './Icon'
import LanguageSwitch from './LanguageSwitch'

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
  const { t } = useTranslation()
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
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

  return (
    <main className="login" tabIndex={-1}>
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
        {!inTelegram() && (
          <a className="lp-back" href="#/">
            <Icon name="left" size={18} /> {t('landing.back')}
          </a>
        )}
        <LanguageSwitch />

        <form className="login-card" onSubmit={(e) => void submit(e)}>
          <h2>{creating ? t('cloud.createTitle') : t('login.welcome')}</h2>

          {/* Google refuses to sign in from the browser built into Telegram */}
          {inTelegram() ? (
            <p className="muted small-note">{t('login.telegram')}</p>
          ) : (
            <>
              {fromFile ? (
                <p className="muted small-note">{t('cloud.googleNeedsSite')}</p>
              ) : (
                <Button variant="default" leftSection={<GoogleMark />} onClick={() => void google()}>
                  {t('cloud.google')}
                </Button>
              )}
              <Divider label={t('cloud.or')} labelPosition="center" />
            </>
          )}

          <SegmentedControl
            value={creating ? 'create' : 'signin'}
            onChange={(value) => {
              setCreating(value === 'create')
              setMessage(null)
            }}
            data={[
              { value: 'signin', label: t('cloud.signIn') },
              { value: 'create', label: t('cloud.create') },
            ]}
          />

          {creating && (
            <TextInput
              label={t('cloud.name')}
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
          <TextInput
            label={t('cloud.email')}
            type="email"
            required
            withAsterisk={false}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <PasswordInput
            label={t('cloud.password')}
            required
            withAsterisk={false}
            minLength={6}
            autoComplete={creating ? 'new-password' : 'current-password'}
            visibilityToggleButtonProps={{ 'aria-label': t('login.showPassword'), tabIndex: 0 }}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div role="alert">{message?.error && <Alert color="red">{message.text}</Alert>}</div>
          <div role="status">{message && !message.error && <Alert color="green">{message.text}</Alert>}</div>

          <Button type="submit" loading={busy}>
            {creating ? t('cloud.create') : t('cloud.signIn')}
          </Button>
        </form>
      </section>
    </main>
  )
}
