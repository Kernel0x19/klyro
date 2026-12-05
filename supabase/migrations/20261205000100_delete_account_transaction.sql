-- The server verifies the caller and removes their avatar files through Storage before calling this function.
create or replace function public.klyro_delete_account(target_user_id uuid, check_only boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from auth.users where id = target_user_id for update;
  if not found then
    return false;
  end if;
  if check_only then
    return true;
  end if;

  delete from public.circuits where user_id = target_user_id;
  if pg_catalog.to_regclass('public.profiles') is not null then
    delete from public.profiles where id = target_user_id;
  end if;
  delete from auth.users where id = target_user_id;
  return found;
end;
$$;

revoke all on function public.klyro_delete_account(uuid, boolean) from public, anon, authenticated;
grant execute on function public.klyro_delete_account(uuid, boolean) to service_role;
