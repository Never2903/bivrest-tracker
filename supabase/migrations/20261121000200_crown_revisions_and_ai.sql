begin;

alter table public.crown_workspaces
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.crown_workspace_revisions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  revision uuid not null,
  snapshot jsonb not null,
  saved_at timestamptz not null default now()
);

create index if not exists crown_workspace_revisions_user_saved_idx
  on public.crown_workspace_revisions (user_id, saved_at desc, id desc);

alter table public.crown_workspace_revisions enable row level security;

revoke all on table public.crown_workspace_revisions from public, anon, authenticated;
grant select on table public.crown_workspace_revisions to authenticated;

drop policy if exists "Read own Crown revisions" on public.crown_workspace_revisions;
create policy "Read own Crown revisions"
  on public.crown_workspace_revisions for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.archive_crown_workspace_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  if old.revision is distinct from new.revision then
    insert into public.crown_workspace_revisions (user_id, revision, snapshot)
    values (old.user_id, old.revision, old.snapshot);

    delete from public.crown_workspace_revisions
    where user_id = old.user_id
      and id not in (
        select id
        from public.crown_workspace_revisions
        where user_id = old.user_id
        order by saved_at desc, id desc
        limit 15
      );
  end if;

  return new;
end;
$$;

drop trigger if exists crown_workspaces_archive_revision on public.crown_workspaces;
create trigger crown_workspaces_archive_revision
  before update on public.crown_workspaces
  for each row
  execute function public.archive_crown_workspace_revision();

create table if not exists public.crown_ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table public.crown_ai_usage enable row level security;

revoke all on table public.crown_ai_usage from public, anon, authenticated;
grant select on table public.crown_ai_usage to authenticated;

drop policy if exists "Read own Crown AI usage" on public.crown_ai_usage;
create policy "Read own Crown AI usage"
  on public.crown_ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.get_crown_ai_quota(p_limit integer default 40)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer := greatest(1, least(coalesce(p_limit, 40), 1000));
  v_today date := (now() at time zone 'utc')::date;
  v_used integer := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '28000';
  end if;

  select coalesce(request_count, 0)
  into v_used
  from public.crown_ai_usage
  where user_id = v_user_id
    and usage_date = v_today;

  v_used := coalesce(v_used, 0);

  return jsonb_build_object(
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_used, 0)
  );
end;
$$;

create or replace function public.consume_crown_ai_quota(p_limit integer default 40)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer := greatest(1, least(coalesce(p_limit, 40), 1000));
  v_today date := (now() at time zone 'utc')::date;
  v_count integer;
  v_used integer := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '28000';
  end if;

  insert into public.crown_ai_usage (user_id, usage_date, request_count)
  values (v_user_id, v_today, 1)
  on conflict (user_id, usage_date) do update
    set request_count = public.crown_ai_usage.request_count + 1
    where public.crown_ai_usage.request_count < v_limit
  returning request_count into v_count;

  if v_count is null then
    select coalesce(request_count, 0)
    into v_used
    from public.crown_ai_usage
    where user_id = v_user_id
      and usage_date = v_today;

    v_used := coalesce(v_used, v_limit);

    return jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'limit', v_limit,
      'remaining', 0
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'used', v_count,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_count, 0)
  );
end;
$$;

revoke all on function public.get_crown_ai_quota(integer) from public;
grant execute on function public.get_crown_ai_quota(integer) to authenticated;

revoke all on function public.consume_crown_ai_quota(integer) from public;
grant execute on function public.consume_crown_ai_quota(integer) to authenticated;

commit;
