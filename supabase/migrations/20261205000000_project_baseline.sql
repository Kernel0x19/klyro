create table if not exists public.circuits (
  id uuid primary key default gen_random_uuid(),
  project_id text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Untitled Project',
  module text not null default 'board',
  board_state jsonb,
  created_at timestamptz not null default now(),
  last_edited timestamptz not null default now()
);
create index if not exists idx_circuits_user_id on public.circuits(user_id);
alter table public.circuits enable row level security;
grant select, insert, update, delete on public.circuits to authenticated;

drop policy if exists "Users can view their own circuits" on public.circuits;
create policy "Users can view their own circuits" on public.circuits for select to authenticated
using ((select auth.uid()) = user_id);
drop policy if exists "Users can create their own circuits" on public.circuits;
create policy "Users can create their own circuits" on public.circuits for insert to authenticated
with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own circuits" on public.circuits;
create policy "Users can update their own circuits" on public.circuits for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete their own circuits" on public.circuits;
create policy "Users can delete their own circuits" on public.circuits for delete to authenticated
using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Insert own avatar" on storage.objects;
create policy "Insert own avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Read own avatar metadata" on storage.objects;
create policy "Read own avatar metadata" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Update own avatar" on storage.objects;
create policy "Update own avatar" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
