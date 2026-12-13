# Vocabulary trainer

React 18 + TypeScript + Vite app for learning English words (spaced repetition, quiz, writing, fill-in-the-blank).
Builds to one self-contained `index.html` that also works when opened from disk.

## Commands

| Command          | What it does                                   |
| ---------------- | ---------------------------------------------- |
| `npm run dev`    | Dev server with hot reload                     |
| `npm run build`  | Single-file build in `dist/index.html`         |
| `npm test`       | Unit tests (Vitest)                            |
| `npm run lint`   | ESLint (hooks rules, no hard-coded UI strings) |
| `npm run format` | Prettier                                       |
| `npm run check`  | lint + tests + build                           |

## Structure

```
src/
  domain/       pure logic, fully unit-tested: progress (reducer), session rules, queue, cloze, words
  components/   screens and UI (Shell, Home, List, Settings, Session, exercises)
  hooks/        useKeydown, useMedia
  locales/      en.json, uk.json, index.js (list of interface languages)
  data/         words.json, dict.json (content)
  types.ts      shared types (Word, Card, Settings, ProgressState, Action, Run, ItemProps…)
  i18n.ts       i18next setup      storage.ts  load/save progress      practice.ts  the four exercises
```

Routes use the URL hash so the file works without a server: `#/`, `#/words`, `#/words/:id`,
`#/settings`, `#/practice/:mode` (`cards`, `quiz`, `write`, `cloze`).

## Internationalisation

Two separate things:

- **Interface language** (`locale`, Settings → Language): texts in `src/locales/<code>.json`.
  Plurals use i18next suffixes (`_one`, `_few`, `_many`, `_other`) following each language's rules.
  The first visit picks the browser language when it is supported; otherwise English.
- **Translation language** (`learnLang`): which translation of each word is learned.
  Today only Ukrainian exists in the data (`words.json` → `tr.uk`).

**Add an interface language** (e.g. Polish): copy `en.json` to `pl.json`, translate it, then add
`pl` in `src/locales/index.ts` and in the `resources` of `src/i18n.ts`. Tests fail if a key,
a placeholder or a plural form is missing. Notes for words are per language in
`dict.json` → `note.<code>` and fall back to English.

**Add a translation language**: add a column to your sheet (header like `Polish`, `Russian` or a two-letter code such as `pl`)
and import it (see below). The language then appears automatically in Settings.

Visible text in JSX must come from `t()`: the lint rule `i18next/no-literal-string` enforces it.
Translation keys are type-checked from `en.json` (`src/i18next.d.ts`), so a wrong key is a compile error.

## Data shapes

```
words.json  [{ "en": "Tall", "tr": { "uk": "високий" }, "learned": false }]
dict.json   [{ "ipa": "/tɔːl/", "def": "…", "ex": ["…"], "note": { "en": "…", "uk": "…" } }]
progress    { cards: { [wordIndex]: { b: box 0-5, d: nextReviewTs, w: mistakes } },
              log: { "YYYY-MM-DD": answers }, mem: { [wordIndex]: "association" }, set: { …settings } }
```

## Roles: teachers and students

Every account is a **student** by default. Links are many-to-many: a teacher leads any number of students, and a
student may have several teachers.

**Owner / administrator.** A flag on top of the role. Grant it once, after that account has signed in
(Supabase → SQL Editor): `select public.make_admin('owner@example.com');`. The owner gets a **Users** page to make
accounts teachers or students and to link them. Without the UI, `select public.setup_pair('teacher@example.com',
'student@example.com');` adds one link. Do not commit real email addresses.

- **Teacher:** picks a student, sees their progress and difficult words, assigns up to five words (chosen or random),
  sees results, deletes own assignments. Teachers do not see each other's assignments.
- **Student:** sees the newest words of each teacher on Home and practises them; results are sent back.

Code: `src/components/AdminUsers.tsx`, `TeacherDashboard.tsx`, `Teacher.tsx`, `AssignmentCard.tsx`, `src/cloud/role.ts`.

## Server: accounts, sync and assignments (Supabase)

Required: the app shows only a sign-in screen until a user is signed in, and the words are read from the
`words` table. They are not part of the site build. To change the catalog, add a migration
(the first data set is generated from `supabase/seed/`; append new words, never renumber `position`).

**1. Project.** Create a free project at supabase.com, then create the tables with migrations (see below).

**2. Keys.** Project Settings → API: copy the Project URL and the public `anon` / publishable key into `.env.local`
(see `.env.example`). Never use the `service_role` / secret key in this app.

**3. Google sign-in.**

- Google Cloud Console → APIs & Services → OAuth consent screen, then Credentials → Create OAuth client ID → Web application.
  Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
- Supabase → Authentication → Sign In / Providers → Google: paste the Client ID and Client secret.
- Supabase → Authentication → URL Configuration: set Site URL to your site, and add it and `http://localhost:5174/`
  to Redirect URLs.

While the Google consent screen is in "Testing", only the test users you list there can sign in.

**4. GitHub Pages.** Repository → Settings → Secrets and variables → Actions → **Variables**: add
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then push.

**What is stored for an account:** card progress (`progress`), and in `user_data`: associations, daily counts, settings,
imported words, the current assignment and the sheet link. The sheet sync token stays on the device.
Teachers see the card progress of students who added them, and results of their assignments, nothing else.

**Sync rules.** Local first. On sign-in both sides are merged (per word the newer change wins); later changes are sent
after a short delay. If a different person signs in on the same device, local data is replaced, not merged.
Deleting progress while offline may be undone by the next sign-in.

The access rules are tested on an in-memory Postgres: `supabase/migrations.test.ts`.

## Database migrations

Every change of the database is a new SQL file in `supabase/migrations/`. Supabase records which files were applied,
so only new ones run.

| Command                          | What it does                                  |
| -------------------------------- | --------------------------------------------- |
| `npx supabase login`             | Once per computer                             |
| `npm run db:link`                | Once per clone: choose the project            |
| `npm run db:status`              | Which migrations are applied locally / remote |
| `npm run db:new -- add_homework` | Create a new empty migration file             |
| `npm run db:plan`                | Show what would be applied, change nothing    |
| `npm run db:push`                | Apply new migrations to the project           |

Rules: never edit or delete an applied migration, add a new one. Give every new table row level security and explicit
grants, and cover them in `supabase/migrations.test.ts`, which runs all migrations on an in-memory Postgres.
There is no automatic rollback: to undo a change, write a migration that reverses it.

**From GitHub:** `.github/workflows/migrate.yml` applies new migrations on push to `main`. It stays off until you add the
variable `SUPABASE_PROJECT_REF` and the secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`.

If you already ran the initial SQL by hand, mark it as applied first:
`npx supabase migration repair --remote --status applied 20261212000000`.
