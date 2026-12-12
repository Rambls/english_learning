-- Migration 3: roles. One teacher, linked to a student by an administrator.
-- Run once in the SQL Editor after both people have signed in:
--   select public.setup_pair('teacher@example.com', 'student@example.com');

alter table public.profiles
  add column role text not null default 'student' check (role in ('teacher', 'student'));

-- For now there is exactly one teacher.
create unique index only_one_teacher on public.profiles (role) where role = 'teacher';

-- Not callable from the app: only the database owner (SQL Editor, CLI) can set roles.
create function public.setup_pair(teacher_email text, student_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare t uuid; s uuid;
begin
  select id into t from auth.users where lower(email) = lower(trim(teacher_email));
  select id into s from auth.users where lower(email) = lower(trim(student_email));
  if t is null then raise exception 'teacher has not signed in yet'; end if;
  if s is null then raise exception 'student has not signed in yet'; end if;
  if t = s then raise exception 'teacher and student must be different accounts'; end if;
  update public.profiles set role = 'student' where role = 'teacher';
  update public.profiles set role = 'teacher' where id = t;
  delete from public.teacher_students where teacher_id is not null;
  insert into public.teacher_students (teacher_id, student_id) values (t, s);
  return 'ok';
end $$;
revoke execute on function public.setup_pair(text, text) from public, anon, authenticated;

-- Users can no longer link themselves or remove the link.
revoke execute on function public.join_teacher(text) from authenticated;
revoke delete on public.teacher_students from authenticated;

-- Only the teacher creates and removes assignments.
drop policy "teacher assigns to own students" on public.assignments;
create policy "teacher assigns to own students" on public.assignments for insert to authenticated with check (
  teacher_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher')
  and exists (
    select 1 from public.teacher_students t
    where t.teacher_id = auth.uid() and t.student_id = assignments.student_id));

drop policy "remove my assignments" on public.assignments;
create policy "teacher removes assignments" on public.assignments for delete to authenticated
  using (teacher_id = auth.uid());
