import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminListUsers, adminSetStudent, adminSetTeacher, type AdminUser } from '../cloud/api'
import { useCloud } from '../cloud/CloudProvider'
import { useToast } from '../hooks/useToast'
import Skeleton from './Skeleton'

/** Administrator: all accounts, and who is the teacher and the student. */
export default function AdminUsers() {
  const { t, i18n } = useTranslation()
  const { user } = useCloud()
  const toast = useToast()
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setUsers(await adminListUsers())
      setError(false)
    } catch {
      setError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const change = async (action: () => Promise<void>, ownRole: boolean, done: string) => {
    setBusy(true)
    try {
      await action()
      // my own menu depends on my role
      if (ownRole) window.location.reload()
      else {
        await load()
        toast(done)
      }
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const teacher = users?.find((u) => u.user_role === 'teacher')
  const nameOf = (u: AdminUser) => u.user_name || u.user_email
  const when = (at: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(Date.parse(at))

  return (
    <div className="stack">
      {error && <p className="card bad-t">{t('cloud.failed')}</p>}
      {users === null && !error && <Skeleton cards={2} />}
      {users && (
        <>
          <p className="group-h">{t('admin.count', { count: users.length })}</p>
          <ul className="group users">
            {users.map((u) => {
              const isTeacher = u.user_role === 'teacher'
              const isStudent = !!teacher && u.teacher_id === teacher.user_id
              const self = u.user_id === user?.id
              return (
                <li key={u.user_id} className="cell user-row">
                  <span className="cell-text">
                    <b>{nameOf(u)}</b>
                    <small>{u.user_email}</small>
                    <small>
                      {u.last_sign_in
                        ? t('admin.lastSignIn', { when: when(u.last_sign_in) })
                        : t('admin.never')}
                    </small>
                  </span>
                  <span className="user-tags">
                    {u.user_is_admin && <span className="lvl">{t('admin.admin')}</span>}
                    {isTeacher && <span className="lvl learned">{t('admin.teacher')}</span>}
                    {isStudent && <span className="lvl learning">{t('admin.student')}</span>}
                  </span>
                  <span className="user-actions">
                    {!isTeacher && (
                      <button
                        className="btn small"
                        disabled={busy}
                        onClick={() => {
                          if (confirm(t('admin.confirmTeacher', { name: nameOf(u) })))
                            void change(
                              () => adminSetTeacher(u.user_id),
                              self || teacher?.user_id === user?.id,
                              t('toast.teacher', { name: nameOf(u) }),
                            )
                        }}
                      >
                        {t('admin.makeTeacher')}
                      </button>
                    )}
                    {!isTeacher && !isStudent && (
                      <button
                        className="btn small"
                        disabled={busy || !teacher}
                        onClick={() =>
                          void change(
                            () => adminSetStudent(u.user_id),
                            false,
                            t('toast.student', { name: nameOf(u) }),
                          )
                        }
                      >
                        {t('admin.makeStudent')}
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
          {!teacher && <p className="group-f">{t('admin.noTeacher')}</p>}
        </>
      )}
    </div>
  )
}
