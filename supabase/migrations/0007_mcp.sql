-- MCP (Claude connector) support.
-- The teacher generates a personal token in the app. Only its SHA-256 hash is
-- stored. The Netlify function /mcp calls the mcp_* functions below with the
-- public (anon) key + the token; each function resolves the token to the
-- teacher and only ever touches that teacher's own data.

create table private.mcp_tokens (
  teacher_id   uuid primary key references public.profiles (id) on delete cascade,
  token_hash   text not null unique,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

-- ───────── token management (signed-in teacher, from the app)

create or replace function public.regenerate_mcp_token() returns text
language plpgsql security definer set search_path = '' as $$
declare
  tok text := 'eb_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not private.is_teacher() then raise exception 'Teachers only'; end if;
  insert into private.mcp_tokens (teacher_id, token_hash)
  values (auth.uid(), encode(extensions.digest(tok, 'sha256'), 'hex'))
  on conflict (teacher_id) do update
    set token_hash = excluded.token_hash, created_at = now(), last_used_at = null;
  return tok; -- shown once; never stored in plain text
end $$;

create or replace function public.mcp_token_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('exists', true, 'created_at', created_at, 'last_used_at', last_used_at)
     from private.mcp_tokens where teacher_id = auth.uid() and private.is_teacher()),
    '{"exists": false}'::jsonb)
$$;

create or replace function public.revoke_mcp_token() returns void
language sql security definer set search_path = '' as $$
  delete from private.mcp_tokens where teacher_id = auth.uid();
$$;

revoke execute on function public.regenerate_mcp_token(), public.mcp_token_status(), public.revoke_mcp_token() from public, anon;
grant execute on function public.regenerate_mcp_token(), public.mcp_token_status(), public.revoke_mcp_token() to authenticated;

-- token → teacher id (teacher must still be an unblocked teacher)
create or replace function private.teacher_from_token(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid;
begin
  select t.teacher_id into tid
  from private.mcp_tokens t
  join public.profiles p on p.id = t.teacher_id and p.role = 'teacher' and not p.blocked
  where t.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if tid is null then raise exception 'Invalid or revoked token. Generate a new one in English Bite → Import from AI.'; end if;
  update private.mcp_tokens set last_used_at = now() where teacher_id = tid;
  return tid;
end $$;

-- ───────── shared lesson save (app + MCP)

create or replace function private.save_lesson_core(
  p_teacher uuid, p_id uuid, p_title text, p_level public.cefr_level, p_topic text,
  p_status public.lesson_status, p_pills jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  lid uuid := p_id;
  item jsonb;
  pos int := 0;
  keep uuid[] := '{}';
  pid uuid;
begin
  if coalesce(trim(p_title), '') = '' then raise exception 'A lesson needs a title'; end if;
  if jsonb_typeof(p_pills) <> 'array' or jsonb_array_length(p_pills) = 0 then
    raise exception 'A lesson needs at least one pill';
  end if;
  if jsonb_array_length(p_pills) > 30 then raise exception 'A lesson can have up to 30 pills'; end if;

  if lid is null then
    insert into public.lessons (teacher_id, title, level, topic, status)
    values (p_teacher, left(trim(p_title), 120), p_level, left(coalesce(trim(p_topic), ''), 60), p_status)
    returning id into lid;
  else
    update public.lessons
      set title = left(trim(p_title), 120), level = p_level, topic = left(coalesce(trim(p_topic), ''), 60), status = p_status
      where id = lid and teacher_id = p_teacher;
    if not found then raise exception 'Lesson not found'; end if;
  end if;

  for item in select * from jsonb_array_elements(p_pills) loop
    pos := pos + 1;
    pid := nullif(item ->> 'id', '')::uuid;
    if pid is not null and exists (select 1 from public.pills where id = pid and lesson_id = lid) then
      update public.pills
        set position = pos, type = (item ->> 'type')::public.pill_type, content = item -> 'content'
        where id = pid;
    else
      insert into public.pills (lesson_id, position, type, content)
      values (lid, pos, (item ->> 'type')::public.pill_type, coalesce(item -> 'content', '{}'::jsonb))
      returning id into pid;
    end if;
    keep := keep || pid;
  end loop;

  delete from public.pills where lesson_id = lid and not (id = any(keep));
  return lid;
end $$;

revoke execute on function private.save_lesson_core(uuid, uuid, text, public.cefr_level, text, public.lesson_status, jsonb) from public, anon, authenticated;

-- the app's save_lesson now delegates to the core (same signature as before)
create or replace function public.save_lesson(
  p_id uuid, p_title text, p_level public.cefr_level, p_topic text,
  p_status public.lesson_status, p_pills jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_teacher() then raise exception 'Teachers only'; end if;
  return private.save_lesson_core(auth.uid(), p_id, p_title, p_level, p_topic, p_status, p_pills);
end $$;

-- ───────── MCP tools

create or replace function public.mcp_list_classes(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t uuid := private.teacher_from_token(p_token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'invite_code', c.invite_code,
      'students', (select count(*) from public.class_members m where m.class_id = c.id),
      'open_homework', (select count(*) from public.assignments a where a.class_id = c.id and a.due_at > now())
    ) order by c.created_at)
    from public.classes c where c.teacher_id = t), '[]'::jsonb);
end $$;

create or replace function public.mcp_list_lessons(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t uuid := private.teacher_from_token(p_token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'title', l.title, 'level', l.level, 'topic', l.topic, 'status', l.status,
      'pills', (select count(*) from public.pills p where p.lesson_id = l.id),
      'updated_at', l.updated_at
    ) order by l.updated_at desc)
    from public.lessons l where l.teacher_id = t), '[]'::jsonb);
end $$;

create or replace function public.mcp_get_lesson(p_token text, p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t uuid := private.teacher_from_token(p_token);
  out jsonb;
begin
  select jsonb_build_object(
    'id', l.id, 'title', l.title, 'level', l.level, 'topic', l.topic, 'status', l.status,
    'pills', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'type', p.type, 'content', p.content) order by p.position)
                       from public.pills p where p.lesson_id = l.id), '[]'::jsonb))
  into out
  from public.lessons l where l.id = p_lesson and l.teacher_id = t;
  if out is null then raise exception 'Lesson not found'; end if;
  return out;
end $$;

-- create (p_id null → always a draft) or update (keeps its current status)
create or replace function public.mcp_save_lesson(
  p_token text, p_id uuid, p_title text, p_level public.cefr_level, p_topic text, p_pills jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t uuid := private.teacher_from_token(p_token);
  st public.lesson_status := 'draft';
begin
  if p_id is not null then
    select status into st from public.lessons where id = p_id and teacher_id = t;
    if st is null then raise exception 'Lesson not found'; end if;
  end if;
  return private.save_lesson_core(t, p_id, p_title, p_level, p_topic, st, p_pills);
end $$;

create or replace function public.mcp_create_assignment(
  p_token text, p_class uuid, p_lesson uuid, p_due date, p_mode public.assignment_mode
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t uuid := private.teacher_from_token(p_token);
  due timestamptz := ((p_due + time '23:59') at time zone 'Europe/Madrid');
  aid uuid;
begin
  if not exists (select 1 from public.classes where id = p_class and teacher_id = t) then raise exception 'Class not found'; end if;
  if not exists (select 1 from public.lessons where id = p_lesson and teacher_id = t) then raise exception 'Lesson not found'; end if;
  if not exists (select 1 from public.lessons where id = p_lesson and status = 'published') then
    raise exception 'That lesson is still a draft. Ask the teacher to review and publish it in English Bite first.';
  end if;
  if due < now() then raise exception 'The due date is in the past'; end if;
  insert into public.assignments (class_id, lesson_id, due_at, mode)
  values (p_class, p_lesson, due, p_mode) returning id into aid;
  return jsonb_build_object('id', aid, 'due_at', due, 'mode', p_mode);
end $$;

create or replace function public.mcp_class_progress(p_token text, p_class uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t uuid := private.teacher_from_token(p_token);
  out jsonb;
begin
  if not exists (select 1 from public.classes where id = p_class and teacher_id = t) then raise exception 'Class not found'; end if;

  with students as (
    select pr.id, pr.full_name, pr.xp, pr.streak, pr.last_active
    from public.class_members m join public.profiles pr on pr.id = m.student_id
    where m.class_id = p_class
  ),
  hw as (
    select a.id, a.due_at, a.mode, l.title, a.lesson_id
    from public.assignments a join public.lessons l on l.id = a.lesson_id
    where a.class_id = p_class
  ),
  best as (
    select r.assignment_id, r.student_id,
           max(coalesce(r.grade_override, r.score)) as grade,
           bool_or(r.completed_at <= h.due_at) as on_time
    from public.lesson_results r join hw h on h.id = r.assignment_id
    group by r.assignment_id, r.student_id
  ),
  mistakes as (
    select p.id as pill_id, h.title as lesson, p.type, p.content,
           count(*) as answers, count(*) filter (where not a.correct) as wrong
    from public.pill_attempts a
    join public.pills p on p.id = a.pill_id
    join (select distinct lesson_id, title from hw) h on h.lesson_id = p.lesson_id
    where a.student_id in (select id from students)
    group by p.id, h.title, p.type, p.content
    having count(*) filter (where not a.correct) > 0
  )
  select jsonb_build_object(
    'students', coalesce((select jsonb_agg(jsonb_build_object('name', full_name, 'xp', xp, 'streak', streak, 'last_active', last_active) order by full_name) from students), '[]'::jsonb),
    'homework', coalesce((select jsonb_agg(jsonb_build_object(
        'lesson', h.title, 'due_at', h.due_at, 'mode', h.mode,
        'done', (select count(*) from best b where b.assignment_id = h.id),
        'total', (select count(*) from students),
        'average_grade', (select round(avg(grade)) from best b where b.assignment_id = h.id),
        'results', coalesce((select jsonb_agg(jsonb_build_object(
            'student', s.full_name,
            'status', case when b.student_id is null then (case when h.due_at < now() then 'missing' else 'to do' end)
                           when b.on_time then 'done' else 'done late' end,
            'grade', case when h.mode = 'graded' then b.grade end) order by s.full_name)
          from students s left join best b on b.assignment_id = h.id and b.student_id = s.id), '[]'::jsonb)
      ) order by h.due_at) from hw h), '[]'::jsonb),
    'common_mistakes', coalesce((select jsonb_agg(jsonb_build_object(
        'lesson', lesson, 'pill_type', type, 'pill', content, 'wrong', wrong, 'answers', answers,
        'wrong_rate', round(100.0 * wrong / answers)) order by 1.0 * wrong / answers desc, wrong desc)
      from (select * from mistakes order by 1.0 * wrong / answers desc, wrong desc limit 10) m), '[]'::jsonb)
  ) into out;
  return out;
end $$;

-- the MCP function calls these with the public key, so anon may execute them;
-- every one of them refuses to run without a valid teacher token
grant execute on function
  public.mcp_list_classes(text),
  public.mcp_list_lessons(text),
  public.mcp_get_lesson(text, uuid),
  public.mcp_save_lesson(text, uuid, text, public.cefr_level, text, jsonb),
  public.mcp_create_assignment(text, uuid, uuid, date, public.assignment_mode),
  public.mcp_class_progress(text, uuid)
to anon, authenticated;
