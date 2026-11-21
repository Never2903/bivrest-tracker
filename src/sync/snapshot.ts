import { DATA_VERSION, normalizeWorkspace, selectWorkspace, type WorkspaceData } from '../store/persistence.ts';

export type Snapshot = { version: number; data: WorkspaceData };
export type RemoteWorkspace = { revision: string; snapshot: Snapshot };
export type WorkspaceCopy = { revision: string | null; dirty: boolean; snapshot: Snapshot };

export function snapshotOf(workspace: WorkspaceData): Snapshot {
  return { version: DATA_VERSION, data: selectWorkspace(workspace) };
}

export function readSnapshot(value: unknown): Snapshot {
  if (!value || typeof value !== 'object' || !('version' in value) || typeof value.version !== 'number' || !('data' in value)) {
    throw new Error('Недопустимый формат облачной копии.');
  }
  return snapshotOf(normalizeWorkspace(value.data, value.version));
}

function orderedJson(value: unknown) {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0));
  });
}

export function syncDecision(local: WorkspaceCopy | null, remote: RemoteWorkspace | null) {
  if (!local) return remote ? 'pull' : 'setup';
  if (!remote) return local.revision !== null ? 'missing' : 'push';
  if (!local.dirty) return local.revision === remote.revision ? 'current' : 'pull';
  if (orderedJson(local.snapshot.data) === orderedJson(remote.snapshot.data)) return 'acknowledge';
  return remote.revision === local.revision ? 'push' : 'conflict';
}
