import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createEmptyWorkspace, normalizeWorkspace, STORAGE_KEY, type WorkspaceData } from '../store/persistence';
import { useApexStore } from '../store/useApexStore';
import { setHabitSessionScope } from '../utils/habitSession';
import { readSnapshot, snapshotOf, syncDecision, type RemoteWorkspace, type Snapshot, type WorkspaceCopy } from './snapshot';

type Phase = 'disabled' | 'checking' | 'signedOut' | 'loading' | 'setup' | 'syncing' | 'synced' | 'pending' | 'offline' | 'error' | 'conflict';
type CloudStatus = { phase: Phase; scope: string; email?: string; canEdit: boolean; message?: string; recoveryMode?: boolean };
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const redirectOrigin = (import.meta.env.VITE_APP_PUBLIC_URL ?? '').trim().replace(/\/+$/, '');
const configured = Boolean(url && publicKey?.startsWith('sb_publishable_'));
export const useCloudStatus = create<CloudStatus>(() => ({ phase: configured ? 'checking' : 'disabled', scope: 'device', canEdit: !configured, recoveryMode: false }));

type Draft = { key: string; serialized: string; copy: WorkspaceCopy; savedAt: number };
type Account = {
  userId: string;
  email?: string;
  scope: string;
  copy: WorkspaceCopy | null;
  draftKey: string;
  recovered?: Draft;
  conflict?: RemoteWorkspace;
  timer?: ReturnType<typeof setTimeout>;
  request?: AbortController;
  applying?: boolean;
  storageFailed?: boolean;
};

const table = 'crown_workspaces';
const intervalMs = 15_000;
const deviceStorage = useApexStore.persist.getOptions().storage;
const quietStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
let client: SupabaseClient | undefined;
let started = false;
let current: Account | undefined;
let guest: WorkspaceData | undefined;

function status(account: Account, phase: Phase, message?: string) {
  if (account !== current) return;
  const recoveryMode = useCloudStatus.getState().recoveryMode;
  const next = {
    phase, scope: account.scope, email: account.email,
    canEdit: Boolean(account.copy),
    message: account.storageFailed ? 'Не удалось сохранить копию в браузере. Скачайте резервную копию через настройки.' : message,
    recoveryMode,
  };
  useCloudStatus.setState((previous) => previous.phase === next.phase && previous.scope === next.scope
    && previous.email === next.email && previous.canEdit === next.canEdit && previous.message === next.message && previous.recoveryMode === next.recoveryMode ? previous : next);
}

function parseCopy(raw: string): { copy: WorkspaceCopy; savedAt: number } {
  const { revision, dirty, snapshot, savedAt } = JSON.parse(raw);
  if ((revision !== null && typeof revision !== 'string') || typeof dirty !== 'boolean') throw new Error('Invalid local copy');
  return { copy: { revision, dirty, snapshot: readSnapshot(snapshot) }, savedAt: Number(savedAt) || 0 };
}

function loadLocal(scope: string): { copy: WorkspaceCopy | null; recovered?: Draft } {
  try {
    const drafts: Draft[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(`${scope}:draft:`)) continue;
      const serialized = localStorage.getItem(key);
      if (!serialized) continue;
      try { drafts.push({ key, serialized, ...parseCopy(serialized) }); } catch { /* Leave unreadable drafts untouched. */ }
    }
    const recovered = drafts.sort((a, b) => b.savedAt - a.savedAt)[0];
    if (recovered) return { copy: recovered.copy, recovered };
    const raw = localStorage.getItem(scope);
    if (raw) return { copy: parseCopy(raw).copy };
  } catch { /* The cloud remains the source if browser storage is unavailable. */ }
  return { copy: null };
}

function persistCopy(account: Account) {
  const { copy, scope, draftKey, recovered } = account;
  if (!copy) return;
  try {
    const serialized = JSON.stringify({ ...copy, savedAt: Date.now() });
    if (copy.dirty) localStorage.setItem(draftKey, serialized);
    else {
      localStorage.setItem(scope, serialized);
      localStorage.removeItem(draftKey);
    }
    if (recovered && localStorage.getItem(recovered.key) === recovered.serialized) {
      // The adopted draft has an independent copy. A tab still editing it gets its own storage slot.
      localStorage.removeItem(recovered.key);
    }
    account.recovered = undefined;
    account.storageFailed = false;
  } catch { account.storageFailed = true; }
}

function replaceWorkspace(workspace: WorkspaceData, reset: boolean) {
  const { activeFocusTaskId } = useApexStore.getState();
  useApexStore.setState({
    ...workspace,
    ...(reset ? { assistant: null, activeFocusTaskId: null, habitFocusRequested: false, skillLevelUps: [], notice: null } : {
      activeFocusTaskId: workspace.tasks.some(({ id, isCompleted }) => id === activeFocusTaskId && !isCompleted) ? activeFocusTaskId : null,
    }),
  });
}

function applyRemote(account: Account, remote: RemoteWorkspace) {
  account.copy = { ...remote, dirty: false };
  account.conflict = undefined;
  account.applying = true;
  try { replaceWorkspace(remote.snapshot.data, false); }
  finally { account.applying = false; }
  persistCopy(account);
  status(account, 'synced');
}

function schedule(account: Account, delay: number) {
  clearTimeout(account.timer);
  account.timer = setTimeout(() => { void reconcile(account); }, delay);
}

async function writeCloud(account: Account, revision: string | null, snapshot: Snapshot, signal: AbortSignal) {
  if (!client) return null;
  const next = crypto.randomUUID();
  const values = { revision: next, snapshot };
  const mutation = revision === null
    ? client.from(table).upsert({ user_id: account.userId, ...values }, { onConflict: 'user_id', ignoreDuplicates: true })
    : client.from(table).update(values).eq('user_id', account.userId).eq('revision', revision);
  const { data, error } = await mutation.select('revision').abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data?.revision === next ? next : null;
}

async function readCloud(account: Account, known: string | null, signal: AbortSignal) {
  if (!client) return null;
  if (known) {
    const { data, error } = await client.from(table).select('revision').eq('user_id', account.userId).abortSignal(signal).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    if (data.revision === known) return 'current' as const;
  }
  const { data, error } = await client.from(table).select('revision, snapshot').eq('user_id', account.userId).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data ? { revision: data.revision as string, snapshot: readSnapshot(data.snapshot) } : null;
}

async function reconcile(account: Account) {
  if (!client || account !== current || account.request || account.conflict) return;
  clearTimeout(account.timer);
  if (!navigator.onLine) { status(account, 'offline'); return; }
  const request = new AbortController();
  const timeout = setTimeout(() => request.abort(), 12_000);
  account.request = request;
  let nextDelay = intervalMs;
  try {
    if (account.copy?.dirty) status(account, 'syncing');
    const known = account.copy && !account.copy.dirty ? account.copy.revision : null;
    const remote = await readCloud(account, known, request.signal);
    if (account !== current) return;
    const local = account.copy;
    if (remote === 'current') {
      if (!local?.dirty) { status(account, 'synced'); return; }
      nextDelay = 0;
      return;
    }
    switch (syncDecision(local, remote)) {
      case 'setup': status(account, 'setup'); return;
      case 'pull':
      case 'acknowledge': applyRemote(account, remote!); return;
      case 'current': status(account, 'synced'); return;
      case 'missing':
        status(account, 'error', 'Облачная копия отсутствует. Сохраните локальную копию в настройках.');
        return;
      case 'conflict':
        account.conflict = remote!;
        status(account, 'conflict');
        return;
      case 'push': {
        const draft = local!;
        const revision = await writeCloud(account, draft.revision, draft.snapshot, request.signal);
        if (account !== current) return;
        if (revision) {
          const latest = account.copy!;
          account.copy = { ...latest, revision, dirty: latest !== draft };
          persistCopy(account);
          status(account, account.copy.dirty ? 'pending' : 'synced');
        }
        if (!revision) nextDelay = 650;
        else if (account.copy?.dirty) nextDelay = 0;
      }
    }
  } catch {
    status(account, navigator.onLine ? 'error' : 'offline', 'Не удалось синхронизировать данные. Попробуем снова при восстановлении связи.');
  } finally {
    clearTimeout(timeout);
    account.request = undefined;
    if (account === current && !account.conflict && document.visibilityState === 'visible') schedule(account, nextDelay);
  }
}

function guestWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const { state, version } = JSON.parse(raw);
      return normalizeWorkspace(state, version ?? 0);
    }
  } catch { /* The previous guest workspace stays available in memory. */ }
  return guest ?? createEmptyWorkspace();
}

function onSession(session: Session | null) {
  if (current && session?.user.id === current.userId) return;
  if (current) { current.request?.abort(); clearTimeout(current.timer); }
  if (!session) {
    if (current) {
      current = undefined;
      setHabitSessionScope('');
      useApexStore.persist.setOptions({ storage: deviceStorage });
      replaceWorkspace(guestWorkspace(), true);
    }
    useCloudStatus.setState({ phase: 'signedOut', scope: 'device', canEdit: true, email: undefined, message: undefined });
    return;
  }
  if (!current) guest = selectDeviceWorkspace();
  const scope = `crown-cloud:${new URL(url!).host}:${session.user.id}`;
  current = {
    scope, userId: session.user.id, email: session.user.email,
    draftKey: `${scope}:draft:${crypto.randomUUID()}`, ...loadLocal(scope),
  };
  setHabitSessionScope(scope);
  useApexStore.persist.setOptions({ storage: quietStorage });
  current.applying = true;
  replaceWorkspace(current.copy?.snapshot.data ?? createEmptyWorkspace(guest?.theme), true);
  current.applying = false;
  status(current, 'loading');
  schedule(current, 0);
}

const selectDeviceWorkspace = () => snapshotOf(useApexStore.getState()).data;

export async function startCloudSync() {
  if (!configured || started) return;
  started = true;
  try {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(url!, publicKey!, { auth: { detectSessionInUrl: true, flowType: 'pkce' } });
  } catch {
    useCloudStatus.setState({ phase: 'disabled', canEdit: true, message: 'Проверьте адрес проекта Supabase.' });
    return;
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      useCloudStatus.setState({ recoveryMode: true });
      useApexStore.getState().setSettingsOpen(true);
    }
    onSession(session);
  });
  useApexStore.subscribe((next, previous) => {
    const account = current;
    if (!account?.copy || account.applying) return;
    const snapshot = snapshotOf(next);
    if (!Object.keys(snapshot.data).some((key) => {
      const field = key as keyof WorkspaceData;
      return next[field] !== previous[field];
    })) return;
    account.copy = { ...account.copy, snapshot, dirty: true };
    persistCopy(account);
    if (!account.conflict) {
      status(account, navigator.onLine ? 'pending' : 'offline');
      schedule(account, 650);
    }
  });
  window.addEventListener('online', syncNow);
  window.addEventListener('offline', () => { if (current && !current.conflict) status(current, 'offline'); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
    else if (current?.copy?.dirty) void reconcile(current);
  });
}

export async function cloudSignIn(email: string, password: string) {
  if (!client) return 'Синхронизация пока не настроена.';
  try {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (!error) return;
    if (error.code === 'email_not_confirmed') return 'Подтвердите почту по ссылке из письма, затем войдите.';
    return error.code === 'invalid_credentials' ? 'Проверьте адрес почты и пароль.' : 'Не удалось войти. Проверьте подключение и доступ аккаунта.';
  } catch { return 'Не удалось связаться с сервером входа.'; }
}

export async function cloudSignUp(
  email: string,
  password: string,
): Promise<{ ok: true; needsConfirmation: boolean } | { ok: false; error: string }> {
  if (!client) return { ok: false, error: 'Синхронизация пока не настроена.' };
  if (password.length < 8) {
    return { ok: false, error: 'Пароль должен содержать минимум 8 символов.' };
  }
  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectOrigin || window.location.origin },
    });
    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists') {
        return { ok: false, error: 'Аккаунт с такой почтой уже существует. Попробуйте войти или сбросить пароль.' };
      }
      if (error.code === 'weak_password') {
        return { ok: false, error: 'Выберите более надёжный пароль (минимум 8 символов).' };
      }
      if (error.code === 'over_email_send_rate_limit') {
        return { ok: false, error: 'Слишком много писем подряд. Подождите пару минут.' };
      }
      if (error.code === 'signup_disabled') {
        return { ok: false, error: 'Регистрация новых аккаунтов сейчас отключена администратором.' };
      }
      return { ok: false, error: 'Не удалось создать аккаунт. Проверьте почту и подключение.' };
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { ok: false, error: 'Аккаунт с такой почтой уже зарегистрирован. Попробуйте войти или сбросить пароль.' };
    }
    return { ok: true, needsConfirmation: !data.session };
  } catch {
    return { ok: false, error: 'Не удалось связаться с сервером регистрации.' };
  }
}

export async function cloudRequestPasswordReset(
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!client) return { ok: false, error: 'Синхронизация пока не настроена.' };
  try {
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: redirectOrigin || window.location.origin,
    });
    if (error) {
      if (error.code === 'over_email_send_rate_limit') {
        return { ok: false, error: 'Слишком частые запросы на сброс. Подождите пару минут.' };
      }
      return { ok: false, error: 'Не удалось отправить письмо для сброса пароля.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Не удалось связаться с сервером сброса пароля.' };
  }
}

export async function cloudUpdatePassword(
  newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!client) return { ok: false, error: 'Синхронизация пока не настроена.' };
  if (newPassword.length < 8) {
    return { ok: false, error: 'Новый пароль должен содержать минимум 8 символов.' };
  }
  try {
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      if (error.code === 'weak_password') {
        return { ok: false, error: 'Выберите более надёжный пароль (минимум 8 символов).' };
      }
      if (error.code === 'same_password') {
        return { ok: false, error: 'Новый пароль должен отличаться от текущего.' };
      }
      return { ok: false, error: 'Не удалось обновить пароль. Попробуйте ещё раз.' };
    }
    useCloudStatus.setState({ recoveryMode: false });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Не удалось связаться с сервером обновления пароля.' };
  }
}

export function dismissRecoveryMode() {
  useCloudStatus.setState({ recoveryMode: false });
}

export async function cloudSignOut() {
  if (!client) return 'Синхронизация пока не настроена.';
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) return 'Не удалось выйти из аккаунта. Попробуйте ещё раз.';
  } catch { return 'Не удалось выйти из аккаунта. Попробуйте ещё раз.'; }
}

export async function getCloudAccessToken(): Promise<string | null> {
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export function syncNow() {
  if (current && !current.conflict) schedule(current, 0);
}

export function startCloudWorkspace(fromDevice: boolean) {
  const account = current;
  if (!account || account.copy || useCloudStatus.getState().phase !== 'setup') return;
  const source = guestWorkspace();
  const workspace = fromDevice ? source : createEmptyWorkspace(source.theme);
  account.copy = { revision: null, dirty: true, snapshot: snapshotOf(workspace) };
  account.applying = true;
  replaceWorkspace(workspace, false);
  account.applying = false;
  persistCopy(account);
  status(account, 'pending');
  schedule(account, 0);
}

export function resolveCloudConflict(useCloud: boolean) {
  const account = current;
  if (!account?.conflict || !account.copy) return;
  if (useCloud) applyRemote(account, account.conflict);
  else {
    account.copy = { ...account.copy, revision: account.conflict.revision, dirty: true };
    account.conflict = undefined;
    persistCopy(account);
    status(account, 'pending');
  }
  schedule(account, 0);
}
