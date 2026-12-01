import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyWorkspace, DATA_VERSION, normalizeHiddenNavScreens, normalizeWorkspace } from '../src/store/persistence.ts';
import { readSnapshot, snapshotOf, syncDecision } from '../src/sync/snapshot.ts';
import { buildAppAuthDeepLink, buildWebAuthEntryUrl, parseAppAuthDeepLink, parseWebAuthRequest } from '../src/sync/webAuth.ts';
import { createConfigHandler } from './config-endpoint.mjs';

const first = snapshotOf(createEmptyWorkspace());
const second = snapshotOf({ ...first.data, profile: { ...first.data.profile, name: 'На телефоне' } });
const third = snapshotOf({ ...first.data, profile: { ...first.data.profile, name: 'На компьютере' } });
const cloud = (revision, snapshot) => ({ revision, snapshot });
const local = (revision, snapshot, dirty) => ({ ...cloud(revision, snapshot), dirty });

test('First sign-in requires a choice for an empty account and pulls existing data on another device', () => {
  assert.equal(syncDecision(null, null), 'setup');
  assert.equal(syncDecision(local(null, first, true), null), 'push');
  assert.equal(syncDecision(null, cloud('first', first)), 'pull');
  assert.equal(syncDecision(local('first', first, false), cloud('second', second)), 'pull');
  assert.equal(syncDecision(local('first', first, false), cloud('first', first)), 'current');
});

test('Offline changes can write against their base revision, but concurrent revisions need a choice', () => {
  assert.equal(syncDecision(local('first', third, true), cloud('first', first)), 'push');
  assert.equal(syncDecision(local('first', third, true), cloud('second', second)), 'conflict');
  assert.equal(syncDecision(local(null, third, true), cloud('second', second)), 'conflict');
  assert.equal(syncDecision(local('first', third, true), null), 'missing');
});

test('A lost upload response is acknowledged even if Postgres reordered object keys', () => {
  const reordered = { ...second, data: { ...second.data, profile: Object.fromEntries(Object.entries(second.data.profile).reverse()) } };
  assert.equal(syncDecision(local('first', second, true), cloud('second', reordered)), 'acknowledge');
});

test('Cloud snapshots reject newer or incomplete formats before modifying any data', () => {
  assert.throws(() => readSnapshot({ ...first, version: DATA_VERSION + 1 }), /версия/);
  assert.throws(() => readSnapshot({ ...first, data: { tasks: [] } }));
  assert.equal(readSnapshot(first).data.profile.name, first.data.profile.name);
});

function invokeConfig(handler, method = 'GET') {
  const headers = new Map();
  let statusCode = 200;
  let body = '';
  const res = {
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    writeHead(code) {
      statusCode = code;
    },
    end(chunk = '') {
      body += chunk;
    },
  };
  handler({ method }, res);
  return {
    status: statusCode,
    headers: Object.fromEntries(headers),
    data: body ? JSON.parse(body) : null,
  };
}

test('Public config endpoint exposes only valid HTTPS URL + publishable key with CORS headers', () => {
  const validHandler = createConfigHandler({
    VITE_SUPABASE_URL: 'https://demo-proj.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abcdefghijklmnopqrstuvwxyz1234',
    VITE_APP_PUBLIC_URL: 'https://bivrest-tracker.vercel.app/',
    VITE_TURNSTILE_SITE_KEY: '0x4AAAAAAA_demo_site_key_12345',
  });

  const ok = invokeConfig(validHandler, 'GET');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers['access-control-allow-origin'], '*');
  assert.deepEqual(ok.data, {
    configured: true,
    supabaseUrl: 'https://demo-proj.supabase.co',
    supabasePublishableKey: 'sb_publishable_abcdefghijklmnopqrstuvwxyz1234',
    siteUrl: 'https://bivrest-tracker.vercel.app',
    turnstileSiteKey: '0x4AAAAAAA_demo_site_key_12345',
  });

  const preflight = invokeConfig(validHandler, 'OPTIONS');
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['access-control-allow-origin'], '*');

  const rejected = invokeConfig(validHandler, 'POST');
  assert.equal(rejected.status, 405);

  const secretKeyHandler = createConfigHandler({
    VITE_SUPABASE_URL: 'https://demo-proj.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_leak_this_key',
    VITE_TURNSTILE_SITE_KEY: 'bad',
  });
  const secretAttempt = invokeConfig(secretKeyHandler, 'GET');
  assert.equal(secretAttempt.status, 200);
  assert.equal(secretAttempt.data.configured, false);
  assert.equal(secretAttempt.data.supabasePublishableKey, null);
  assert.equal(secretAttempt.data.turnstileSiteKey, null);
});

test('Web auth entry & Android deep-link helpers place tokens strictly in hash fragment and validate inputs', () => {
  const state = 'state_abc12345_xyz';
  const entry = buildWebAuthEntryUrl('https://bivrest-tracker.vercel.app/', state);
  assert.equal(entry, 'https://bivrest-tracker.vercel.app/?app_auth=1&state=state_abc12345_xyz');
  assert.deepEqual(parseWebAuthRequest(new URL(entry).search), { state });
  assert.equal(parseWebAuthRequest('?app_auth=1&state=short'), null);

  const deepLink = buildAppAuthDeepLink({
    accessToken: 'acc.jwt.token',
    refreshToken: 'ref_token_123',
    state,
    supabaseUrl: 'https://demo-proj.supabase.co',
    supabaseKey: 'sb_publishable_abcdefghijklmnopqrstuvwxyz1234',
  });
  const parsedUrl = new URL(deepLink);
  assert.equal(parsedUrl.protocol, 'app.krona.atlas:');
  assert.equal(parsedUrl.hostname, 'auth');
  assert.equal(parsedUrl.search, '');
  assert.deepEqual(parseAppAuthDeepLink(deepLink), {
    accessToken: 'acc.jwt.token',
    refreshToken: 'ref_token_123',
    state,
    supabaseUrl: 'https://demo-proj.supabase.co',
    supabaseKey: 'sb_publishable_abcdefghijklmnopqrstuvwxyz1234',
  });

  assert.equal(parseAppAuthDeepLink('https://evil.example/auth#access_token=a&refresh_token=b&state=12345678'), null);
  assert.equal(parseAppAuthDeepLink('app.krona.atlas://other#access_token=a&refresh_token=b&state=12345678'), null);
  assert.equal(parseAppAuthDeepLink('app.krona.atlas://auth#access_token=a&refresh_token=b&state=bad'), null);

  const withUntrustedKey = parseAppAuthDeepLink(
    'app.krona.atlas://auth#access_token=a&refresh_token=b&state=12345678&supabase_url=http://insecure.local&supabase_key=sb_secret_12345',
  );
  assert.deepEqual(withUntrustedKey, {
    accessToken: 'a',
    refreshToken: 'b',
    state: '12345678',
  });
});

test('Navigation customization normalizes hidden tabs, protects dashboard, and preserves backwards compatibility', () => {
  assert.deepEqual(normalizeHiddenNavScreens(['dashboard', 'forge', 'unknown', 'forge', 'review']), ['forge', 'review']);
  assert.deepEqual(normalizeHiddenNavScreens(undefined), []);

  const legacyWorkspace = createEmptyWorkspace();
  const legacyWithoutField = Object.fromEntries(
    Object.entries(legacyWorkspace).filter(([key]) => key !== 'hiddenNavScreens'),
  );
  const restoredLegacy = normalizeWorkspace(legacyWithoutField, DATA_VERSION);
  assert.deepEqual(restoredLegacy.hiddenNavScreens, []);

  const restoredCustomized = normalizeWorkspace(
    { ...legacyWorkspace, hiddenNavScreens: ['dashboard', 'forge', 'habits'] },
    DATA_VERSION,
  );
  assert.deepEqual(restoredCustomized.hiddenNavScreens, ['habits', 'forge']);
});
