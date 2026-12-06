create or replace function public.klyro_save_project_sections(target_project_id text, changes jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  original jsonb;
  merged jsonb;
  current_section jsonb;
  conflicts jsonb := '{}'::jsonb;
  section_name text;
  change jsonb;
  board_keys text[] := array['version', 'icSlots', 'edges', 'inputStates', 'isPowerOn'];
  owner_id uuid := auth.uid();
begin
  if owner_id is null then
    return jsonb_build_object('status', 'missing');
  end if;
  if jsonb_typeof(changes) is distinct from 'object' then
    raise exception 'Invalid project changes';
  end if;
  select coalesce(board_state, '{}'::jsonb) into original from public.circuits
    where project_id = target_project_id and user_id = owner_id for update;
  if not found then
    return jsonb_build_object('status', 'missing');
  end if;
  merged := original;
  for section_name, change in select key, value from jsonb_each(changes) loop
    if jsonb_typeof(change) is distinct from 'object' or not (change ? 'base')
      or jsonb_typeof(change->'value') is distinct from 'object' then
      raise exception 'Invalid project section change';
    end if;
    if section_name = 'board' then
      current_section := case
        when jsonb_typeof(original->'icSlots') = 'array' and jsonb_typeof(original->'edges') = 'array'
        then jsonb_build_object(
          'version', coalesce(nullif(original->'version', 'null'), '"0.1.0"'::jsonb),
          'icSlots', original->'icSlots', 'edges', original->'edges',
          'inputStates', coalesce(nullif(original->'inputStates', 'null'), '{}'::jsonb),
          'isPowerOn', coalesce(nullif(original->'isPowerOn', 'null'), 'true'::jsonb)
        ) else 'null'::jsonb end;
      if not (change->'value' ?& board_keys) then
        raise exception 'Invalid board section';
      end if;
      merged := (merged - board_keys) || (
        select jsonb_object_agg(key, value) from jsonb_each(change->'value') where key = any(board_keys)
      );
    elsif section_name in ('kmap', 'fsm', 'pld') then
      current_section := coalesce(original->section_name, 'null'::jsonb);
      merged := jsonb_set(merged, array[section_name], change->'value');
    else
      raise exception 'Unknown project section';
    end if;
    if current_section <> change->'base' and current_section <> change->'value' then
      conflicts := conflicts || jsonb_build_object(section_name, current_section);
    end if;
  end loop;
  if conflicts <> '{}'::jsonb then
    return jsonb_build_object('status', 'conflict', 'sections', conflicts);
  end if;
  if merged <> original then
    update public.circuits set board_state = merged, last_edited = clock_timestamp()
      where project_id = target_project_id and user_id = owner_id;
  end if;
  return jsonb_build_object('status', 'saved');
end;
$$;

revoke all on function public.klyro_save_project_sections(text, jsonb) from public, anon;
grant execute on function public.klyro_save_project_sections(text, jsonb) to authenticated;


-- Older snapshot writers must refresh before saving so they cannot erase other sections.
revoke update on public.circuits from public, anon, authenticated;
grant update (name) on public.circuits to authenticated;

notify pgrst, 'reload schema';
