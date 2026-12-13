import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cloudEnabled, supabase } from '../cloud/client'
import { clearWordCache, loadCatalog } from '../cloud/words'
import { ProfileContext, loadProfile, type Me } from '../cloud/role'
import SignedOut from './SignedOut'
import Skeleton from './Skeleton'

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
  if (userId === undefined) return <Loading />
  if (userId === null) return <SignedOut />
  return (
    <Catalog key={userId} userId={userId}>
      {children}
    </Catalog>
  )
}

function Catalog({ userId, children }: { userId: string; children: ReactNode }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'loading' | 'ok' | 'empty' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [me, setMe] = useState<Me>({ role: 'student', name: '', admin: false })

  useEffect(() => {
    let cancelled = false
    Promise.all([loadCatalog(), loadProfile(userId)])
      .then(([result, loaded]) => {
        if (cancelled) return
        setMe(loaded)
        setStatus(result)
      })
      .catch(() => !cancelled && setStatus('error'))
    return () => {
      cancelled = true
    }
  }, [attempt, userId])

  if (status === 'ok')
    return (
      <ProfileContext.Provider value={{ ...me, setName: (name) => setMe((m) => ({ ...m, name })) }}>
        {children}
      </ProfileContext.Provider>
    )
  if (status === 'loading') return <Loading />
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

function Loading() {
  return (
    <main className="gate wide-gate">
      <Skeleton />
    </main>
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
