import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import assistantIndexHandler from '../api/assistant/index.js';
import assistantKeyHandler from '../api/assistant/key.js';
import { createVercelAssistantHandler } from './vercel-assistant.mjs';

const question = [{ role: 'user', text: 'С чего начать на 10 минут?' }];
const ownerUser = { id: 'user-owner-1', email: 'Owner@Example.com' };
const guestUser = { id: 'user-guest-2', email: 'friend@example.com' };

function createMockResponse() {
  const headers = new Map();
  let statusCode = 200;
  let body = '';
  let ended = false;
  return {
    destroyed: false,
    get writableEnded() {
      return ended;
    },
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    writeHead(code, responseHeaders = {}) {
      statusCode = code;
      for (const [key, value] of Object.entries(responseHeaders)) {
        headers.set(key.toLowerCase(), value);
      }
    },
    end(chunk = '') {
      body += chunk;
      ended = true;
    },
    once() {},
    off() {},
    read() {
      return {
        status: statusCode,
        headers: Object.fromEntries(headers),
        data: body ? JSON.parse(body) : null,
      };
    },
  };
}

async function invoke(handler, path, {
  method = 'GET',
  body,
  streamBody = false,
  token,
  cookie,
  byokHeader,
  origin = 'https://crown.example.vercel.app',
  host = 'crown.example.vercel.app',
  proto = 'https',
  secFetchSite = 'same-origin',
} = {}) {
  const headers = {
    'x-forwarded-host': host,
    'x-forwarded-proto': proto,
    'sec-fetch-site': secFetchSite,
    ...(origin ? { origin } : {}),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(cookie ? { cookie } : {}),
    ...(byokHeader ? { 'x-crown-byok': byokHeader } : {}),
    ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
  };

  let request;
  if (streamBody && body !== undefined) {
    request = Readable.from([Buffer.from(JSON.stringify(body), 'utf8')]);
    request.method = method;
    request.url = path;
    request.headers = headers;
    request.socket = { encrypted: proto === 'https' };
  } else {
    request = {
      method,
      url: path,
      headers,
      socket: { encrypted: proto === 'https' },
      ...(body !== undefined ? { body } : {}),
    };
  }

  const response = createMockResponse();
  await handler(request, response, path.split('?')[0]);
  return response.read();
}

function createHarness({ dailyLimit = 2, sessionSecret = 'fixture-secret-32-chars-minimum!', customFetch } = {}) {
  const tokens = new Map([
    ['token-owner', ownerUser],
    ['token-guest', guestUser],
  ]);
  const quotaCounts = new Map();
  const providerCalls = [];
  const rpcCalls = [];

  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    if (target === 'https://proj.supabase.co/auth/v1/user') {
      const auth = init.headers?.Authorization ?? '';
      const token = auth.replace(/^Bearer\s+/i, '');
      const user = tokens.get(token);
      if (!user) return Response.json({ message: 'Invalid JWT' }, { status: 401 });
      return Response.json(user);
    }
    if (target === 'https://proj.supabase.co/rest/v1/rpc/get_crown_ai_quota') {
      rpcCalls.push('get');
      const token = (init.headers?.Authorization ?? '').replace(/^Bearer\s+/i, '');
      const user = tokens.get(token);
      const { p_limit: limit } = JSON.parse(init.body);
      const used = quotaCounts.get(user.id) ?? 0;
      return Response.json({ used, limit, remaining: Math.max(limit - used, 0) });
    }
    if (target === 'https://proj.supabase.co/rest/v1/rpc/consume_crown_ai_quota') {
      rpcCalls.push('consume');
      const token = (init.headers?.Authorization ?? '').replace(/^Bearer\s+/i, '');
      const user = tokens.get(token);
      const { p_limit: limit } = JSON.parse(init.body);
      const current = quotaCounts.get(user.id) ?? 0;
      if (current >= limit) {
        return Response.json({ allowed: false, used: current, limit, remaining: 0 });
      }
      const next = current + 1;
      quotaCounts.set(user.id, next);
      return Response.json({ allowed: true, used: next, limit, remaining: Math.max(limit - next, 0) });
    }
    providerCalls.push({
      url: target,
      method: init.method ?? 'GET',
      headers: init.headers,
      body: init.body ? JSON.parse(init.body) : undefined,
    });
    if (customFetch) {
      const result = await customFetch(target, init);
      if (result) return result;
    }
    if (target.startsWith('https://generativelanguage.googleapis.com/')) {
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Ответ Gemini' }] } }] });
    }
    if (target === 'https://openrouter.ai/api/v1/chat/completions' || target.endsWith('/chat/completions')) {
      return Response.json({ choices: [{ message: { content: 'Ответ шлюза' }, finish_reason: 'stop' }] });
    }
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Ответ OpenAI' }] }],
    });
  };

  const handler = createVercelAssistantHandler({
    supabaseUrl: 'https://proj.supabase.co',
    supabasePublishableKey: 'sb_publishable_fixture',
    apiKey: 'sk-server_openai_fixture_key',
    geminiApiKey: 'server_gemini_fixture_key_1234',
    allowedEmails: 'owner@example.com',
    dailyLimit,
    sessionSecret,
    fetchImpl,
  });

  return { handler, providerCalls, rpcCalls };
}

test('Requires valid Supabase JWT and rejects cross-origin or ChatGPT requests', async () => {
  const { handler } = createHarness();

  const missingAuth = await invoke(handler, '/api/assistant');
  assert.equal(missingAuth.status, 401);
  assert.equal(missingAuth.data.code, 'auth_required');

  const badAuth = await invoke(handler, '/api/assistant', { token: 'invalid-jwt' });
  assert.equal(badAuth.status, 401);
  assert.equal(badAuth.data.code, 'auth_required');

  const crossOrigin = await invoke(handler, '/api/assistant', {
    method: 'POST',
    origin: 'https://evil.example',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(crossOrigin.status, 403);

  const chatGptUnsupported = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'chatgpt', messages: question },
  });
  assert.equal(chatGptUnsupported.status, 400);
});

test('Allowlisted user gets server keys, consumes daily quota, and hits 429 when exhausted', async () => {
  const { handler, providerCalls, rpcCalls } = createHarness({ dailyLimit: 2 });

  const initial = await invoke(handler, '/api/assistant', { token: 'token-owner' });
  assert.equal(initial.status, 200);
  assert.equal(initial.data.openai, 'environment');
  assert.equal(initial.data.gemini, 'environment');
  assert.equal(initial.data.openrouter, 'none');
  assert.equal(initial.data.syntx, 'none');
  assert.equal(initial.data.chatgpt, 'unsupported');
  assert.equal(initial.data.byokEnabled, true);
  assert.deepEqual(initial.data.quota, { limit: 2, used: 0, remaining: 2 });

  const first = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(first.status, 200);
  assert.equal(first.data.text, 'Ответ Gemini');
  assert.deepEqual(first.data.quota, { limit: 2, used: 1, remaining: 1 });
  assert.equal(providerCalls[0].headers['x-goog-api-key'], 'server_gemini_fixture_key_1234');

  // Verify Node stream fallback works in addition to pre-parsed req.body
  const second = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    streamBody: true,
    body: { provider: 'openai', messages: question },
  });
  assert.equal(second.status, 200);
  assert.equal(second.data.text, 'Ответ OpenAI');
  assert.deepEqual(second.data.quota, { limit: 2, used: 2, remaining: 0 });
  assert.equal(providerCalls[1].headers.Authorization, 'Bearer sk-server_openai_fixture_key');

  const third = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(third.status, 429);
  assert.deepEqual(third.data.quota, { limit: 2, used: 2, remaining: 0 });
  assert.equal(providerCalls.length, 2);
  assert.deepEqual(rpcCalls, ['get', 'consume', 'consume', 'consume']);
});

test('Non-allowlisted user uses encrypted BYOK cookie isolated per user without touching server keys or quota', async () => {
  const { handler, providerCalls, rpcCalls } = createHarness();

  const status = await invoke(handler, '/api/assistant', { token: 'token-guest' });
  assert.equal(status.status, 200);
  assert.equal(status.data.openai, 'none');
  assert.equal(status.data.gemini, 'none');
  assert.equal(status.data.quota, undefined);

  const blockedWithoutKey = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'openai', messages: question },
  });
  assert.equal(blockedWithoutKey.status, 503);

  const guestOpenAiKey = 'sk-guest_personal_key_12345';
  const saved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'openai', key: guestOpenAiKey },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.openai, 'session');
  assert.equal(saved.data.gemini, 'none');
  const setCookie = saved.headers['set-cookie'];
  assert.ok(setCookie?.startsWith('crown_byok='));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('SameSite=Strict'));
  assert.ok(setCookie.includes('Secure'));
  const cookiePair = setCookie.split(';')[0];

  const reply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'openai', messages: question },
  });
  assert.equal(reply.status, 200);
  assert.equal(reply.data.text, 'Ответ OpenAI');
  assert.equal(reply.data.quota, undefined);
  assert.equal(providerCalls[0].headers.Authorization, `Bearer ${guestOpenAiKey}`);

  // Owner cannot inherit or replay guest's encrypted cookie (sub check fails cleanly and falls back to server key)
  const ownerWithGuestCookie = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    cookie: cookiePair,
    body: { provider: 'openai', messages: question },
  });
  assert.equal(ownerWithGuestCookie.status, 200);
  assert.equal(providerCalls[1].headers.Authorization, 'Bearer sk-server_openai_fixture_key');

  const cleared = await invoke(handler, '/api/assistant/key?provider=openai', {
    method: 'DELETE',
    token: 'token-guest',
    cookie: cookiePair,
  });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.data.openai, 'none');
  assert.ok(cleared.headers['set-cookie']?.includes('Max-Age=0'));
  assert.deepEqual(rpcCalls, ['consume']);
});

test('Gemini accepts AQ. keys, rejects truncated ... keys, auto-fallbacks on 404, and surfaces region 400 errors', async () => {
  let mode = 'fallback-404';
  const { handler, providerCalls } = createHarness({
    dailyLimit: 0,
    customFetch: async (url) => {
      if (url.endsWith('/models/gemini-2.5-flash:generateContent') && mode === 'fallback-404') {
        return Response.json({ error: { status: 'NOT_FOUND', message: 'Model not found' } }, { status: 404 });
      }
      if (url === 'https://generativelanguage.googleapis.com/v1beta/models') {
        return Response.json({
          models: [
            { name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent'] },
            { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        });
      }
      if (url.endsWith('/models/gemini-2.0-flash:generateContent')) {
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Ответ после автоподбора' }] } }] });
      }
      if (mode === 'geo-blocked') {
        return Response.json({
          error: {
            code: 400,
            status: 'FAILED_PRECONDITION',
            message: 'User location is not supported for the API use.',
          },
        }, { status: 400 });
      }
      return undefined;
    },
  });

  const truncated = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'gemini', key: 'AQ.Ab8RN6q...XYZ123456789' },
  });
  assert.equal(truncated.status, 400);
  assert.ok(truncated.data.error.includes('Copy key'));

  const aqKey = 'AQ.Ab8RN6qTestKey1234567890_abc-XYZ';
  const accepted = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'gemini', key: `"${aqKey}"` },
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.data.gemini, 'session');
  const cookiePair = accepted.headers['set-cookie'].split(';')[0];

  const autoFallbackReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(autoFallbackReply.status, 200);
  assert.equal(autoFallbackReply.data.text, 'Ответ после автоподбора');
  assert.equal(providerCalls[0].headers['x-goog-api-key'], aqKey);
  assert.deepEqual(providerCalls[0].body.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  assert.equal(providerCalls[1].url, 'https://generativelanguage.googleapis.com/v1beta/models');
  assert.equal(providerCalls[2].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent');
  assert.equal(providerCalls[2].body.generationConfig.thinkingConfig, undefined);

  mode = 'geo-blocked';
  const regionBlocked = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(regionBlocked.status, 403);
  assert.ok(regionBlocked.data.error.includes('OpenRouter'));
});

test('OpenRouter and SYNTX.AI work via BYOK with custom models and SSRF protection on Base URL', async () => {
  const { handler, providerCalls } = createHarness();

  const badKey = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'openrouter', key: 'sk-not-openrouter-key-12345' },
  });
  assert.equal(badKey.status, 400);

  const orKey = 'sk-or-v1-test_openrouter_key_123456';
  const orSaved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'openrouter', key: orKey, model: 'anthropic/claude-3.5-sonnet' },
  });
  assert.equal(orSaved.status, 200);
  assert.equal(orSaved.data.openrouter, 'session');
  assert.equal(orSaved.data.models.openrouter, 'anthropic/claude-3.5-sonnet');
  let cookiePair = orSaved.headers['set-cookie'].split(';')[0];

  const orReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'openrouter', messages: question },
  });
  assert.equal(orReply.status, 200);
  assert.equal(orReply.data.text, 'Ответ шлюза');
  assert.equal(providerCalls[0].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(providerCalls[0].headers.Authorization, `Bearer ${orKey}`);
  assert.equal(providerCalls[0].headers['HTTP-Referer'], 'https://crown.example.vercel.app');
  assert.equal(providerCalls[0].headers['X-Title'], 'Crown Atlas');
  assert.equal(providerCalls[0].body.model, 'anthropic/claude-3.5-sonnet');
  assert.equal(providerCalls[0].body.messages[0].role, 'system');

  for (const unsafeUrl of [
    'http://api.syntx.ai/v1',
    'https://localhost/v1',
    'https://127.0.0.1/v1',
    'https://10.0.0.5/v1',
    'https://[::1]/v1',
    'https://internal-host/v1',
  ]) {
    const rejected = await invoke(handler, '/api/assistant/key', {
      method: 'POST',
      token: 'token-guest',
      cookie: cookiePair,
      body: { provider: 'syntx', key: 'syntx_token_1234567890', baseUrl: unsafeUrl },
    });
    assert.equal(rejected.status, 400, `Expected 400 for unsafe URL ${unsafeUrl}`);
  }

  const syntxSaved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: {
      provider: 'syntx',
      key: 'syntx_token_1234567890',
      baseUrl: 'https://custom.syntx.example/api/v1/',
      model: 'claude-sonnet',
    },
  });
  assert.equal(syntxSaved.status, 200);
  assert.equal(syntxSaved.data.syntx, 'session');
  assert.equal(syntxSaved.data.syntxBaseUrl, 'https://custom.syntx.example/api/v1');
  assert.equal(syntxSaved.data.models.syntx, 'claude-sonnet');
  cookiePair = syntxSaved.headers['set-cookie'].split(';')[0];

  const syntxReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'syntx', messages: question },
  });
  assert.equal(syntxReply.status, 200);
  assert.equal(providerCalls[1].url, 'https://custom.syntx.example/api/v1/chat/completions');
  assert.equal(providerCalls[1].headers.Authorization, 'Bearer syntx_token_1234567890');
  assert.equal(providerCalls[1].body.model, 'claude-sonnet');
});

test('Atlas context is validated, formatted into prompt, and rejects malformed payloads', async () => {
  const { handler, providerCalls } = createHarness({ dailyLimit: 0 });

  const validAtlas = {
    worlds: [
      {
        title: 'Асгард',
        subtitle: 'Фокус и обучение',
        branches: [
          {
            title: 'Концентрация',
            skills: [
              {
                title: 'Глубокая работа',
                description: '25 минут без отвлечений',
                level: 3,
                currentXp: 50,
                xpToNextLevel: 300,
                minutes: 25,
                entries7: 2,
                entries30: 5,
                xp30: 125,
                requires: 'Один приоритет',
                sphere: 'Университет',
              },
            ],
          },
        ],
      },
    ],
    librarySkills: [
      {
        title: 'Переговоры',
        description: 'Спокойный разбор договорённостей',
        level: 2,
        currentXp: 40,
        xpToNextLevel: 200,
        minutes: 20,
        entries7: 1,
        entries30: 1,
        xp30: 25,
        sphere: 'Бизнес',
      },
    ],
    archivedTitles: ['Старый навык'],
  };

  const ok = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'openai', messages: question, atlas: validAtlas },
  });
  assert.equal(ok.status, 200);
  const promptText = providerCalls[0].body.input[0].content;
  assert.ok(promptText.includes('Мир «Асгард» (Фокус и обучение)'));
  assert.ok(promptText.includes('Ветвь «Концентрация»'));
  assert.ok(promptText.includes('Глубокая работа [ур.3, XP 50/300'));
  assert.ok(promptText.includes('требует: Один приоритет'));
  assert.ok(promptText.includes('Переговоры'));
  assert.ok(promptText.includes('сфера: Бизнес'));
  assert.ok(promptText.includes('В архиве: Старый навык'));

  const badAtlas = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: {
      provider: 'openai',
      messages: question,
      atlas: {
        ...validAtlas,
        librarySkills: [{ ...validAtlas.librarySkills[0], entries7: 10, entries30: 2 }],
      },
    },
  });
  assert.equal(badAtlas.status, 400);
});

test('Vercel entrypoints reject unauthenticated requests without hitting external services', async () => {
  const indexRes = await invoke(assistantIndexHandler, '/api/assistant');
  assert.equal(indexRes.status, 401);
  assert.equal(indexRes.data.code, 'auth_required');

  const keyRes = await invoke(assistantKeyHandler, '/api/assistant/key', {
    method: 'POST',
    body: { provider: 'openai', key: 'sk-test_1234567890123' },
  });
  assert.equal(keyRes.status, 401);
  assert.equal(keyRes.data.code, 'auth_required');
});

test('Gemini falls back on 503 overload via model discovery and static fallbacks, and reports 503 clearly when all fail', async () => {
  let scenario = 'discover-503';
  const { handler, providerCalls } = createHarness({
    dailyLimit: 0,
    customFetch: async (url) => {
      if (scenario === 'discover-503') {
        if (url.endsWith('/models/gemini-2.5-flash:generateContent')) {
          return Response.json({
            error: { code: 503, message: 'The model is overloaded.', status: 'UNAVAILABLE' },
          }, { status: 503 });
        }
        if (url === 'https://generativelanguage.googleapis.com/v1beta/models') {
          return Response.json({
            models: [
              { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            ],
          });
        }
        if (url.endsWith('/models/gemini-2.5-flash-lite:generateContent')) {
          return Response.json({ candidates: [{ content: { parts: [{ text: 'Ответ после 503' }] } }] });
        }
      }
      if (scenario === 'static-fallback') {
        if (url.endsWith('/models/gemini-2.5-flash:generateContent')) {
          return Response.json({ error: { code: 503, status: 'UNAVAILABLE', message: 'Overloaded' } }, { status: 503 });
        }
        if (url === 'https://generativelanguage.googleapis.com/v1beta/models') {
          return Response.json({ error: { code: 403, status: 'PERMISSION_DENIED' } }, { status: 403 });
        }
        if (url.endsWith('/models/gemini-2.5-flash-lite:generateContent')) {
          return Response.json({ candidates: [{ content: { parts: [{ text: 'Ответ через статический резерв' }] } }] });
        }
      }
      if (scenario === 'all-503') {
        if (url === 'https://generativelanguage.googleapis.com/v1beta/models') {
          return Response.json({
            models: [
              { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
            ],
          });
        }
        return Response.json({ error: { code: 503, status: 'UNAVAILABLE', message: 'High demand' } }, { status: 503 });
      }
      return undefined;
    },
  });

  const discovered = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(discovered.status, 200);
  assert.equal(discovered.data.text, 'Ответ после 503');
  assert.equal(discovered.data.model, 'gemini-2.5-flash-lite');
  assert.equal(providerCalls.length, 3);

  scenario = 'static-fallback';
  const staticRes = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(staticRes.status, 200);
  assert.equal(staticRes.data.text, 'Ответ через статический резерв');
  assert.equal(staticRes.data.model, 'gemini-2.5-flash-lite');

  scenario = 'all-503';
  const overloaded = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(overloaded.status, 503);
  assert.ok(overloaded.data.error.includes('HTTP 503'));
  assert.ok(overloaded.data.error.includes('перегружена'));
});

test('AppContext sections are validated and formatted into prompt, and reject invalid counts', async () => {
  const { handler, providerCalls } = createHarness({ dailyLimit: 0 });

  const validAppContext = {
    section: { id: 'habits', title: 'Привычки и Оковы', hint: 'Гьяллархорн и Оковы Фенрира' },
    tasks: {
      todayTotal: 3,
      todayDone: 1,
      bigThree: [{ title: 'Написать отчёт', done: false, time: '10:00' }],
      upcoming: [{ title: 'Чтение', minutes: 20 }],
      overdueCount: 0,
      backlogCount: 2,
      focusMinutes7: 95,
    },
    habits: {
      activeHabits: [{ title: 'Зарядка', doneToday: 'minimum', entries7: 4 }],
      activeChains: [{ title: 'Сахар', days: 5, urges: 2, replacement: 'Стакан воды' }],
    },
    review: {
      profileLevel: 4,
      todayClosed: false,
      yesterdayNextStep: 'Начать с зарядки',
      latestCheckIn: { date: '2026-11-23', energy: 7, focus: 8, stress: 3, note: 'Бодрое утро' },
      norn: { wins: 'Держал ритм', reason: 'Поздний сон', next: 'Ложиться до 23:30' },
    },
  };

  const ok = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: { provider: 'openai', messages: question, appContext: validAppContext },
  });
  assert.equal(ok.status, 200);
  const promptText = providerCalls[0].body.input[0].content;
  assert.ok(promptText.includes('Текущий экран: «Привычки и Оковы»'));
  assert.ok(promptText.includes('сегодня 1/3'));
  assert.ok(promptText.includes('Написать отчёт (10:00)'));
  assert.ok(promptText.includes('Зарядка [сегодня: минимум, за 7д: 4]'));
  assert.ok(promptText.includes('Сахар [5 дн., порывов удержано: 2, замена: Стакан воды]'));
  assert.ok(promptText.includes('Нить Норн текущей недели'));

  const bad = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-owner',
    body: {
      provider: 'openai',
      messages: question,
      appContext: { ...validAppContext, tasks: { ...validAppContext.tasks, todayTotal: 2, todayDone: 5 } },
    },
  });
  assert.equal(bad.status, 400);
});

test('OpenRouter strips think tags, retries with excluded reasoning when empty or 402/400, and surfaces upstream detail', async () => {
  let scenario = 'reasoning-400';
  const { handler, providerCalls } = createHarness({
    dailyLimit: 0,
    customFetch: async (_url, init) => {
      const body = init.body ? JSON.parse(init.body) : {};
      if (scenario === 'reasoning-400') {
        if (body.reasoning) {
          return Response.json({ error: { message: 'reasoning parameter not supported' } }, { status: 400 });
        }
        return Response.json({ choices: [{ message: { content: '<think>скрытые мысли</think>\nГотовый короткий совет' }, finish_reason: 'stop' }] });
      }
      if (scenario === 'empty-think') {
        if (!body.reasoning?.exclude) {
          return Response.json({ choices: [{ message: { content: '<think>очень длинные размышления' }, finish_reason: 'length' }] });
        }
        return Response.json({ choices: [{ message: { content: 'Ответ без скрытых мыслей' }, finish_reason: 'stop' }] });
      }
      if (scenario === 'http200-error') {
        return Response.json({ error: { code: 403, message: 'No endpoints found matching your data policy' } });
      }
      return undefined;
    },
  });

  const saved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'openrouter', key: 'sk-or-v1-test_openrouter_retry_123', model: 'deepseek/deepseek-r1:free' },
  });
  assert.equal(saved.status, 200);
  const cookiePair = saved.headers['set-cookie'].split(';')[0];

  const retried400 = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'openrouter', messages: question },
  });
  assert.equal(retried400.status, 200);
  assert.equal(retried400.data.text, 'Готовый короткий совет');
  assert.equal(providerCalls[0].body.max_tokens, 4096);
  assert.equal(providerCalls[1].body.max_tokens, 1200);
  assert.equal(providerCalls[1].body.reasoning, undefined);

  scenario = 'empty-think';
  const excludedReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'openrouter', messages: question },
  });
  assert.equal(excludedReply.status, 200);
  assert.equal(excludedReply.data.text, 'Ответ без скрытых мыслей');
  assert.deepEqual(providerCalls.at(-1).body.reasoning, { effort: 'low', exclude: true });

  scenario = 'http200-error';
  const errReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'openrouter', messages: question },
  });
  assert.equal(errReply.status, 403);
  assert.ok(errReply.data.error.includes('No endpoints found matching your data policy'));
});

test('NVIDIA NIM and custom OpenAI-compatible providers work via BYOK with Base URL validation', async () => {
  const { handler, providerCalls } = createHarness({
    customFetch: async (url) => {
      if (url === 'https://integrate.api.nvidia.com/v1/chat/completions') {
        return Response.json({
          choices: [{ message: { content: '<think>черновик</think>\nОтвет NVIDIA NIM' }, finish_reason: 'stop' }],
        });
      }
      if (url === 'https://api.groq.com/openai/v1/chat/completions') {
        return Response.json({
          choices: [{ message: { content: 'Ответ кастомного провайдера' }, finish_reason: 'stop' }],
        });
      }
      return undefined;
    },
  });

  const initial = await invoke(handler, '/api/assistant', { token: 'token-guest' });
  assert.equal(initial.status, 200);
  assert.equal(initial.data.nvidia, 'none');
  assert.equal(initial.data.custom, 'none');
  assert.equal(initial.data.nvidiaBaseUrl, 'https://integrate.api.nvidia.com/v1');
  assert.equal(initial.data.models.nvidia, 'meta/llama-3.3-70b-instruct');
  assert.equal(initial.data.customBaseUrl, 'https://api.deepseek.com/v1');
  assert.equal(initial.data.models.custom, 'deepseek-chat');

  for (const unsafeUrl of ['http://integrate.api.nvidia.com/v1', 'https://localhost/v1', 'https://192.168.1.5/v1']) {
    const rejectedNvidia = await invoke(handler, '/api/assistant/key', {
      method: 'POST',
      token: 'token-guest',
      body: { provider: 'nvidia', key: 'nvapi-test_key_1234567890', baseUrl: unsafeUrl },
    });
    assert.equal(rejectedNvidia.status, 400);

    const rejectedCustom = await invoke(handler, '/api/assistant/key', {
      method: 'POST',
      token: 'token-guest',
      body: { provider: 'custom', key: 'gsk_test_custom_123456', baseUrl: unsafeUrl },
    });
    assert.equal(rejectedCustom.status, 400);
  }

  const nvidiaKey = 'nvapi-test_key_1234567890';
  const nvidiaSaved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    body: { provider: 'nvidia', key: nvidiaKey, model: 'deepseek-ai/deepseek-r1' },
  });
  assert.equal(nvidiaSaved.status, 200);
  assert.equal(nvidiaSaved.data.nvidia, 'session');
  assert.equal(nvidiaSaved.data.models.nvidia, 'deepseek-ai/deepseek-r1');
  let cookiePair = nvidiaSaved.headers['set-cookie'].split(';')[0];

  const nvidiaReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'nvidia', messages: question },
  });
  assert.equal(nvidiaReply.status, 200);
  assert.equal(nvidiaReply.data.text, 'Ответ NVIDIA NIM');
  assert.equal(providerCalls[0].url, 'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(providerCalls[0].headers.Authorization, `Bearer ${nvidiaKey}`);
  assert.equal(providerCalls[0].body.model, 'deepseek-ai/deepseek-r1');

  const customSaved = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: {
      provider: 'custom',
      key: 'gsk_test_custom_123456',
      baseUrl: 'https://api.groq.com/openai/v1/',
      model: 'llama-3.3-70b-versatile',
    },
  });
  assert.equal(customSaved.status, 200);
  assert.equal(customSaved.data.custom, 'session');
  assert.equal(customSaved.data.customBaseUrl, 'https://api.groq.com/openai/v1');
  assert.equal(customSaved.data.models.custom, 'llama-3.3-70b-versatile');
  cookiePair = customSaved.headers['set-cookie'].split(';')[0];

  const customReply = await invoke(handler, '/api/assistant', {
    method: 'POST',
    token: 'token-guest',
    cookie: cookiePair,
    body: { provider: 'custom', messages: question },
  });
  assert.equal(customReply.status, 200);
  assert.equal(customReply.data.text, 'Ответ кастомного провайдера');
  assert.equal(providerCalls[1].url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(providerCalls[1].headers.Authorization, 'Bearer gsk_test_custom_123456');
  assert.equal(providerCalls[1].body.model, 'llama-3.3-70b-versatile');

  const clearedNvidia = await invoke(handler, '/api/assistant/key?provider=nvidia', {
    method: 'DELETE',
    token: 'token-guest',
    cookie: cookiePair,
  });
  assert.equal(clearedNvidia.status, 200);
  assert.equal(clearedNvidia.data.nvidia, 'none');
  assert.equal(clearedNvidia.data.custom, 'session');
});

test('Capacitor native origins support CORS preflight, Bearer auth, and encrypted X-Crown-Byok header', async () => {
  const { handler, providerCalls } = createHarness();
  const nativeOrigin = 'https://localhost';

  const preflight = await invoke(handler, '/api/assistant', {
    method: 'OPTIONS',
    origin: nativeOrigin,
    secFetchSite: 'cross-site',
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['access-control-allow-origin'], nativeOrigin);
  assert.match(preflight.headers['access-control-allow-headers'], /Authorization/);
  assert.match(preflight.headers['access-control-allow-headers'], /X-Crown-Byok/);

  const evilPreflight = await invoke(handler, '/api/assistant', {
    method: 'OPTIONS',
    origin: 'https://evil.example',
    secFetchSite: 'cross-site',
  });
  assert.equal(evilPreflight.status, 403);

  const statusRes = await invoke(handler, '/api/assistant', {
    method: 'GET',
    origin: nativeOrigin,
    secFetchSite: 'cross-site',
    token: 'token-owner',
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.headers['access-control-allow-origin'], nativeOrigin);
  assert.equal(statusRes.data.gemini, 'environment');

  const savedKey = await invoke(handler, '/api/assistant/key', {
    method: 'POST',
    origin: 'capacitor://localhost',
    secFetchSite: 'cross-site',
    token: 'token-guest',
    body: { provider: 'gemini', key: 'AQ.native_guest_gemini_key_123456' },
  });
  assert.equal(savedKey.status, 200);
  assert.equal(savedKey.data.gemini, 'session');
  assert.equal(savedKey.headers['set-cookie'], undefined);
  const byokToken = savedKey.headers['x-crown-byok'];
  assert.ok(byokToken && byokToken.length > 20);

  const ask = await invoke(handler, '/api/assistant', {
    method: 'POST',
    origin: 'capacitor://localhost',
    secFetchSite: 'cross-site',
    token: 'token-guest',
    byokHeader: byokToken,
    body: { provider: 'gemini', messages: question },
  });
  assert.equal(ask.status, 200);
  assert.equal(ask.data.text, 'Ответ Gemini');
  assert.equal(providerCalls.length, 1);

  const deleted = await invoke(handler, '/api/assistant/key?provider=gemini', {
    method: 'DELETE',
    origin: 'capacitor://localhost',
    secFetchSite: 'cross-site',
    token: 'token-guest',
    byokHeader: byokToken,
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.data.gemini, 'none');
  assert.equal(deleted.headers['x-crown-byok'], '');
});
