-- A teacher can have at most 4 classes
create or replace function private.classes_before_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.classes where teacher_id = auth.uid()) >= 4 then
    raise exception 'You can have up to 4 classes';
  end if;
  new.invite_code := private.new_invite_code();
  new.teacher_id := auth.uid();
  return new;
end $$;
