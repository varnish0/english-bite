-- A wrong invite code is a client error (400), not a server error (500)
create or replace function public.join_class(code text) returns public.classes
language plpgsql security definer set search_path = '' as $$
declare
  cls public.classes;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into cls from public.classes
    where invite_code = upper(regexp_replace(trim(code), '^ENG-?', 'ENG-', 'i'));
  if cls.id is null then raise exception 'That code does not match any class'; end if;
  insert into public.class_members (class_id, student_id) values (cls.id, auth.uid())
    on conflict do nothing;
  return cls;
end $$;
