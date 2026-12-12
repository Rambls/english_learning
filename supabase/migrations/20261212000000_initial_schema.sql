-- Vocabulary Trainer: database schema and access rules.
-- Migration 1. Applied with `npm run db:push`. Never edit an applied migration: add a new one.
-- Words are identified by lower-case English text, so lists on different devices can differ.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
);

-- A student links themselves to a teacher by entering the teacher's invite code.
create table public.teacher_students (
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  primary key (teacher_id, student_id),
  check (teacher_id <> student_id)
);

create table public.progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  word text not null check (char_length(word) between 1 and 100),
  box smallint not null check (box between 0 and 5),
  due bigint not null,
  mistakes integer not null default 0 check (mistakes >= 0),
  updated_at bigint not null default 0,
  primary key (user_id, word)
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  words text[] not null check (cardinality(words) between 1 and 5),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);

create table public.assignment_results (
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  word text not null check (char_length(word) between 1 and 100),
  ok integer not null default 0 check (ok >= 0),
  miss integer not null default 0 check (miss >= 0),
  primary key (assignment_id, word)
);

-- Everything else that belongs to an account: associations, daily counts, settings,
-- imported words and the current assignment. Private: teachers cannot read it.
create table public.user_data (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 2000000),
  updated_at timestamptz not null default now()
);

-- Every new account gets a profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  -- email sign-up sends "name"; Google sends "name" and/or "full_name"
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''), 60));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- The only way to create a teacher-student link: the caller becomes the student.
create function public.join_teacher(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare teacher uuid;
begin
  if auth.uid() is null then raise exception 'not-signed-in'; end if;
  select id into teacher from public.profiles where invite_code = lower(trim(code));
  if teacher is null then raise exception 'unknown-code'; end if;
  if teacher = auth.uid() then raise exception 'own-code'; end if;
  insert into public.teacher_students (teacher_id, student_id) values (teacher, auth.uid())
  on conflict do nothing;
  return teacher;
end $$;

-- ---------- access rules ----------
alter table public.profiles enable row level security;
alter table public.user_data enable row level security;
alter table public.teacher_students enable row level security;
alter table public.progress enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_results enable row level security;

revoke all on public.profiles, public.teacher_students, public.progress, public.assignments,
  public.assignment_results, public.user_data from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, delete on public.teacher_students to authenticated;
grant select, insert, update, delete on public.progress to authenticated;
grant select, insert, delete on public.assignments to authenticated;
grant select, insert, update on public.assignment_results to authenticated;
revoke execute on function public.join_teacher(text) from public, anon;
grant execute on function public.join_teacher(text) to authenticated;

create policy "see own and linked profiles" on public.profiles for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.teacher_students t
    where (t.teacher_id = auth.uid() and t.student_id = profiles.id)
       or (t.student_id = auth.uid() and t.teacher_id = profiles.id)));
create policy "rename myself" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "see my links" on public.teacher_students for select to authenticated
  using (auth.uid() in (teacher_id, student_id));
create policy "leave my links" on public.teacher_students for delete to authenticated
  using (auth.uid() in (teacher_id, student_id));

create policy "own data" on public.user_data for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own progress" on public.progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "teacher reads student progress" on public.progress for select to authenticated using (
  exists (select 1 from public.teacher_students t
          where t.teacher_id = auth.uid() and t.student_id = progress.user_id));

create policy "see my assignments" on public.assignments for select to authenticated
  using (auth.uid() in (teacher_id, student_id));
create policy "teacher assigns to own students" on public.assignments for insert to authenticated with check (
  teacher_id = auth.uid() and exists (
    select 1 from public.teacher_students t
    where t.teacher_id = auth.uid() and t.student_id = assignments.student_id));
create policy "remove my assignments" on public.assignments for delete to authenticated
  using (auth.uid() in (teacher_id, student_id));

create policy "see results of my assignments" on public.assignment_results for select to authenticated
  using (exists (select 1 from public.assignments a where a.id = assignment_id));
create policy "student writes results" on public.assignment_results for insert to authenticated
  with check (exists (select 1 from public.assignments a where a.id = assignment_id and a.student_id = auth.uid()));
create policy "student updates results" on public.assignment_results for update to authenticated
  using (exists (select 1 from public.assignments a where a.id = assignment_id and a.student_id = auth.uid()))
  with check (exists (select 1 from public.assignments a where a.id = assignment_id and a.student_id = auth.uid()));
