import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { openAiMiddleware } from './openai.mjs';

const question = [{ role: 'user', text: 'Тестовый вопрос' }];
const scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const issuer = 'https://auth.openai.com';
const planClient = 'oaiapp_fixture';
const answer = { status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Ответ OpenAI' }] }] };

async function fixture(t, options) {
  const root = await mkdtemp(join(tmpdir(), 'crown-assistant-test-'));
  const middleware = openAiMiddleware({ ...options, root });
  const server = createServer((request, response) => middleware(request, response, () => response.writeHead(404).end()));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await unlink(join(root, '.crown-chatgpt-host')).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(root);
  });
  let cookie;
  return async (path = '', { method = 'GET', body, origin = base } = {}) => {
    const response = await fetch(`${base}/api/assistant${path}`, {
      method,
      headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { status: response.status, data: await response.json() };
  };
}

test('Routes Gemini and OpenAI independently and requires an explicit connected provider', async (t) => {
  const calls = [];
  const request = await fixture(t, {
    fetchImpl: async (url, init) => {
      calls.push({ url, ...init, body: JSON.parse(init.body) });
      if (url.startsWith('https://generativelanguage.googleapis.com/')) {
        return Response.json({ candidates: [{ content: { parts: [{ text: 'thought', thought: true }, { text: 'Ответ Gemini' }] } }] });
      }
      return Response.json(answer);
    },
  });
  const openAiKey = 'sk-fixture_credential_openai';
  const geminiKey = 'fixture_credential_gemini';
  assert.equal((await request('/key', { method: 'POST', body: { key: openAiKey }, origin: 'https://example.test' })).status, 403);
  assert.equal((await request('/key', { method: 'POST', body: { key: openAiKey } })).data.openai, 'session');
  assert.equal((await request('/key', { method: 'POST', body: { provider: 'gemini', key: geminiKey } })).data.gemini, 'session');
  const ask = (provider) => request('', { method: 'POST', body: { provider, messages: question } });
  assert.equal((await ask('gemini')).data.text, 'Ответ Gemini');
  assert.equal(calls[0].headers['x-goog-api-key'], geminiKey);
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[0].body.contents[0].parts[0].text, question[0].text);
  assert.equal((await ask('openai')).data.text, 'Ответ OpenAI');
  assert.equal(calls[1].headers.Authorization, `Bearer ${openAiKey}`);
  assert.equal((await ask('chatgpt')).status, 503);
  assert.equal((await request('/key?provider=gemini', { method: 'DELETE' })).data.openai, 'session');
  assert.equal((await ask('gemini')).status, 503);
  assert.equal(calls.length, 2);
});

test('Binds ChatGPT consent to the correct browser attempt and uses only the plan token', async (t) => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const key = { ...await exportJWK(publicKey), kid: 'fixture', alg: 'RS256' };
  let authorize;
  let permission = scope;
  let exchanges = 0;
  let refreshes = 0;
  let revoked = false;
  let rejectInference = false;
  const request = await fixture(t, {
    apiKey: 'sk-fixture_separate_billing',
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/jwks.json')) return Response.json({ keys: [key] });
      if (url.endsWith('/oauth/token')) {
        if (init.body.get('grant_type') === 'refresh_token') {
          refreshes += 1;
          assert.equal(init.body.get('refresh_token'), 'fixture_refresh');
          return Response.json({ access_token: 'fixture_renewed', refresh_token: 'fixture_rotated', expires_in: 3600 });
        }
        exchanges += 1;
        assert.equal(init.body.get('client_id'), planClient);
        assert.equal(init.body.get('redirect_uri'), authorize.searchParams.get('redirect_uri'));
        assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'), authorize.searchParams.get('code_challenge'));
        const id_token = await new SignJWT({ nonce: authorize.searchParams.get('nonce') })
          .setProtectedHeader({ alg: 'RS256', kid: key.kid }).setIssuer(issuer).setAudience(planClient)
          .setSubject('fixture-user').setIssuedAt().setExpirationTime('5m').sign(privateKey);
        return Response.json({ id_token, scope: permission, access_token: 'fixture_access', refresh_token: 'fixture_refresh', expires_in: 10 });
      }
      if (url.endsWith('/oauth/revoke')) {
        assert.equal(init.body.get('token'), 'fixture_rotated');
        revoked = true;
        return new Response(null);
      }
      assert.equal(init.headers.Authorization, 'Bearer fixture_renewed');
      if (url.endsWith('/models')) return Response.json({ models: [{ slug: 'gpt-fixture', visibility: 'list' }] });
      assert.equal(url, 'https://api.openai.com/v1/responses');
      const { stream, store, max_output_tokens, model } = JSON.parse(init.body);
      assert.equal(stream, true);
      assert.equal(store, false);
      assert.equal(max_output_tokens, undefined);
      assert.equal(model, 'gpt-fixture');
      const event = rejectInference
        ? { type: 'response.failed', response: { status: 'failed', error: { code: 'subscription_sharing_usage_limit_exceeded' } } }
        : { type: 'response.completed', response: answer };
      return new Response(`data: ${JSON.stringify(event)}\r\n\r\n`);
    },
  });
  async function begin() {
    const { data } = await request('/chatgpt', { method: 'POST', body: {} });
    authorize = new URL(data.authUrl);
    const callback = new URL(authorize.searchParams.get('redirect_uri'));
    callback.search = new URLSearchParams({ client_id: planClient, state: authorize.searchParams.get('state'), code: 'fixture-code' });
    return callback;
  }
  const ask = () => request('', { method: 'POST', body: { provider: 'chatgpt', messages: question } });
  const original = await begin();
  assert.equal(authorize.searchParams.get('client_id'), 'dynamic_agent_client');
  const invalid = new URL(original);
  invalid.searchParams.set('state', 'invalid');
  assert.equal((await fetch(invalid)).status, 404);
  assert.equal(exchanges, 0);

  permission = 'openid profile email';
  assert.equal((await fetch(original)).status, 400);
  assert.equal((await request()).data.chatgpt, 'none');
  assert.equal((await ask()).status, 503);

  permission = scope;
  const retry = await begin();
  assert.equal(authorize.searchParams.get('client_id'), planClient);
  assert.equal(authorize.searchParams.get('prompt'), 'consent');
  assert.equal((await fetch(retry)).status, 200);
  const status = (await request()).data;
  assert.equal(status.chatgpt, 'session');
  assert.ok(!JSON.stringify(status).includes('fixture_access'));
  assert.equal((await ask()).data.text, 'Ответ OpenAI');
  assert.equal(refreshes, 1);
  rejectInference = true;
  assert.equal((await ask()).status, 429);
  assert.equal((await request('/chatgpt', { method: 'DELETE' })).data.chatgpt, 'none');
  assert.ok(revoked);
  assert.equal((await ask()).status, 503);
});
