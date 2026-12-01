begin;

alter table public.crown_workspaces
  drop constraint if exists crown_workspaces_snapshot_size_check;

alter table public.crown_workspaces
  add constraint crown_workspaces_snapshot_size_check
  check (octet_length(snapshot::text) <= 2097152);

alter table public.crown_workspace_revisions
  drop constraint if exists crown_workspace_revisions_snapshot_size_check;

alter table public.crown_workspace_revisions
  add constraint crown_workspace_revisions_snapshot_size_check
  check (octet_length(snapshot::text) <= 2097152);

commit;
