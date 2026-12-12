import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cloudEnabled, supabase } from '../cloud/client'
import { clearWordCache, loadCatalog } from '../cloud/words'
import { SignIn } from './Account'

/** Nothing of the app is shown without a signed-in user and the words loaded from the database. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  // undefined: still checking; null: signed out
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') clearWordCache()
      setUserId(session?.user.id ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!cloudEnabled) return <Screen>{t('gate.notConfigured')}</Screen>
  if (userId === undefined) return <Screen>{t('gate.loading')}</Screen>
  if (userId === null) {
    return (
      <main className="gate">
        <h1>{t('app.brand')}</h1>
        <SignIn />
      </main>
    )
  }
  return <Catalog key={userId}>{children}</Catalog>
}

function Catalog({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'loading' | 'ok' | 'empty' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadCatalog()
      .then((result) => !cancelled && setStatus(result))
      .catch(() => !cancelled && setStatus('error'))
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (status === 'ok') return children
  if (status === 'loading') return <Screen>{t('gate.loading')}</Screen>
  return (
    <Screen>
      {status === 'empty' ? t('gate.noWords') : t('gate.loadFailed')}
      <span className="row">
        <button
          className="btn primary"
          onClick={() => {
            setStatus('loading')
            setAttempt((n) => n + 1)
          }}
        >
          {t('gate.retry')}
        </button>
        <button className="btn" onClick={() => void supabase?.auth.signOut()}>
          {t('cloud.signOut')}
        </button>
      </span>
    </Screen>
  )
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="gate">
      <div className="card center" role="status">
        {children}
      </div>
    </main>
  )
}
