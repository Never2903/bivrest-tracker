begin;

create table public.crown_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision uuid not null,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and coalesce(jsonb_typeof(snapshot -> 'version') = 'number', false)
    and coalesce(jsonb_typeof(snapshot -> 'data') = 'object', false)
  )
);

alter table public.crown_workspaces enable row level security;

revoke all on table public.crown_workspaces from public, anon, authenticated;
grant select, insert, update on table public.crown_workspaces to authenticated;

create policy "Read own Crown workspace"
  on public.crown_workspaces for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Create own Crown workspace"
  on public.crown_workspaces for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own Crown workspace"
  on public.crown_workspaces for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
