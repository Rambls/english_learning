import { db } from './client'
import type { ProgressRow } from './sync'

/** Throws the server error, otherwise returns the data. */
function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const CHUNK = 500

export async function fetchProgress(userId: string): Promise<ProgressRow[]> {
  return unwrap(
    await db().from('progress').select('word,box,due,mistakes,updated_at').eq('user_id', userId),
  ) as ProgressRow[]
}

export async function upsertProgress(userId: string, rows: ProgressRow[]): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK).map((r) => ({ ...r, user_id: userId }))
    unwrap(await db().from('progress').upsert(chunk, { onConflict: 'user_id,word' }))
  }
}

export async function removeProgress(userId: string, words: string[]): Promise<void> {
  if (words.length) unwrap(await db().from('progress').delete().eq('user_id', userId).in('word', words))
}

export interface Profile {
  id: string
  name: string
  invite_code: string
}

export interface People {
  me: Profile | null
  teachers: Profile[]
  students: Profile[]
}

export async function fetchPeople(userId: string): Promise<People> {
  const links = unwrap(await db().from('teacher_students').select('teacher_id,student_id')) as Array<{
    teacher_id: string
    student_id: string
  }>
  const profiles = unwrap(await db().from('profiles').select('id,name,invite_code')) as Profile[]
  const byId = new Map(profiles.map((p) => [p.id, p]))
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((p): p is Profile => !!p)
  return {
    me: byId.get(userId) ?? null,
    teachers: pick(links.filter((l) => l.student_id === userId).map((l) => l.teacher_id)),
    students: pick(links.filter((l) => l.teacher_id === userId).map((l) => l.student_id)),
  }
}

export async function renameMe(userId: string, name: string): Promise<void> {
  unwrap(await db().from('profiles').update({ name }).eq('id', userId))
}

export interface CloudAssignment {
  id: string
  teacher_id: string
  student_id: string
  words: string[]
  note: string
  created_at: string
  assignment_results: Array<{ word: string; ok: number; miss: number }>
}

export async function fetchUserData(userId: string): Promise<unknown> {
  const row = unwrap(await db().from('user_data').select('data').eq('user_id', userId).maybeSingle())
  return (row as { data: unknown } | null)?.data ?? null
}

export async function saveUserData(userId: string, data: unknown): Promise<void> {
  unwrap(
    await db()
      .from('user_data')
      .upsert({ user_id: userId, data, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }),
  )
}

/** Assignments I sent or received, newest first; optionally only those of one student. */
export async function fetchAssignments(studentId?: string): Promise<CloudAssignment[]> {
  let query = db()
    .from('assignments')
    .select('id,teacher_id,student_id,words,note,created_at,assignment_results(word,ok,miss)')
    .order('created_at', { ascending: false })
    .limit(50)
  if (studentId) query = query.eq('student_id', studentId)
  return unwrap(await query) as CloudAssignment[]
}

export async function sendAssignment(studentId: string, words: string[], note: string): Promise<void> {
  unwrap(await db().from('assignments').insert({ student_id: studentId, words, note }))
}

export async function deleteAssignment(id: string): Promise<void> {
  unwrap(await db().from('assignments').delete().eq('id', id))
}

export interface AdminUser {
  user_id: string
  user_email: string
  user_name: string
  user_role: 'teacher' | 'student'
  user_is_admin: boolean
  teacher_ids: string[]
  last_sign_in: string | null
}

/** Administrator only: the database refuses these calls for everyone else. */
export async function adminListUsers(): Promise<AdminUser[]> {
  return unwrap(await db().rpc('admin_list_users')) as AdminUser[]
}

export async function adminSetRole(userId: string, role: 'teacher' | 'student'): Promise<void> {
  unwrap(await db().rpc('admin_set_role', { target: userId, new_role: role }))
}

export async function adminLink(teacher: string, student: string): Promise<void> {
  unwrap(await db().rpc('admin_link', { teacher, student }))
}

export async function adminUnlink(teacher: string, student: string): Promise<void> {
  unwrap(await db().rpc('admin_unlink', { teacher, student }))
}

export async function saveResult(
  assignmentId: string,
  word: string,
  ok: number,
  miss: number,
): Promise<void> {
  unwrap(
    await db()
      .from('assignment_results')
      .upsert({ assignment_id: assignmentId, word, ok, miss }, { onConflict: 'assignment_id,word' }),
  )
}
