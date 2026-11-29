-- Save a whole lesson (info + ordered pills) in one transaction.
-- Runs with the caller's permissions, so row-level security still applies:
-- only the teacher who owns the lesson can change it.
-- Existing pills keep their id (so students' answer history survives edits);
-- pills left out of p_pills are deleted.

create or replace function public.save_lesson(
  p_id uuid,                -- null = new lesson
  p_title text,
  p_level public.cefr_level,
  p_topic text,
  p_status public.lesson_status,
  p_pills jsonb             -- [{ "id": uuid|null, "type": "mc", "content": {...} }, ...]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  lid uuid := p_id;
  item jsonb;
  pos int := 0;
  keep uuid[] := '{}';
  pid uuid;
begin
  if not private.is_teacher() then raise exception 'Teachers only'; end if;
  if jsonb_typeof(p_pills) <> 'array' or jsonb_array_length(p_pills) = 0 then
    raise exception 'A lesson needs at least one pill';
  end if;
  if jsonb_array_length(p_pills) > 30 then raise exception 'A lesson can have up to 30 pills'; end if;

  if lid is null then
    insert into public.lessons (teacher_id, title, level, topic, status)
    values (auth.uid(), trim(p_title), p_level, coalesce(trim(p_topic), ''), p_status)
    returning id into lid;
  else
    update public.lessons
      set title = trim(p_title), level = p_level, topic = coalesce(trim(p_topic), ''), status = p_status
      where id = lid;
    if not found then raise exception 'Lesson not found'; end if;
  end if;

  -- positions are unique per lesson (deferred), so we can reshuffle freely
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

revoke execute on function public.save_lesson(uuid, text, public.cefr_level, text, public.lesson_status, jsonb) from public, anon;
grant execute on function public.save_lesson(uuid, text, public.cefr_level, text, public.lesson_status, jsonb) to authenticated;
