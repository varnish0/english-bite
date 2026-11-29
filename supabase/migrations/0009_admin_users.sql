-- Admin panel: user control only (no classes, lessons or grades).

create or replace function public.admin_list_users() returns table (
  id uuid, full_name text, email text, role public.user_role, blocked boolean,
  last_active date, last_sign_in_at timestamptz, created_at timestamptz, email_confirmed boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
    select p.id, p.full_name, u.email::text, p.role, p.blocked, p.last_active,
           u.last_sign_in_at, p.created_at, u.email_confirmed_at is not null
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;

-- Admin can also confirm a user's email by hand (when the confirmation mail got lost)
create or replace function public.admin_confirm_email(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = target;
end $$;

revoke execute on function public.admin_list_users(), public.admin_confirm_email(uuid) from public, anon;
grant execute on function public.admin_list_users(), public.admin_confirm_email(uuid) to authenticated;
