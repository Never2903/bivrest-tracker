import { isValidPublishableKey, isValidSupabaseUrl, isValidTurnstileSiteKey, normalizeSiteOrigin } from '../src/sync/webAuth.ts';

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'public, max-age=300');
}

function sendJson(res, status, payload) {
  setCorsHeaders(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.writeHead(status);
  res.end(JSON.stringify(payload));
}

export function createConfigHandler(env = process.env) {
  return function configHandler(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const rawUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
    const rawKey = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || '').trim();
    const rawTurnstileKey = (env.VITE_TURNSTILE_SITE_KEY || env.TURNSTILE_SITE_KEY || '').trim();
    const siteUrl = normalizeSiteOrigin(env.VITE_APP_PUBLIC_URL || 'https://bivrest-tracker.vercel.app');

    const validUrl = isValidSupabaseUrl(rawUrl);
    const validKey = isValidPublishableKey(rawKey) && rawKey.length >= 20 && !/\s/.test(rawKey);
    const configured = validUrl && validKey;
    const turnstileSiteKey = isValidTurnstileSiteKey(rawTurnstileKey) ? rawTurnstileKey : null;

    if (configured) {
      sendJson(res, 200, {
        configured: true,
        supabaseUrl: rawUrl,
        supabasePublishableKey: rawKey,
        siteUrl,
        turnstileSiteKey,
      });
      return;
    }

    sendJson(res, 200, {
      configured: false,
      supabaseUrl: null,
      supabasePublishableKey: null,
      siteUrl,
      turnstileSiteKey,
    });
  };
}

export function handleConfig(req, res) {
  return createConfigHandler(process.env)(req, res);
}
