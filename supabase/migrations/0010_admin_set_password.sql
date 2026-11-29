-- No emails in English Bite: when someone forgets their password,
-- the admin sets a new one from the admin panel.
create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if length(coalesce(new_password, '')) < 8 then raise exception 'At least 8 characters'; end if;
  update auth.users
    set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = target;
  if not found then raise exception 'User not found'; end if;
end $$;

revoke execute on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
