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
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email text,
      created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
  `)
  for (const file of migrations) await db.exec(readFileSync(new URL(file, DIR), 'utf8'))
  await db.exec(`insert into auth.users (id, raw_user_meta_data, email) values
    ('${TEACHER}', '{"name":"Olena"}', 'teacher@x.test'), ('${STUDENT}', '{"name":"Vlad"}', 'student@x.test'),
    ('${STRANGER}', '{"full_name":"Google User"}', 'other@x.test')`)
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

  it('gives everyone the student role and lets nobody change it from the app', async () => {
    expect(await as(TEACHER, 'select role from profiles')).toEqual([{ role: 'student' }])
    await expect(as(TEACHER, `update profiles set role = 'teacher'`)).rejects.toThrow(/permission denied/)
    await expect(as(TEACHER, `select setup_pair('teacher@x.test', 'student@x.test')`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(as(TEACHER, `select join_teacher('x')`)).rejects.toThrow(/permission denied/)
    await expect(
      as(TEACHER, `insert into teacher_students values ('${TEACHER}', '${STUDENT}')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('hides the student until the pair is set up', async () => {
    expect(await as(TEACHER, 'select * from progress')).toEqual([])
    await expect(
      as(TEACHER, `insert into assignments (student_id, words) values ('${STUDENT}', '{tall}')`),
    ).rejects.toThrow(/row-level security/)
  })

  it('sets up a teacher and a student as administrator', async () => {
    await expect(db.query(`select setup_pair('nobody@x.test', 'student@x.test')`)).rejects.toThrow(
      /not signed in/,
    )
    await db.query(`select setup_pair('TEACHER@x.test', 'student@x.test')`)
    expect(await as(TEACHER, `select role from profiles where id = '${TEACHER}'`)).toEqual([
      { role: 'teacher' },
    ])
    expect(await as(STUDENT, `select role from profiles where id = '${STUDENT}'`)).toEqual([
      { role: 'student' },
    ])
  })

  it('lets the teacher read the student and assign words, and only the teacher', async () => {
    expect(await as(TEACHER, 'select word from progress')).toEqual([{ word: 'tall' }])
    await as(TEACHER, `insert into assignments (student_id, words) values ('${STUDENT}', '{tall,mess}')`)
    expect(await as(STUDENT, 'select words from assignments')).toEqual([{ words: ['tall', 'mess'] }])
    await expect(
      as(STUDENT, `insert into assignments (student_id, words) values ('${TEACHER}', '{tall}')`),
    ).rejects.toThrow(/row-level security/)
    await as(STUDENT, 'delete from assignments')
    expect(await as(STUDENT, 'select count(*)::int n from assignments')).toEqual([{ n: 1 }])
    await expect(as(STUDENT, 'delete from teacher_students')).rejects.toThrow(/permission denied/)
    expect(await as(STRANGER, 'select * from assignments')).toEqual([])
    expect(await as(STRANGER, 'select * from progress')).toEqual([])
  })

  it('rejects more than five words', async () => {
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
})

describe('administrator', () => {
  const roles = () =>
    db
      .query<{ name: string; role: string }>(`select name, role from profiles order by name`)
      .then((r) => Object.fromEntries(r.rows.map((x) => [x.name, x.role])))

  it('cannot be granted or used by ordinary accounts', async () => {
    await expect(as(STRANGER, `select make_admin('other@x.test')`)).rejects.toThrow(/permission denied/)
    await expect(as(STRANGER, `update profiles set is_admin = true`)).rejects.toThrow(/permission denied/)
    await expect(as(STRANGER, 'select * from admin_list_users()')).rejects.toThrow(/not-admin/)
    await expect(as(STRANGER, `select admin_set_role('${STRANGER}', 'teacher')`)).rejects.toThrow(/not-admin/)
    await expect(as(TEACHER, `select admin_link('${TEACHER}', '${STRANGER}')`)).rejects.toThrow(/not-admin/)
    await expect(as(TEACHER, `select admin_unlink('${TEACHER}', '${STUDENT}')`)).rejects.toThrow(/not-admin/)
    await expect(as(null, 'select * from admin_list_users()')).rejects.toThrow(/permission denied/)
  })

  it('lists every account with its email', async () => {
    await db.query(`select make_admin('OTHER@x.test')`)
    const rows = await as<{ user_email: string }>(STRANGER, 'select user_email from admin_list_users()')
    expect(rows.map((r) => r.user_email).sort()).toEqual(['other@x.test', 'student@x.test', 'teacher@x.test'])
  })

  const links = () =>
    db
      .query<{ pair: string }>(
        `select t.name || '>' || s.name pair from teacher_students l
         join profiles t on t.id = l.teacher_id join profiles s on s.id = l.student_id order by 1`,
      )
      .then((r) => r.rows.map((x) => x.pair))

  it('allows several teachers, each with several students', async () => {
    const SECOND = '00000000-0000-0000-0000-00000000000d'
    await db.exec(`insert into auth.users (id, raw_user_meta_data, email)
      values ('${SECOND}', '{"name":"Ivan"}', 'ivan@x.test')`)
    await as(STRANGER, `select admin_set_role('${STRANGER}', 'teacher')`)
    expect(await roles()).toMatchObject({ Olena: 'teacher', 'Google User': 'teacher' })

    await as(STRANGER, `select admin_link('${STRANGER}', '${STUDENT}')`) // second teacher of Vlad
    await as(STRANGER, `select admin_link('${TEACHER}', '${SECOND}')`) // second student of Olena
    await as(STRANGER, `select admin_link('${TEACHER}', '${SECOND}')`) // repeating is harmless
    expect(await links()).toEqual(['Google User>Vlad', 'Olena>Ivan', 'Olena>Vlad'])

    // both teachers see Vlad, and each sees only their own assignments
    expect(await as(TEACHER, 'select word from progress')).toEqual([{ word: 'tall' }])
    expect(await as(STRANGER, 'select word from progress')).toEqual([{ word: 'tall' }])
    await as(STRANGER, `insert into assignments (student_id, words) values ('${STUDENT}', '{loads}')`)
    expect(await as(TEACHER, 'select count(*)::int n from assignments')).toEqual([{ n: 1 }])
    expect(await as(STUDENT, 'select count(*)::int n from assignments')).toEqual([{ n: 2 }])

    const [vlad] = await as<{ teacher_ids: string[] }>(
      STRANGER,
      `select teacher_ids from admin_list_users() where user_id = '${STUDENT}'`,
    )
    expect([...vlad.teacher_ids].sort()).toEqual([TEACHER, STRANGER])
  })

  it('links only a teacher with a student, and can remove a link', async () => {
    await expect(as(STRANGER, `select admin_link('${STUDENT}', '${TEACHER}')`)).rejects.toThrow(
      /not-a-teacher/,
    )
    await expect(as(STRANGER, `select admin_link('${TEACHER}', '${STRANGER}')`)).rejects.toThrow(
      /not-a-student/,
    )
    await as(STRANGER, `select admin_unlink('${STRANGER}', '${STUDENT}')`)
    expect(await links()).toEqual(['Olena>Ivan', 'Olena>Vlad'])
    expect(await as(STRANGER, 'select word from progress')).toEqual([])
  })

  it('drops the links of the old role', async () => {
    await as(STRANGER, `select admin_set_role('${TEACHER}', 'student')`)
    expect(await links()).toEqual([])
    expect(await as(TEACHER, 'select word from progress')).toEqual([])
    await expect(as(STRANGER, `select admin_set_role('${TEACHER}', 'boss')`)).rejects.toThrow(
      /check constraint/,
    )
  })
})
