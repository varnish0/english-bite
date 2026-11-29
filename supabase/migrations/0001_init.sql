-- English Bite · initial schema
-- Roles: admin (you), teacher (one), student (≤100).
-- Every table has row-level security; students only ever see their own data
-- and the classes they joined; the teacher sees her classes; admin sees all.

create extension if not exists pgcrypto;

create schema if not exists private;

-- ───────────────────────── types
create type public.user_role as enum ('admin', 'teacher', 'student');
create type public.lesson_status as enum ('draft', 'published');
create type public.pill_type as enum ('info', 'mc', 'gap', 'order', 'match', 'listen', 'speak');
create type public.assignment_mode as enum ('completion', 'graded');
create type public.cefr_level as enum ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

-- ───────────────────────── profiles (1:1 with auth.users)
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 80),
  role        public.user_role not null default 'student',
  buddy       text not null default 'dog' check (buddy in ('dog', 'wolf', 'cat', 'fox')),
  xp          integer not null default 0 check (xp >= 0),
  streak      integer not null default 0 check (streak >= 0),
  last_active date,
  blocked     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── classes
create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references public.profiles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);
create index on public.classes (teacher_id);

create table public.class_members (
  class_id   uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index on public.class_members (student_id);

-- ───────────────────────── lessons & pills
create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  level       public.cefr_level not null default 'A2',
  topic       text not null default '',
  status      public.lesson_status not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.lessons (teacher_id);

create table public.pills (
  id         uuid primary key default gen_random_uuid(),
  lesson_id  uuid not null references public.lessons (id) on delete cascade,
  position   integer not null,
  type       public.pill_type not null,
  content    jsonb not null default '{}'::jsonb,
  unique (lesson_id, position) deferrable initially deferred
);

-- ───────────────────────── homework
create table public.assignments (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id) on delete cascade,
  lesson_id  uuid not null references public.lessons (id) on delete cascade,
  due_at     timestamptz not null,
  mode       public.assignment_mode not null default 'completion',
  created_at timestamptz not null default now()
);
create index on public.assignments (class_id);
create index on public.assignments (lesson_id);

-- One row per student per finished lesson run (homework or free practice)
create table public.lesson_results (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.profiles (id) on delete cascade,
  lesson_id      uuid not null references public.lessons (id) on delete cascade,
  assignment_id  uuid references public.assignments (id) on delete set null,
  score          integer not null check (score between 0 and 100),
  grade_override integer check (grade_override between 0 and 100),
  completed_at   timestamptz not null default now()
);
create index on public.lesson_results (student_id);
create index on public.lesson_results (assignment_id);

-- Per-pill answers, used for "review my mistakes" and common-mistakes stats
create table public.pill_attempts (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  pill_id    uuid not null references public.pills (id) on delete cascade,
  correct    boolean not null,
  answer     jsonb,
  created_at timestamptz not null default now()
);
create index on public.pill_attempts (student_id);
create index on public.pill_attempts (pill_id);

-- ───────────────────────── helper functions (private schema, not exposed over the API)
create or replace function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and not blocked
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false)
$$;

create or replace function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('teacher', 'admin'), false)
$$;

-- classes the current user teaches
create or replace function private.my_teaching_class_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.classes where teacher_id = auth.uid()
$$;

-- classes the current user is a student in
create or replace function private.my_student_class_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.class_members where student_id = auth.uid()
$$;

-- students taught by the current user
create or replace function private.my_student_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.student_id from public.class_members m
  join public.classes c on c.id = m.class_id
  where c.teacher_id = auth.uid()
$$;

-- lessons a student can open: published, and assigned to one of their classes
-- or written by the teacher of one of their classes
create or replace function private.lesson_visible_to_student(l_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lessons l
    join public.classes c on c.teacher_id = l.teacher_id
    join public.class_members m on m.class_id = c.id and m.student_id = auth.uid()
    where l.id = l_id and l.status = 'published'
  )
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- ───────────────────────── triggers
-- New sign-ups are always students; the role can only be changed by an admin.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Invite codes like ENG-4K7P (no 0/O/1/I to avoid confusion)
create or replace function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := 'ENG-';
    for i in 1..4 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where invite_code = code);
  end loop;
  return code;
end $$;

create or replace function private.classes_before_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.invite_code := private.new_invite_code();
  new.teacher_id := auth.uid();
  return new;
end $$;

create trigger classes_set_code
  before insert on public.classes
  for each row execute function private.classes_before_insert();

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger lessons_touch before update on public.lessons
  for each row execute function private.touch_updated_at();

-- ───────────────────────── row-level security
alter table public.profiles       enable row level security;
alter table public.classes        enable row level security;
alter table public.class_members  enable row level security;
alter table public.lessons        enable row level security;
alter table public.pills          enable row level security;
alter table public.assignments    enable row level security;
alter table public.lesson_results enable row level security;
alter table public.pill_attempts  enable row level security;

-- profiles
create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "teacher reads her students" on public.profiles for select to authenticated
  using (id in (select private.my_student_ids()));
create policy "admin reads all profiles" on public.profiles for select to authenticated
  using ((select private.is_admin()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- users may only change their name and buddy themselves
revoke update on public.profiles from authenticated, anon;
grant update (full_name, buddy) on public.profiles to authenticated;

-- classes
create policy "teacher manages own classes" on public.classes for all to authenticated
  using (teacher_id = (select auth.uid()) and (select private.is_teacher()))
  with check (teacher_id = (select auth.uid()) and (select private.is_teacher()));
create policy "students read joined classes" on public.classes for select to authenticated
  using (id in (select private.my_student_class_ids()));
create policy "admin reads all classes" on public.classes for select to authenticated
  using ((select private.is_admin()));

-- class_members (students join through the join_class() function)
create policy "student reads own memberships" on public.class_members for select to authenticated
  using (student_id = (select auth.uid()));
create policy "teacher reads her class members" on public.class_members for select to authenticated
  using (class_id in (select private.my_teaching_class_ids()));
create policy "teacher removes members" on public.class_members for delete to authenticated
  using (class_id in (select private.my_teaching_class_ids()));
create policy "admin reads all members" on public.class_members for select to authenticated
  using ((select private.is_admin()));

-- lessons
create policy "teacher manages own lessons" on public.lessons for all to authenticated
  using (teacher_id = (select auth.uid()) and (select private.is_teacher()))
  with check (teacher_id = (select auth.uid()) and (select private.is_teacher()));
create policy "students read visible lessons" on public.lessons for select to authenticated
  using (private.lesson_visible_to_student(id));
create policy "admin reads all lessons" on public.lessons for select to authenticated
  using ((select private.is_admin()));

-- pills follow their lesson
create policy "teacher manages pills of own lessons" on public.pills for all to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and l.teacher_id = (select auth.uid())))
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and l.teacher_id = (select auth.uid())));
create policy "students read pills of visible lessons" on public.pills for select to authenticated
  using (private.lesson_visible_to_student(lesson_id));
create policy "admin reads all pills" on public.pills for select to authenticated
  using ((select private.is_admin()));

-- assignments
create policy "teacher manages assignments of own classes" on public.assignments for all to authenticated
  using (class_id in (select private.my_teaching_class_ids()))
  with check (
    class_id in (select private.my_teaching_class_ids())
    and exists (select 1 from public.lessons l where l.id = lesson_id and l.teacher_id = (select auth.uid()))
  );
create policy "students read assignments of joined classes" on public.assignments for select to authenticated
  using (class_id in (select private.my_student_class_ids()));
create policy "admin reads all assignments" on public.assignments for select to authenticated
  using ((select private.is_admin()));

-- lesson_results
create policy "student inserts own results" on public.lesson_results for insert to authenticated
  with check (student_id = (select auth.uid()) and grade_override is null and private.lesson_visible_to_student(lesson_id));
create policy "student reads own results" on public.lesson_results for select to authenticated
  using (student_id = (select auth.uid()));
create policy "teacher reads her students results" on public.lesson_results for select to authenticated
  using (student_id in (select private.my_student_ids()));
create policy "teacher overrides grades" on public.lesson_results for update to authenticated
  using (student_id in (select private.my_student_ids()))
  with check (student_id in (select private.my_student_ids()));
revoke update on public.lesson_results from authenticated, anon;
grant update (grade_override) on public.lesson_results to authenticated;
create policy "admin reads all results" on public.lesson_results for select to authenticated
  using ((select private.is_admin()));

-- pill_attempts
create policy "student inserts own attempts" on public.pill_attempts for insert to authenticated
  with check (student_id = (select auth.uid()));
create policy "student reads own attempts" on public.pill_attempts for select to authenticated
  using (student_id = (select auth.uid()));
create policy "teacher reads her students attempts" on public.pill_attempts for select to authenticated
  using (student_id in (select private.my_student_ids()));
create policy "admin reads all attempts" on public.pill_attempts for select to authenticated
  using ((select private.is_admin()));

-- ───────────────────────── RPC functions callable from the app
-- Student joins a class with an invite code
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

-- Teacher regenerates the invite code of one of her classes
create or replace function public.regenerate_invite_code(class_uuid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text := private.new_invite_code();
begin
  update public.classes set invite_code = code
    where id = class_uuid and teacher_id = auth.uid();
  if not found then raise exception 'Class not found'; end if;
  return code;
end $$;

-- Admin changes a user's role or blocks them
create or replace function public.admin_update_user(target uuid, new_role public.user_role default null, set_blocked boolean default null)
returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own account'; end if;
  update public.profiles
    set role = coalesce(new_role, role), blocked = coalesce(set_blocked, blocked)
    where id = target
    returning * into p;
  return p;
end $$;

revoke execute on function public.join_class(text) from anon;
revoke execute on function public.regenerate_invite_code(uuid) from anon;
revoke execute on function public.admin_update_user(uuid, public.user_role, boolean) from anon;
