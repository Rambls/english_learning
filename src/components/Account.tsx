import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, TextInput } from '@mantine/core'
import { cloudEnabled, supabase } from '../cloud/client'
import { useCloud } from '../cloud/CloudProvider'
import { fetchPeople, renameMe, type People } from '../cloud/api'
import { useProfile } from '../cloud/role'
import { useToast } from '../hooks/useToast'

/** Sign in, sync status, and the links between teachers and students. */
export default function Account() {
  const { t } = useTranslation()
  const { user } = useCloud()
  if (!cloudEnabled) return <p className="card muted">{t('cloud.notConfigured')}</p>
  return user ? <SignedIn userId={user.id} email={user.email} /> : null
}

function SignedIn({ userId, email }: { userId: string; email: string }) {
  const { t } = useTranslation()
  const { sync } = useCloud()
  const toast = useToast()
  const { role, setName: setHeaderName } = useProfile()
  const [people, setPeople] = useState<People | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const p = await fetchPeople(userId)
      setPeople(p)
      setName(p.me?.name ?? '')
    } catch {
      setError(t('cloud.failed'))
    }
  }, [userId, t])

  useEffect(() => {
    void load()
  }, [load])

  const linked = role === 'teacher' ? people?.students : people?.teachers

  return (
    <div className="stack">
      <section className="card account">
        <p>
          <b>{email}</b>
        </p>
        <p>{t(`cloud.role.${role}`)}</p>
        {linked && linked.length > 0 && (
          <p className="muted">
            {t(role === 'teacher' ? 'cloud.yourStudent' : 'cloud.yourTeacher', {
              name: linked.map((p) => p.name || '—').join(', '),
            })}
          </p>
        )}
        <p className={sync === 'error' ? 'bad-t' : 'muted'} role="status">
          {t(`cloud.sync.${sync}`)}
        </p>
        <div className="code-form">
          <TextInput
            aria-label={t('cloud.name')}
            placeholder={t('cloud.name')}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            variant="light"
            onClick={() => {
              setError('')
              renameMe(userId, name.trim())
                .then(() => setHeaderName(name.trim()))
                .then(load)
                .then(() => toast(t('toast.nameSaved')))
                .catch(() => setError(t('cloud.failed')))
            }}
          >
            {t('info.save')}
          </Button>
        </div>
        <Button variant="default" onClick={() => void supabase?.auth.signOut()}>
          {t('cloud.signOut')}
        </Button>
      </section>
      <div role="alert">{error && <p className="bad-t">{error}</p>}</div>
    </div>
  )
}
