import { randomUUID } from 'node:crypto';
import {
  conversationInput,
  defaultGeminiModel,
  defaultModel,
  defaultOpenRouterModel,
  defaultSyntxBaseUrl,
  defaultSyntxModel,
  invokeProvider,
  keyProviders,
  keyValidationError,
  normalizeBaseUrl,
  normalizeFreeModel,
  normalizeModel,
  providerError,
  readJson,
  reply,
  validKey,
} from './assistant-core.mjs';
import { chatGptAuth } from './chatgpt.mjs';

const endpoint = '/api/assistant';
const cookieName = 'crown_openai';
const sessionSeconds = 8 * 60 * 60;
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function permittedOrigin(request) {
  if (!loopbackAddresses.has(request.socket.remoteAddress)) return false;
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/i.test(request.headers.host ?? '')) return false;
  const host = new URL(`${request.socket.encrypted ? 'https' : 'http'}://${request.headers.host}`);
  return loopbackHosts.has(host.hostname) && (!request.headers['sec-fetch-site'] || request.headers['sec-fetch-site'] === 'same-origin' || request.headers['sec-fetch-site'] === 'none')
    && (request.headers.origin === host.origin || (request.method === 'GET' && !request.headers.origin));
}

function getSessionId(request) {
  return (request.headers.cookie ?? '').match(/(?:^|;\s*)crown_openai=([a-f0-9-]{36})(?:;|$)/i)?.[1];
}

function sendSessionCookie(request, response, id, age) {
  response.setHeader('Set-Cookie', `${cookieName}=${id}; Path=${endpoint}; HttpOnly; SameSite=Strict; Max-Age=${age}${request.socket.encrypted ? '; Secure' : ''}`);
}

async function getChatGptModel(credentials, fetchImpl, signal) {
  if (credentials.model) return { slug: credentials.model };
  const response = await fetchImpl('https://api.openai.com/v1/models', {
    headers: { Authorization: `Bearer ${credentials.accessToken}` }, signal, redirect: 'error',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) return { status: response.status, code: data?.error?.code };
  const models = (Array.isArray(data?.models) ? data.models : [])
    .filter((item) => item?.visibility === 'list' && /^gpt-[a-z0-9][a-z0-9.-]{0,78}$/.test(item.slug ?? ''));
  const selected = models.find(({ slug }) => slug === defaultModel)
    ?? models.find(({ slug }) => slug.endsWith('-luna')) ?? models[0];
  if (!selected) return { status: 502 };
  credentials.model = selected.slug;
  return { slug: credentials.model };
}

export function openAiMiddleware({
  apiKey,
  model: rawModel,
  geminiApiKey,
  geminiModel: rawGeminiModel,
  openRouterApiKey,
  openRouterModel: rawOpenRouterModel,
  syntxApiKey,
  syntxModel: rawSyntxModel,
  syntxBaseUrl: rawSyntxBaseUrl,
  root = process.cwd(),
  fetchImpl = fetch,
} = {}) {
  const configured = {
    openai: validKey(apiKey, 'openai'),
    gemini: validKey(geminiApiKey, 'gemini'),
    openrouter: validKey(openRouterApiKey, 'openrouter'),
    syntx: validKey(syntxApiKey, 'syntx'),
  };
  const model = normalizeModel(rawModel, 'gpt', defaultModel);
  const geminiModel = normalizeModel(rawGeminiModel, 'gemini', defaultGeminiModel);
  const openRouterModel = normalizeFreeModel(rawOpenRouterModel, defaultOpenRouterModel);
  const syntxModel = normalizeFreeModel(rawSyntxModel, defaultSyntxModel);
  const syntxBaseUrl = normalizeBaseUrl(rawSyntxBaseUrl, defaultSyntxBaseUrl) ?? defaultSyntxBaseUrl;
  const chatgpt = chatGptAuth({ root, fetchImpl });
  const sessions = new Map();
  let activeRequests = 0;

  async function handle(request, response, path) {
    if (!permittedOrigin(request)) return reply(response, 403, { error: 'Помощник доступен только из локального приложения.' });
    if (request.method === 'POST' && request.headers['content-type']?.split(';')[0] !== 'application/json') {
      return reply(response, 415, { error: 'Нужен запрос в формате JSON.' });
    }
    const now = Date.now();
    for (const [id, session] of sessions) {
      if (session.expires <= now) {
        session.chatgpt.pending?.stop();
        sessions.delete(id);
      }
    }
    const sessionId = getSessionId(request);
    let entry = sessions.get(sessionId);
    function ensureSession() {
      if (entry) return entry;
      if (sessions.size >= 24) return null;
      const id = randomUUID();
      entry = { keys: {}, config: {}, chatgpt: {}, expires: now + sessionSeconds * 1000 };
      sessions.set(id, entry);
      sendSessionCookie(request, response, id, sessionSeconds);
      return entry;
    }
    const activeModels = () => ({
      gemini: entry?.config.geminiModel ?? entry?.resolvedGeminiModel ?? geminiModel,
      openrouter: entry?.config.openRouterModel ?? openRouterModel,
      syntx: entry?.config.syntxModel ?? syntxModel,
    });
    const activeSyntxBaseUrl = () => entry?.config.syntxBaseUrl ?? syntxBaseUrl;
    const status = () => {
      const keyMode = (provider) => entry?.keys[provider] ? 'session' : configured[provider] ? 'environment' : 'none';
      const plan = entry?.chatgpt;
      return {
        mode: keyMode('openai'),
        openai: keyMode('openai'),
        gemini: keyMode('gemini'),
        openrouter: keyMode('openrouter'),
        syntx: keyMode('syntx'),
        chatgpt: plan?.credentials ? 'session' : plan?.pending ? 'pending' : 'none',
        email: plan?.credentials?.email,
        chatgptIssue: plan?.issue,
        models: activeModels(),
        syntxBaseUrl: activeSyntxBaseUrl(),
      };
    };
    if (path === `${endpoint}/chatgpt`) {
      if (request.method === 'DELETE') {
        const notice = entry && await chatgpt.disconnect(entry.chatgpt);
        return reply(response, 200, { ...status(), notice });
      }
      if (request.method !== 'POST') return reply(response, 405, { error: 'Действие не поддерживается.' });
      if (!await readJson(request)) return reply(response, 400, { error: 'Не удалось прочитать запрос на подключение.' });
      const session = ensureSession();
      if (!session) return reply(response, 429, { error: 'Достигнут лимит локальных подключений. Попробуйте позже.' });
      if (session.chatgpt.credentials) return reply(response, 409, { error: 'Сначала отключите текущий аккаунт ChatGPT.' });
      try {
        const authUrl = await chatgpt.begin(session.chatgpt);
        return reply(response, 200, { ...status(), authUrl });
      } catch {
        return reply(response, 502, { error: 'Не удалось подготовить вход в ChatGPT. Попробуйте снова.' });
      }
    }
    if (path === `${endpoint}/key`) {
      const body = request.method === 'POST' ? await readJson(request) : null;
      const provider = new URL(request.url, 'http://localhost').searchParams.get('provider') ?? body?.provider ?? 'openai';
      if (!keyProviders.includes(provider)) return reply(response, 400, { error: 'Неизвестный поставщик.' });
      if (request.method === 'DELETE') {
        if (entry) {
          delete entry.keys[provider];
          if (provider === 'gemini') {
            delete entry.config.geminiModel;
            delete entry.resolvedGeminiModel;
          }
          if (provider === 'openrouter') delete entry.config.openRouterModel;
          if (provider === 'syntx') {
            delete entry.config.syntxModel;
            delete entry.config.syntxBaseUrl;
          }
        }
        return reply(response, 200, status());
      }
      if (request.method !== 'POST') return reply(response, 405, { error: 'Действие не поддерживается.' });
      const key = validKey(body?.key, provider);
      if (!key) return reply(response, 400, { error: keyValidationError(body?.key, provider) });

      let parsedBaseUrl;
      if (provider === 'syntx' && typeof body?.baseUrl === 'string' && body.baseUrl.trim()) {
        parsedBaseUrl = normalizeBaseUrl(body.baseUrl);
        if (!parsedBaseUrl) {
          return reply(response, 400, { error: 'Укажите корректный HTTPS-адрес Base URL (например, https://api.syntx.ai/v1). Локальные и IP-адреса не поддерживаются.' });
        }
      }

      let chosenModel;
      if (typeof body?.model === 'string' && body.model.trim()) {
        if (provider === 'gemini') {
          chosenModel = normalizeModel(body.model, 'gemini', '');
          if (!chosenModel) return reply(response, 400, { error: 'Укажите корректное имя модели Gemini (например, gemini-3.8-flash или gemini-2.5-flash).' });
        } else if (provider === 'openrouter' || provider === 'syntx') {
          chosenModel = normalizeFreeModel(body.model, '');
          if (!chosenModel) return reply(response, 400, { error: 'Укажите корректный идентификатор модели без пробелов.' });
        }
      }

      const session = ensureSession();
      if (!session) return reply(response, 429, { error: 'Достигнут лимит локальных подключений. Попробуйте позже.' });
      session.keys[provider] = key;
      if (provider === 'gemini') {
        delete session.resolvedGeminiModel;
        if (chosenModel) session.config.geminiModel = chosenModel;
        else delete session.config.geminiModel;
      } else if (provider === 'openrouter') {
        if (chosenModel) session.config.openRouterModel = chosenModel;
        else delete session.config.openRouterModel;
      } else if (provider === 'syntx') {
        if (chosenModel) session.config.syntxModel = chosenModel;
        else delete session.config.syntxModel;
        if (parsedBaseUrl) session.config.syntxBaseUrl = parsedBaseUrl;
        else delete session.config.syntxBaseUrl;
      }
      return reply(response, 200, status());
    }
    if (request.method === 'GET') return reply(response, 200, status());
    if (request.method !== 'POST') return reply(response, 405, { error: 'Действие не поддерживается.' });
    const body = await readJson(request);
    const provider = body?.provider ?? 'openai';
    if (![...keyProviders, 'chatgpt'].includes(provider)) return reply(response, 400, { error: 'Неизвестный поставщик.' });
    const input = conversationInput(body);
    if (!input) return reply(response, 400, { error: 'Вопрос или контекст не удалось прочитать. Попробуйте сократить текст.' });
    let key = entry?.keys[provider] ?? configured[provider];
    if (provider === 'chatgpt' ? !entry?.chatgpt.credentials : !key) {
      return reply(response, 503, { error: 'Сначала подключите выбранный сервис.' });
    }
    if (response.destroyed) return;
    if (activeRequests >= 2) return reply(response, 429, { error: 'Помощник ещё отвечает на другой вопрос. Попробуйте чуть позже.' });

    const controller = new AbortController();
    const stop = () => controller.abort();
    response.once?.('close', stop);
    const timer = setTimeout(stop, provider === 'chatgpt' ? 65_000 : provider === 'gemini' ? 45_000 : 35_000);
    activeRequests += 1;
    try {
      const plan = provider === 'chatgpt';
      let selectedModel = model;
      if (plan) {
        const credentials = await chatgpt.access(entry.chatgpt);
        if (!credentials) return providerError(response, 401, undefined, provider);
        key = credentials.accessToken;
        const choice = await getChatGptModel(credentials, fetchImpl, controller.signal);
        if (!choice.slug) return providerError(response, choice.status, choice.code, provider);
        if (entry.chatgpt.credentials !== credentials) return providerError(response, 401, undefined, provider);
        selectedModel = choice.slug;
      }
      const models = activeModels();
      const customGeminiModel = Boolean(
        entry?.config.geminiModel
        || (typeof rawGeminiModel === 'string' && rawGeminiModel.trim() && rawGeminiModel.trim() !== defaultGeminiModel),
      );
      const result = await invokeProvider({
        provider,
        key,
        input,
        model: selectedModel,
        geminiModel: models.gemini,
        customGeminiModel,
        openRouterModel: models.openrouter,
        syntxModel: models.syntx,
        syntxBaseUrl: activeSyntxBaseUrl(),
        referer: request.headers.origin,
        plan,
        fetchImpl,
        signal: controller.signal,
      });
      if (provider === 'gemini' && !customGeminiModel && result.status === 200 && result.resolvedModel && entry) {
        entry.resolvedGeminiModel = result.resolvedModel;
      }
      return reply(response, result.status, result.payload);
    } catch {
      return reply(response, controller.signal.aborted ? 504 : 502, {
        error: controller.signal.aborted
          ? 'Помощник не успел ответить. Попробуйте снова.'
          : 'Не удалось связаться с сервисом. Проверьте подключение и попробуйте снова.',
      });
    } finally {
      clearTimeout(timer);
      response.off?.('close', stop);
      activeRequests -= 1;
    }
  }

  return (request, response, next) => {
    const path = request.url?.split('?')[0];
    if (path !== endpoint && path !== `${endpoint}/key` && path !== `${endpoint}/chatgpt`) return next();
    void handle(request, response, path).catch(() => reply(response, 500, { error: 'Не удалось обработать запрос к помощнику.' }));
  };
}
