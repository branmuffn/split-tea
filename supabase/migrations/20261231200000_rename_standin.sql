-- Rename someone added by name (Brian, 2026-12-31). Safe to run again. Until it runs, the app says it is not ready yet.
-- A name typed in by someone else can be corrected, as long as that person hasn't joined (2026-12-31).
create or replace function public.rename_standin(gid uuid, sid uuid, new_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_group_member(gid) then
    raise exception 'You are not a member of this group';
  end if;
  if new_name is null or char_length(trim(new_name)) not between 1 and 60 then
    raise exception 'Please enter a name of up to 60 characters.';
  end if;
  update public.profiles set display_name = trim(new_name) where id = sid and standin_group = gid;
  if not found then
    raise exception 'Only someone who has not joined yet can be renamed.';
  end if;
end;
$$;
revoke execute on function public.rename_standin(uuid, uuid, text) from public, anon;
grant execute on function public.rename_standin(uuid, uuid, text) to authenticated;
