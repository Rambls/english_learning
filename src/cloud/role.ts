import { createContext, useContext } from 'react'
import { db } from './client'

export type Role = 'teacher' | 'student'

export interface Me {
  role: Role
  name: string
  /** The owner: may manage users, on top of the role. */
  admin: boolean
}

export interface ProfileValue extends Me {
  setName: (name: string) => void
}

export const ProfileContext = createContext<ProfileValue>({
  role: 'student',
  name: '',
  admin: false,
  setName: () => {},
})
export const useProfile = (): ProfileValue => useContext(ProfileContext)
export const useRole = (): Role => useContext(ProfileContext).role

const key = (userId: string) => `vocab-profile-${userId}`

/** The role is set in the database by an administrator; the last known values are used offline. */
export async function loadProfile(userId: string): Promise<Me> {
  const { data, error } = await db()
    .from('profiles')
    .select('role,name,is_admin')
    .eq('id', userId)
    .maybeSingle()
  const asMe = (raw: unknown): Me => {
    const r = (raw ?? {}) as { role?: unknown; name?: unknown; is_admin?: unknown; admin?: unknown }
    return {
      role: r.role === 'teacher' ? 'teacher' : 'student',
      name: typeof r.name === 'string' ? r.name : '',
      admin: r.is_admin === true || r.admin === true,
    }
  }
  if (!error) {
    const me = asMe(data)
    try {
      localStorage.setItem(key(userId), JSON.stringify(me))
    } catch {
      /* no offline copy */
    }
    return me
  }
  try {
    return asMe(JSON.parse(localStorage.getItem(key(userId)) ?? 'null'))
  } catch {
    return asMe(null)
  }
}
