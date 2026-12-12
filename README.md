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

## Import words from a Google Sheet

Settings → **Word list**: paste the sheet link, press _Check sheet_, review the preview, then import.

- The sheet must be shared as "Anyone with the link can view". Only `docs.google.com/spreadsheets` links are accepted.
- Columns are found by header name: `English`, one or more translation columns (e.g. `Український переклад`, `Polish`, `uk`),
  optional `IPA`, `Definition`, `Example(s)` (separate examples with `|` or a new line), `Note`, `Learned`.
- Built-in words keep their position (saved progress is stored by index). New words are appended, changed translations
  are stored as overrides. Re-importing the same sheet changes nothing. Rows without English text or without any
  translation are skipped and reported.
- Imported words live in the browser (`localStorage`, key `vocab-words-v1`). Words without a dictionary entry still work in
  every exercise except fill-in-the-blank, which needs an example sentence.

Code: `src/domain/sheet.ts` (link, CSV, table, download), `src/domain/wordlist.ts` (import plan),
`src/customWords.ts` (storage), `src/components/WordListImport.tsx` (UI).
`scripts/import_xlsx.py` still rebuilds the built-in `words.json` from an `.xlsx` file.

## Sync progress back to the sheet

A browser cannot write to a Google Sheet on its own (even a public one is read-only without sign-in), so write-back
goes through a small **Google Apps Script** that the sheet owner adds to the sheet. Settings → **Sync back to the sheet**
shows the script, the setup steps and a token generator.

1. Sheet → Extensions → Apps Script → paste `src/lib/apps-script/Code.gs`.
2. Script properties → `SYNC_TOKEN` = the token generated in the app.
3. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone**.
4. Paste the web app address and the same token into the app, press _Test connection_, then _Send progress_.

What it does: for every word the app sends `{ en, learning, learned }`; the script matches rows by the `English` column
(case-insensitive) and updates only the `Learning` / `Learned` columns. It never adds, deletes or reorders rows;
words missing from the sheet are reported, not created. Learned = box ≥ 3, Learning = started but not learned.

Security: anyone who has the web app address **and** the token can change those two columns. The token and address are
stored in this browser's `localStorage`. Do not share them; regenerate the token (and update `SYNC_TOKEN`) if it leaks.
Only `script.google.com` addresses are accepted, and requests carry no cookies.

No setup needed as a fallback: _Copy as table_ (paste into the sheet) or _Download CSV_.

Code: `src/domain/sync.ts` (payload, client, errors), `src/lib/apps-script/Code.gs` (the script; its pure logic is unit-tested),
`src/components/SyncBack.tsx` (UI), `src/syncSettings.ts` (saved address/token).

## Teacher assignments

`#/teacher`: a teacher picks up to five words and gets a code (or link). The student pastes the code on the Home screen,
accepts it, and practises exactly those words in any exercise. "Copy result for teacher" produces a short text report.
There is no server and no sign-in: the code itself contains the words (by English text) and an optional note.
A link only works for someone who can open the same address; the code works in any copy of the app.

Code: `src/domain/assignment.ts`, `src/assignmentStore.ts`, `src/components/Teacher.tsx`, `AssignmentCard.tsx`,
`AssignmentAccept.tsx`.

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
