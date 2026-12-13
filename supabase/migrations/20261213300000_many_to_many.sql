-- Migration 5: many to many. Any number of teachers; a teacher leads many students,
-- and a student may have several teachers. Existing roles and links are kept.

drop index public.only_one_teacher;

-- SQL Editor helper: now only adds, it no longer replaces the previous pair.
create or replace function public.setup_pair(teacher_email text, student_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare t uuid; s uuid;
begin
  select id into t from auth.users where lower(email) = lower(trim(teacher_email));
  select id into s from auth.users where lower(email) = lower(trim(student_email));
  if t is null then raise exception 'teacher has not signed in yet'; end if;
  if s is null then raise exception 'student has not signed in yet'; end if;
  if t = s then raise exception 'teacher and student must be different accounts'; end if;
  update public.profiles set role = 'teacher' where id = t;
  update public.profiles set role = 'student' where id = s;
  delete from public.teacher_students l where l.student_id = t or l.teacher_id = s;
  insert into public.teacher_students (teacher_id, student_id) values (t, s) on conflict do nothing;
  return 'ok';
end $$;

drop function public.admin_set_teacher(uuid);
drop function public.admin_set_student(uuid);
drop function public.admin_list_users();

create function public.admin_list_users() returns table (
  user_id uuid, user_email text, user_name text, user_role text, user_is_admin boolean,
  teacher_ids uuid[], last_sign_in timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query
    select p.id, u.email::text, p.name, p.role, p.is_admin,
      array(select t.teacher_id from public.teacher_students t where t.student_id = p.id),
      u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    order by u.created_at;
end $$;

-- Changing a role removes the links that only made sense for the old one.
create function public.admin_set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.profiles set role = new_role where id = target;
  if not found then raise exception 'unknown-user'; end if;
  if new_role = 'teacher' then
    delete from public.teacher_students t where t.student_id = target;
  else
    delete from public.teacher_students t where t.teacher_id = target;
  end if;
end $$;

create function public.admin_link(teacher uuid, student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  if not exists (select 1 from public.profiles where id = teacher and role = 'teacher') then
    raise exception 'not-a-teacher';
  end if;
  if not exists (select 1 from public.profiles where id = student and role = 'student') then
    raise exception 'not-a-student';
  end if;
  insert into public.teacher_students (teacher_id, student_id) values (teacher, student)
  on conflict do nothing;
end $$;

create function public.admin_unlink(teacher uuid, student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  delete from public.teacher_students t where t.teacher_id = teacher and t.student_id = student;
end $$;

revoke execute on function public.admin_list_users(), public.admin_set_role(uuid, text),
  public.admin_link(uuid, uuid), public.admin_unlink(uuid, uuid) from public, anon;
grant execute on function public.admin_list_users(), public.admin_set_role(uuid, text),
  public.admin_link(uuid, uuid), public.admin_unlink(uuid, uuid) to authenticated;
