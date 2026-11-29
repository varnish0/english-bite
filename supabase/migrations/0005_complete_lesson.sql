-- Finishing a lesson: one call saves the result + answers and updates XP/streak.
-- Students can no longer insert results directly (so XP can't be faked).

drop policy if exists "student inserts own results" on public.lesson_results;
drop policy if exists "student inserts own attempts" on public.pill_attempts;

create or replace function public.complete_lesson(
  p_lesson uuid,
  p_score integer,
  p_attempts jsonb,              -- [{ "pill_id": uuid, "correct": bool, "answer": any }]
  p_assignment uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Europe/Madrid')::date;
  prof public.profiles;
  correct_count int;
  earned int;
  new_streak int;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if not private.lesson_visible_to_student(p_lesson) then raise exception 'Lesson not available'; end if;
  if p_score < 0 or p_score > 100 then raise exception 'Bad score'; end if;
  if p_assignment is not null and not exists (
    select 1 from public.assignments a
    where a.id = p_assignment and a.lesson_id = p_lesson
      and a.class_id in (select private.my_student_class_ids())
  ) then
    raise exception 'Homework not found';
  end if;

  insert into public.pill_attempts (student_id, pill_id, correct, answer)
  select me, (a ->> 'pill_id')::uuid, coalesce((a ->> 'correct')::boolean, false), a -> 'answer'
  from jsonb_array_elements(coalesce(p_attempts, '[]'::jsonb)) a
  where exists (select 1 from public.pills p where p.id = (a ->> 'pill_id')::uuid and p.lesson_id = p_lesson);

  -- XP only for distinct pills of THIS lesson answered correctly
  select count(distinct (a ->> 'pill_id')) into correct_count
  from jsonb_array_elements(coalesce(p_attempts, '[]'::jsonb)) a
  where coalesce((a ->> 'correct')::boolean, false)
    and exists (select 1 from public.pills p where p.id = (a ->> 'pill_id')::uuid and p.lesson_id = p_lesson);

  insert into public.lesson_results (student_id, lesson_id, assignment_id, score)
  values (me, p_lesson, p_assignment, p_score);

  select * into prof from public.profiles where id = me for update;
  new_streak := case
    when prof.last_active = today then greatest(prof.streak, 1)
    when prof.last_active = today - 1 then prof.streak + 1
    else 1
  end;
  earned := least(correct_count, 20) * 10;

  update public.profiles
    set xp = xp + earned, streak = new_streak, last_active = today
    where id = me;

  return jsonb_build_object('xp_earned', earned, 'xp', prof.xp + earned, 'streak', new_streak,
                            'streak_up', prof.last_active is distinct from today);
end $$;

revoke execute on function public.complete_lesson(uuid, integer, jsonb, uuid) from public, anon;
grant execute on function public.complete_lesson(uuid, integer, jsonb, uuid) to authenticated;
