-- Migration 4: the owner. An administrator sees all accounts and assigns the teacher and the student.
-- "Admin" is a flag on top of the role, so the owner can still learn or teach.
-- Grant it once, after that account has signed in (SQL Editor):
--   select public.make_admin('owner@example.com');

alter table public.profiles add column is_admin boolean not null default false;

-- Only the database owner can create administrators.
create function public.make_admin(admin_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select id into target from auth.users where lower(email) = lower(trim(admin_email));
  if target is null then raise exception 'this account has not signed in yet'; end if;
  update public.profiles set is_admin = true where id = target;
  return 'ok';
end $$;
revoke execute on function public.make_admin(text) from public, anon, authenticated;

create function public.assert_admin() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'not-admin';
  end if;
end $$;

create function public.admin_list_users() returns table (
  user_id uuid, user_email text, user_name text, user_role text, user_is_admin boolean,
  teacher_id uuid, last_sign_in timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query
    select p.id, u.email::text, p.name, p.role, p.is_admin,
      (select t.teacher_id from public.teacher_students t where t.student_id = p.id limit 1),
      u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    order by u.created_at;
end $$;

-- One teacher: the previous one becomes a student and the linked student moves to the new teacher.
create function public.admin_set_teacher(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  if not exists (select 1 from public.profiles where id = target) then raise exception 'unknown-user'; end if;
  delete from public.teacher_students t where t.student_id = target;
  update public.profiles set role = 'student' where role = 'teacher' and id <> target;
  update public.profiles set role = 'teacher' where id = target;
  update public.teacher_students t set teacher_id = target where t.teacher_id <> target;
end $$;

-- One student: replaces the previous link.
create function public.admin_set_student(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare teacher uuid;
begin
  perform public.assert_admin();
  select id into teacher from public.profiles where role = 'teacher';
  if teacher is null then raise exception 'no-teacher'; end if;
  if not exists (select 1 from public.profiles where id = target and role = 'student') then
    raise exception 'not-a-student';
  end if;
  delete from public.teacher_students t where t.teacher_id is not null;
  insert into public.teacher_students (teacher_id, student_id) values (teacher, target);
end $$;

revoke execute on function public.assert_admin(), public.admin_list_users(),
  public.admin_set_teacher(uuid), public.admin_set_student(uuid) from public, anon;
grant execute on function public.admin_list_users(), public.admin_set_teacher(uuid),
  public.admin_set_student(uuid) to authenticated;
