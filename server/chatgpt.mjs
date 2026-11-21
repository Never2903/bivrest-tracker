import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const scopes = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const callbackPath = '/auth/callback';
const grantMissing = 'Разрешите «Кроне» использовать лимиты вашего плана ChatGPT, затем повторите вход.';
const randomValue = () => randomBytes(32).toString('base64url');

async function loadHostId(root) {
  const path = join(root, '.crown-chatgpt-host');
  try { await writeFile(path, `urn:uuid:${randomUUID()}\n`, { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const id = (await readFile(path, 'utf8')).trim();
  if (!/^urn:uuid:[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid ChatGPT host identifier');
  return id;
}

function callbackPage(response, success, message) {
  response.writeHead(success ? 200 : 400, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Крона · ChatGPT</title><style>body{color-scheme:dark;background:#0c141e;color:#f5e3ba;font:1rem/1.6 system-ui;padding:8vh 6vw}main{max-width:36rem;margin:auto}p{color:#d3dce7}</style><main><h1>${message}</h1><p>Закройте эту вкладку и вернитесь к помощнику «Кроны».</p></main></html>`);
}

function readTokens(tokens, previous = {}) {
  if (!tokens) return null;
  const granted = typeof tokens?.scope === 'string' ? tokens.scope.split(/\s+/) : previous.scopes ?? [];
  if (!['resource.invoke', 'chatgpt.tokens.use.direct'].every((scope) => granted.includes(scope))) return null;
  const refreshToken = tokens.refresh_token ?? previous.refreshToken;
  if (typeof tokens.access_token !== 'string' || !tokens.access_token || typeof refreshToken !== 'string' || !refreshToken
      || typeof tokens.expires_in !== 'number' || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0) return null;
  return { accessToken: tokens.access_token, refreshToken, scopes: granted, expires: Date.now() + tokens.expires_in * 1000 };
}

export function chatGptAuth({ root, fetchImpl }) {
  const jwks = createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer), { [customFetch]: fetchImpl });
  let hostId;

  function oauthRequest(path, fields) {
    return fetchImpl(`${issuer}/api/accounts/oauth/${path}`, {
      method: 'POST', body: new URLSearchParams(fields), signal: AbortSignal.timeout(10_000), redirect: 'error',
    });
  }

  async function begin(session) {
    if (session.pending) return session.pending.url;
    hostId ??= loadHostId(root).catch((error) => { hostId = undefined; throw error; });
    const host = await hostId;
    if (session.pending) return session.pending.url;
    const state = randomValue();
    const nonce = randomValue();
    const verifier = randomValue();
    const registration = session.registration;
    const needsConsent = session.issue === grantMissing;
    const attempt = { url: '', claimed: false, stop };
    const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (request, response) => {
      let callback;
      try { callback = new URL(request.url, redirectUri); } catch { /* Invalid URL. */ }
      if (request.method !== 'GET' || request.headers.host !== receiver
          || callback?.origin !== `http://${receiver}` || callback.pathname !== callbackPath || callback.searchParams.get('state') !== state) {
        response.writeHead(404, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      if (attempt.claimed || session.pending !== attempt) {
        return callbackPage(response, false, 'Эта попытка входа завершена');
      }
      attempt.claimed = true;
      void finish(callback.searchParams, response);
    });
    // A separate loopback listener also works when Vite is bound to IPv6 localhost.
    let receiver;
    let redirectUri;
    let timer;
    function stop(issue) {
      clearTimeout(timer);
      server.close();
      if (session.pending !== attempt) return;
      session.pending = undefined;
      session.issue = issue;
    }

    async function finish(params, response) {
      const returnedId = params.get('client_id');
      const clientId = registration?.clientId ?? returnedId;
      const code = params.get('code');
      try {
        if (params.get('error')) throw new Error('denied');
        if (!code || !/^oaiapp_[A-Za-z0-9_-]{1,250}$/.test(clientId ?? '')
            || (returnedId && returnedId !== clientId)) throw new Error('invalid_callback');
        const upstream = await oauthRequest('token', {
          grant_type: 'authorization_code', client_id: clientId, code, code_verifier: verifier,
          redirect_uri: redirectUri, resource,
        });
        if (!upstream.ok) throw new Error('exchange_failed');
        const tokens = await upstream.json();
        const { payload } = await jwtVerify(tokens.id_token, jwks, {
          issuer, audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat', 'nonce'],
          clockTolerance: 5,
        });
        if (payload.nonce !== nonce || typeof payload.sub !== 'string' || !payload.sub
            || (registration && registration.sub !== payload.sub)) throw new Error('invalid_identity');
        const credentials = readTokens(tokens);
        if (session.pending !== attempt) {
          if (credentials) await revoke({ ...credentials, clientId }).catch(() => {});
          return callbackPage(response, false, 'Эта попытка входа завершена');
        }
        session.registration = { clientId, sub: payload.sub };
        if (!credentials) {
          stop(grantMissing);
          return callbackPage(response, false, 'Доступ к плану ChatGPT не предоставлен');
        }
        session.credentials = {
          ...credentials, clientId,
          email: payload.email_verified === true && typeof payload.email === 'string' ? payload.email.slice(0, 254) : undefined,
        };
        stop();
        return callbackPage(response, true, 'ChatGPT подключён');
      } catch {
        stop(params.get('error') === 'access_denied' ? 'Вход в ChatGPT отменён.' : 'Не удалось подтвердить вход в ChatGPT. Попробуйте ещё раз.');
        return callbackPage(response, false, 'Не удалось подключить ChatGPT');
      }
    }

    session.issue = undefined;
    session.pending = attempt;
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      if (session.pending !== attempt) throw new Error('Sign-in was cancelled');
      server.unref();
      receiver = `127.0.0.1:${server.address().port}`;
      redirectUri = `http://${receiver}${callbackPath}`;
      const url = new URL('/api/accounts/authorize', issuer);
      url.search = new URLSearchParams({
        client_id: registration?.clientId ?? 'dynamic_agent_client',
        ...(registration ? {} : { agent_name_hint: 'Крона' }),
        ...(needsConsent ? { prompt: 'consent' } : {}),
        ext_agent_host_id: host,
        response_type: 'code', redirect_uri: redirectUri, scope: scopes, resource, state, nonce,
        code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      });
      attempt.url = url.href;
      timer = setTimeout(() => stop('Время входа в ChatGPT истекло. Попробуйте ещё раз.'), 5 * 60_000);
      timer.unref();
      return attempt.url;
    } catch (error) {
      stop();
      throw error;
    }
  }

  async function refresh(session, credentials) {
    const response = await oauthRequest('token', {
      grant_type: 'refresh_token', client_id: credentials.clientId,
      refresh_token: credentials.refreshToken, resource,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok && data?.error !== 'invalid_grant') throw new Error('Refresh failed');
    const tokens = readTokens(data, credentials);
    if (!tokens) {
      if (session.credentials === credentials) {
        session.credentials = undefined;
        session.issue = 'Доступ к плану ChatGPT истёк. Войдите снова.';
      }
      return;
    }
    Object.assign(credentials, tokens);
  }

  async function access(session) {
    const credentials = session.credentials;
    if (!credentials) return;
    if (credentials.expires <= Date.now() + 30_000) {
      credentials.refreshing ??= refresh(session, credentials).finally(() => { credentials.refreshing = undefined; });
      await credentials.refreshing;
    }
    if (session.credentials === credentials) return credentials;
  }

  async function revoke(credentials) {
    const fields = { client_id: credentials.clientId, token: credentials.refreshToken, token_type_hint: 'refresh_token' };
    const response = await oauthRequest('revoke', fields);
    return response.ok;
  }

  async function disconnect(session) {
    session.pending?.stop();
    session.issue = undefined;
    const credentials = session.credentials;
    session.credentials = undefined;
    if (!credentials) return;
    try {
      await credentials.refreshing?.catch(() => {});
      if (await revoke(credentials)) return;
    } catch { /* Local disconnection is still complete. */ }
    return 'ChatGPT отключён в «Кроне». Проверьте доступ приложения в настройках ChatGPT, если хотите отозвать его полностью.';
  }

  return { begin, access, disconnect };
}
