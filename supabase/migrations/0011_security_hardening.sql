-- Security hardening (audit 2026-11-29).

-- 1. Defence in depth: row-level security already blocks these, but the
--    anonymous role should not hold write privileges on any table at all,
--    and students only write through the database functions.
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke insert, delete on public.profiles from authenticated;
revoke insert, update, delete on public.pill_attempts from authenticated;
revoke insert, delete on public.lesson_results from authenticated;
revoke insert, update on public.class_members from authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon;

-- 2. Blocked users can't earn XP, submit answers or join classes.
create or replace function private.ensure_not_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles where id = new.student_id and blocked) then
    raise exception 'Your account is paused';
  end if;
  return new;
end $$;

create trigger lesson_results_not_blocked before insert on public.lesson_results
  for each row execute function private.ensure_not_blocked();
create trigger pill_attempts_not_blocked before insert on public.pill_attempts
  for each row execute function private.ensure_not_blocked();
create trigger class_members_not_blocked before insert on public.class_members
  for each row execute function private.ensure_not_blocked();

-- 3. Answers are stored for the teacher's "common mistakes"; cap their size
--    so nobody can fill the database with huge payloads.
create or replace function private.cap_answer_size() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.answer is not null and octet_length(new.answer::text) > 2000 then
    new.answer := null;
  end if;
  return new;
end $$;

create trigger pill_attempts_cap_answer before insert on public.pill_attempts
  for each row execute function private.cap_answer_size();

-- 4. Invitation codes have ~1 million combinations: limit wrong guesses
--    to 10 per hour per user so codes can't be brute-forced.
create table private.join_failures (
  student_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index on private.join_failures (student_id, at);

create or replace function public.join_class(code text) returns public.classes
language plpgsql security definer set search_path = '' as $$
declare
  cls public.classes;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if (select count(*) from private.join_failures where student_id = auth.uid() and at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many wrong codes. Try again in an hour.';
  end if;
  select * into cls from public.classes
    where invite_code = upper(regexp_replace(trim(code), '^ENG-?', 'ENG-', 'i'));
  if cls.id is null then
    -- record the miss and return nothing (raising would roll the record back)
    insert into private.join_failures (student_id) values (auth.uid());
    return null;
  end if;
  insert into public.class_members (class_id, student_id) values (cls.id, auth.uid())
    on conflict do nothing;
  return cls;
end $$;
