-- Admin and teacher are separate roles.
-- Admin = user control only (profiles: roles, blocking). No access to classes,
-- lessons, homework, grades or answers. Teacher panel is teacher-only.

create or replace function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'teacher', false)
$$;

drop policy "admin reads all classes"     on public.classes;
drop policy "admin reads all members"     on public.class_members;
drop policy "admin reads all lessons"     on public.lessons;
drop policy "admin reads all pills"       on public.pills;
drop policy "admin reads all assignments" on public.assignments;
drop policy "admin reads all results"     on public.lesson_results;
drop policy "admin reads all attempts"    on public.pill_attempts;

-- RPCs: signed-in users only (Postgres grants EXECUTE to PUBLIC by default)
revoke execute on function public.join_class(text) from public;
revoke execute on function public.regenerate_invite_code(uuid) from public;
revoke execute on function public.admin_update_user(uuid, public.user_role, boolean) from public;
grant execute on function public.join_class(text) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
grant execute on function public.admin_update_user(uuid, public.user_role, boolean) to authenticated;

-- Private helpers: not callable anonymously either
revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;
