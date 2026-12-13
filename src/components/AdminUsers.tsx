import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Chip } from '@mantine/core'
import { adminLink, adminListUsers, adminSetRole, adminUnlink, type AdminUser } from '../cloud/api'
import { useCloud } from '../cloud/CloudProvider'
import { useToast } from '../hooks/useToast'
import Skeleton from './Skeleton'

const nameOf = (u: AdminUser) => u.user_name || u.user_email

/** Administrator: all accounts, their roles, and which teachers lead which students. */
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

  const teachers = users?.filter((u) => u.user_role === 'teacher') ?? []
  const studentsOf = (id: string) => users?.filter((u) => u.teacher_ids.includes(id)) ?? []
  const when = (at: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(Date.parse(at))

  const setRole = (u: AdminUser) => {
    const role = u.user_role === 'teacher' ? 'student' : 'teacher'
    const losesLinks = role === 'student' ? studentsOf(u.user_id).length > 0 : u.teacher_ids.length > 0
    if (losesLinks && !confirm(t('admin.confirmRole', { name: nameOf(u) }))) return
    void change(
      () => adminSetRole(u.user_id, role),
      u.user_id === user?.id,
      t(role === 'teacher' ? 'toast.teacher' : 'toast.student', { name: nameOf(u) }),
    )
  }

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
              const students = isTeacher ? studentsOf(u.user_id) : []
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
                    {u.user_is_admin && (
                      <Badge color="gray" variant="light">
                        {t('admin.admin')}
                      </Badge>
                    )}
                    <Badge color={isTeacher ? '#11521f' : 'brand'} variant={isTeacher ? 'filled' : 'light'}>
                      {t(isTeacher ? 'admin.teacher' : 'admin.student')}
                    </Badge>
                  </span>
                  <span className="user-actions">
                    <Button variant="light" disabled={busy} onClick={() => setRole(u)}>
                      {t(isTeacher ? 'admin.makeStudent' : 'admin.makeTeacher')}
                    </Button>
                  </span>

                  {isTeacher ? (
                    <p className="user-links muted small-note">
                      {students.length
                        ? t('admin.students', { name: students.map(nameOf).join(', ') })
                        : t('admin.noStudents')}
                    </p>
                  ) : (
                    <div
                      className="user-links"
                      role="group"
                      aria-label={t('admin.teachersOf', { name: nameOf(u) })}
                    >
                      <span className="muted small-note">{t('admin.teachers')}</span>
                      {teachers.length === 0 && (
                        <span className="muted small-note">{t('admin.noTeacher')}</span>
                      )}
                      {teachers.map((teacher) => {
                        const linked = u.teacher_ids.includes(teacher.user_id)
                        return (
                          <Chip
                            key={teacher.user_id}
                            checked={linked}
                            disabled={busy}
                            onChange={() =>
                              void change(
                                () => (linked ? adminUnlink : adminLink)(teacher.user_id, u.user_id),
                                false,
                                t(linked ? 'toast.unlinked' : 'toast.linked', {
                                  teacher: nameOf(teacher),
                                  student: nameOf(u),
                                }),
                              )
                            }
                          >
                            {nameOf(teacher)}
                          </Chip>
                        )
                      })}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
