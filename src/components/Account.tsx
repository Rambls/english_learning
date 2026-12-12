import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase, cloudEnabled } from '../cloud/client'
import { useCloud } from '../cloud/CloudProvider'
import { fetchPeople, joinTeacher, renameMe, unlink, type People, type Profile } from '../cloud/api'
import { copyText } from '../lib/clipboard'

/** Sign in, sync status, and the links between teachers and students. */
export default function Account() {
  const { t } = useTranslation()
  const { user } = useCloud()
  if (!cloudEnabled) return <p className="card muted">{t('cloud.notConfigured')}</p>
  return user ? <SignedIn userId={user.id} email={user.email} /> : <SignIn />
}

export function SignIn() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMessage(null)
    const { data, error } = creating
      ? await supabase.auth.signUp({ email, password, options: { data: { name } } })
      : await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMessage({ error: true, text: error.message })
    else if (creating && !data.session) setMessage({ error: false, text: t('cloud.confirmEmail') })
  }

  const google = async () => {
    if (!supabase) return
    setMessage(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    })
    if (error) setMessage({ error: true, text: error.message })
  }
  const fromFile = window.location.protocol === 'file:'

  return (
    <form className="card account" onSubmit={(e) => void submit(e)}>
      <h2 className="h-sm">{creating ? t('cloud.createTitle') : t('cloud.signInTitle')}</h2>
      <p className="muted small-note">{t('cloud.why')}</p>
      {fromFile ? (
        <p className="muted small-note">{t('cloud.googleNeedsSite')}</p>
      ) : (
        <button className="btn" type="button" onClick={() => void google()}>
          {t('cloud.google')}
        </button>
      )}
      <p className="muted small-note center">{t('cloud.or')}</p>
      {creating && (
        <input
          className="input"
          aria-label={t('cloud.name')}
          placeholder={t('cloud.name')}
          autoComplete="name"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      <input
        className="input"
        type="email"
        required
        aria-label={t('cloud.email')}
        placeholder={t('cloud.email')}
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        className="input"
        type="password"
        required
        minLength={6}
        aria-label={t('cloud.password')}
        placeholder={t('cloud.password')}
        autoComplete={creating ? 'new-password' : 'current-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button className="btn primary" type="submit" disabled={busy}>
        {creating ? t('cloud.create') : t('cloud.signIn')}
      </button>
      <button className="btn ghost" type="button" onClick={() => setCreating((c) => !c)}>
        {creating ? t('cloud.haveAccount') : t('cloud.noAccount')}
      </button>
      <div role="status">{message && <p className={message.error ? 'bad-t' : 'ok-t'}>{message.text}</p>}</div>
    </form>
  )
}

function SignedIn({ userId, email }: { userId: string; email: string }) {
  const { t } = useTranslation()
  const { sync } = useCloud()
  const [people, setPeople] = useState<People | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const fail = useCallback(
    (e: unknown) => {
      const message = e instanceof Error ? e.message : String(e)
      if (message.includes('unknown-code')) setError(t('cloud.unknownCode'))
      else if (message.includes('own-code')) setError(t('cloud.ownCode'))
      else setError(message)
    },
    [t],
  )
  const load = useCallback(async () => {
    try {
      const p = await fetchPeople(userId)
      setPeople(p)
      setName(p.me?.name ?? '')
    } catch (e) {
      fail(e)
    }
  }, [userId, fail])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (action: () => Promise<void>) => {
    setError('')
    try {
      await action()
      await load()
    } catch (e) {
      fail(e)
    }
  }

  const list = (title: string, items: Profile[], remove: (p: Profile) => Promise<void>) => (
    <section className="card account">
      <h2 className="h-sm">{title}</h2>
      {items.length === 0 && <p className="muted small-note">{t('cloud.nobody')}</p>}
      <ul className="picked">
        {items.map((p) => (
          <li key={p.id}>
            <b>{p.name || p.invite_code}</b>
            <button className="btn small danger" onClick={() => void run(() => remove(p))}>
              {t('cloud.unlink')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <div className="stack">
      <section className="card account">
        <p>
          <b>{email}</b>
        </p>
        <p className={sync === 'error' ? 'bad-t' : 'muted'} role="status">
          {t(`cloud.sync.${sync}`)}
        </p>
        <div className="code-form">
          <input
            className="input small"
            aria-label={t('cloud.name')}
            placeholder={t('cloud.name')}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn small" onClick={() => void run(() => renameMe(userId, name.trim()))}>
            {t('info.save')}
          </button>
        </div>
        <button className="btn" onClick={() => void supabase?.auth.signOut()}>
          {t('cloud.signOut')}
        </button>
      </section>

      <section className="card account">
        <h2 className="h-sm">{t('cloud.myCode')}</h2>
        <p className="invite">{people?.me?.invite_code ?? '…'}</p>
        <p className="muted small-note">{t('cloud.myCodeHint')}</p>
        <button
          className="btn small"
          onClick={async () => {
            if (people?.me && (await copyText(people.me.invite_code))) setCopied(true)
          }}
        >
          {copied ? t('sync.copied') : t('teacher.copyCode')}
        </button>
        <h2 className="h-sm">{t('cloud.addTeacher')}</h2>
        <form
          className="code-form"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await joinTeacher(code)
              setCode('')
            })
          }}
        >
          <input
            className="input small"
            required
            aria-label={t('cloud.teacherCode')}
            placeholder={t('cloud.teacherCode')}
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="btn primary small" type="submit">
            {t('cloud.add')}
          </button>
        </form>
      </section>

      <div role="alert">{error && <p className="bad-t">{error}</p>}</div>
      {list(t('cloud.teachers'), people?.teachers ?? [], (p) => unlink(p.id, userId))}
      {list(t('cloud.students'), people?.students ?? [], (p) => unlink(userId, p.id))}
    </div>
  )
}
