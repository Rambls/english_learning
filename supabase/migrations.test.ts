import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

// All migrations run, in order, on an in-memory Postgres. Only Supabase's `auth` schema and roles are stubbed.
const DIR = new URL('./migrations/', import.meta.url)
const migrations = readdirSync(DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort()
const TEACHER = '00000000-0000-0000-0000-00000000000a'
const STUDENT = '00000000-0000-0000-0000-00000000000b'
const STRANGER = '00000000-0000-0000-0000-00000000000c'
let db: PGlite

/** Runs a query the way Supabase does for a signed-in user (or anonymously). */
async function as<T = Record<string, unknown>>(user: string | null, sql: string): Promise<T[]> {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user ?? ''}', false);`)
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role')
  }
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
  `)
  for (const file of migrations) await db.exec(readFileSync(new URL(file, DIR), 'utf8'))
  await db.exec(`insert into auth.users values
    ('${TEACHER}', '{"name":"Olena"}'), ('${STUDENT}', '{"name":"Vlad"}'), ('${STRANGER}', '{"full_name":"Google User"}')`)
  await as(STUDENT, `insert into progress (word, box, due) values ('tall', 3, 1)`)
}, 60_000)

describe('migration files', () => {
  it('are named <14-digit timestamp>_<name>.sql with unique timestamps', () => {
    expect(migrations.length).toBeGreaterThan(0)
    for (const file of migrations) expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/)
    expect(new Set(migrations.map((f) => f.slice(0, 14))).size).toBe(migrations.length)
  })
})

describe('word catalog', () => {
  it('contains the seed words with fixed positions', async () => {
    const rows = await as<{ n: number; max: number }>(
      STUDENT,
      'select count(*)::int n, max(position)::int max from words',
    )
    expect(rows).toEqual([{ n: 204, max: 203 }])
  })
  it('is readable only when signed in, and never writable from the app', async () => {
    await expect(as(null, 'select * from words')).rejects.toThrow(/permission denied/)
    await expect(as(STUDENT, `update words set en = 'x'`)).rejects.toThrow(/permission denied/)
    await expect(as(STUDENT, 'delete from words')).rejects.toThrow(/permission denied/)
  })
})

describe('database access rules', () => {
  it('creates a profile with an invite code for each account', async () => {
    const [me] = await as<{ name: string; invite_code: string }>(TEACHER, 'select * from profiles')
    expect(me.name).toBe('Olena')
    expect(me.invite_code).toHaveLength(10)
  })

  it('takes the name from a Google account too', async () => {
    expect(await as(STRANGER, 'select name from profiles')).toEqual([{ name: 'Google User' }])
  })

  it('keeps account data private, even from the teacher', async () => {
    await as(STUDENT, `insert into user_data (data) values ('{"mem":{}}')`)
    expect(await as(TEACHER, 'select * from user_data')).toEqual([])
    await as(TEACHER, `update user_data set data = '{}'`)
    expect(await as(STUDENT, 'select data from user_data')).toEqual([{ data: { mem: {} } }])
  })

  it('gives anonymous visitors nothing', async () => {
    for (const table of ['profiles', 'progress', 'assignments', 'teacher_students', 'user_data']) {
      await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/)
    }
  })

  it('hides a student from everyone until the student joins', async () => {
    expect(await as(TEACHER, 'select * from progress')).toEqual([])
    await expect(
      as(TEACHER, `insert into assignments (student_id, words) values ('${STUDENT}', '{tall}')`),
    ).rejects.toThrow(/row-level security/)
    await expect(
      as(TEACHER, `insert into teacher_students values ('${TEACHER}', '${STUDENT}')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('lets the student join by code, then the teacher reads progress and assigns words', async () => {
    const [{ invite_code }] = await as<{ invite_code: string }>(TEACHER, 'select invite_code from profiles')
    await as(STUDENT, `select join_teacher('${invite_code.toUpperCase()}')`)
    expect(await as(TEACHER, 'select word from progress')).toEqual([{ word: 'tall' }])
    await as(TEACHER, `insert into assignments (student_id, words) values ('${STUDENT}', '{tall,mess}')`)
    expect(await as(STUDENT, 'select words from assignments')).toEqual([{ words: ['tall', 'mess'] }])
    expect(await as(STRANGER, 'select * from assignments')).toEqual([])
    expect(await as(STRANGER, 'select * from progress')).toEqual([])
  })

  it('rejects a wrong or own invite code and more than five words', async () => {
    await expect(as(STUDENT, `select join_teacher('nope')`)).rejects.toThrow(/unknown-code/)
    const [{ invite_code }] = await as<{ invite_code: string }>(STRANGER, 'select invite_code from profiles')
    await expect(as(STRANGER, `select join_teacher('${invite_code}')`)).rejects.toThrow(/own-code/)
    await expect(
      as(TEACHER, `insert into assignments (student_id, words) values ('${STUDENT}', '{a,b,c,d,e,f}')`),
    ).rejects.toThrow(/check constraint/)
  })

  it('lets nobody write another user’s progress', async () => {
    await expect(
      as(TEACHER, `insert into progress (user_id, word, box, due) values ('${STUDENT}', 'x', 1, 1)`),
    ).rejects.toThrow(/row-level security/)
    await as(TEACHER, `update progress set box = 0`)
    await as(TEACHER, `delete from progress`)
    expect(await as(STUDENT, 'select box from progress')).toEqual([{ box: 3 }])
  })

  it('lets only the student write assignment results, and the teacher read them', async () => {
    const [{ id }] = await as<{ id: string }>(STUDENT, 'select id from assignments')
    const insert = `insert into assignment_results values ('${id}', 'tall', 1, 0)`
    await expect(as(TEACHER, insert)).rejects.toThrow(/row-level security/)
    await as(STUDENT, insert)
    expect(await as(TEACHER, 'select word, ok from assignment_results')).toEqual([{ word: 'tall', ok: 1 }])
    expect(await as(STRANGER, 'select * from assignment_results')).toEqual([])
  })

  it('stops the teacher from reading progress after the student leaves', async () => {
    await as(STUDENT, 'delete from teacher_students')
    expect(await as(TEACHER, 'select * from progress')).toEqual([])
  })
})
