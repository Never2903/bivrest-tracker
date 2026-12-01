export const DEFAULT_PUBLIC_SITE_URL = 'https://bivrest-tracker.vercel.app';
export const APP_AUTH_SCHEME = 'app.krona.atlas';
export const APP_AUTH_HOST = 'auth';
export const APP_AUTH_QUERY_FLAG = 'app_auth';

export function normalizeSiteOrigin(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!trimmed) return DEFAULT_PUBLIC_SITE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch { /* Fall back to default public site URL. */ }
  return DEFAULT_PUBLIC_SITE_URL;
}

export function isValidSupabaseUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidPublishableKey(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return /^sb_publishable_\S{6,}$/.test(raw.trim());
}

export function isValidAuthState(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(raw);
}

export function isValidTurnstileSiteKey(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{10,128}$/.test(raw.trim());
}

export function buildWebAuthEntryUrl(siteBaseUrl: string, state: string): string {
  const origin = normalizeSiteOrigin(siteBaseUrl);
  return `${origin}/?${APP_AUTH_QUERY_FLAG}=1&state=${encodeURIComponent(state)}`;
}

export function parseWebAuthRequest(search: string): { state: string } | null {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    if (params.get(APP_AUTH_QUERY_FLAG) !== '1') return null;
    const state = params.get('state');
    return isValidAuthState(state) ? { state } : null;
  } catch {
    return null;
  }
}

export function buildAppAuthDeepLink(params: {
  accessToken: string;
  refreshToken: string;
  state: string;
  supabaseUrl?: string;
  supabaseKey?: string;
}): string {
  const fragment = new URLSearchParams();
  fragment.set('access_token', params.accessToken);
  fragment.set('refresh_token', params.refreshToken);
  fragment.set('state', params.state);
  if (isValidSupabaseUrl(params.supabaseUrl) && isValidPublishableKey(params.supabaseKey)) {
    fragment.set('supabase_url', params.supabaseUrl.trim());
    fragment.set('supabase_key', params.supabaseKey.trim());
  }
  return `${APP_AUTH_SCHEME}://${APP_AUTH_HOST}#${fragment.toString()}`;
}

export function parseAppAuthDeepLink(rawUrl: string): {
  accessToken: string;
  refreshToken: string;
  state: string;
  supabaseUrl?: string;
  supabaseKey?: string;
} | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== `${APP_AUTH_SCHEME}:` || parsed.hostname !== APP_AUTH_HOST) {
      return null;
    }
    const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const accessToken = fragment.get('access_token')?.trim() ?? '';
    const refreshToken = fragment.get('refresh_token')?.trim() ?? '';
    const state = fragment.get('state')?.trim() ?? '';
    if (!accessToken || !refreshToken || !isValidAuthState(state)) {
      return null;
    }
    const supabaseUrl = fragment.get('supabase_url')?.trim();
    const supabaseKey = fragment.get('supabase_key')?.trim();
    if (isValidSupabaseUrl(supabaseUrl) && isValidPublishableKey(supabaseKey)) {
      return {
        accessToken,
        refreshToken,
        state,
        supabaseUrl,
        supabaseKey,
      };
    }
    return { accessToken, refreshToken, state };
  } catch {
    return null;
  }
}
