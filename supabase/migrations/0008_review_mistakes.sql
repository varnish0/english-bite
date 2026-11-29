-- "Review my mistakes": the student replays pills they last got wrong.
-- Answers are saved (so fixed pills leave the review list), +5 XP per pill
-- now answered correctly, and it counts for the daily streak.

create or replace function public.complete_review(p_attempts jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Europe/Madrid')::date;
  prof public.profiles;
  fixed int;
  earned int;
  new_streak int;
begin
  if me is null then raise exception 'Not signed in'; end if;

  -- only pills of lessons this student can see
  create temp table _ok on commit drop as
  select (a ->> 'pill_id')::uuid as pill_id, coalesce((a ->> 'correct')::boolean, false) as correct, a -> 'answer' as answer
  from jsonb_array_elements(coalesce(p_attempts, '[]'::jsonb)) a
  join public.pills p on p.id = (a ->> 'pill_id')::uuid
  where private.lesson_visible_to_student(p.lesson_id);

  insert into public.pill_attempts (student_id, pill_id, correct, answer)
  select me, pill_id, correct, answer from _ok;

  select count(distinct pill_id) into fixed from _ok where correct;
  earned := least(fixed, 20) * 5;

  select * into prof from public.profiles where id = me for update;
  new_streak := case
    when prof.last_active = today then greatest(prof.streak, 1)
    when prof.last_active = today - 1 then prof.streak + 1
    else 1
  end;
  update public.profiles set xp = xp + earned, streak = new_streak, last_active = today where id = me;

  return jsonb_build_object('xp_earned', earned, 'xp', prof.xp + earned, 'streak', new_streak,
                            'streak_up', prof.last_active is distinct from today);
end $$;

revoke execute on function public.complete_review(jsonb) from public, anon;
grant execute on function public.complete_review(jsonb) to authenticated;
