import { createHash } from 'node:crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';
import {
  conversationInput,
  defaultCustomBaseUrl,
  defaultCustomModel,
  defaultGeminiModel,
  defaultModel,
  defaultNvidiaBaseUrl,
  defaultNvidiaModel,
  defaultOpenRouterModel,
  defaultSyntxBaseUrl,
  defaultSyntxModel,
  invokeProvider,
  keyProviders,
  keyValidationError,
  normalizeBaseUrl,
  normalizeFreeModel,
  normalizeModel,
  readJson,
  reply,
  validKey,
} from './assistant-core.mjs';

const endpoint = '/api/assistant';
const byokCookieName = 'crown_byok';
const byokHeaderName = 'X-Crown-Byok';
const sessionSeconds = 8 * 60 * 60;
const defaultDailyLimit = 40;
const NATIVE_CAPACITOR_ORIGINS = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
]);
const gatewayConfigKeys = {
  openrouter: { modelKey: 'openRouterModel' },
  nvidia: { modelKey: 'nvidiaModel', urlKey: 'nvidiaBaseUrl', exampleUrl: defaultNvidiaBaseUrl },
  syntx: { modelKey: 'syntxModel', urlKey: 'syntxBaseUrl', exampleUrl: defaultSyntxBaseUrl },
  custom: { modelKey: 'customModel', urlKey: 'customBaseUrl', exampleUrl: defaultCustomBaseUrl },
};

function headerValue(headers, name) {
  const value = headers?.[name] ?? headers?.[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

function parseList(raw, lowercase = false) {
  if (typeof raw !== 'string') return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => (lowercase ? item.trim().toLowerCase() : item.trim()))
      .filter(Boolean),
  );
}

function parseDailyLimit(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultDailyLimit;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return defaultDailyLimit;
  if (parsed === 0) return 0;
  return Math.min(1000, Math.max(1, Math.floor(parsed)));
}

function parseOriginContext(request) {
  const headers = request.headers ?? {};
  const forwardedProto = headerValue(headers, 'x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const proto = forwardedProto === 'http' || forwardedProto === 'https'
    ? forwardedProto
    : (request.socket?.encrypted ? 'https' : 'http');
  const forwardedHost = headerValue(headers, 'x-forwarded-host')?.split(',')[0]?.trim();
  const rawHost = forwardedHost || headerValue(headers, 'host')?.trim() || '';
  if (!rawHost || /[\s/\\]/.test(rawHost)) {
    return { allowed: false, secure: proto === 'https', expectedOrigin: '', nativeOrigin: null };
  }
  let expectedOrigin = '';
  try {
    expectedOrigin = new URL(`${proto}://${rawHost}`).origin;
  } catch {
    return { allowed: false, secure: proto === 'https', expectedOrigin: '', nativeOrigin: null };
  }
  const origin = headerValue(headers, 'origin')?.trim() || '';
  if (NATIVE_CAPACITOR_ORIGINS.has(origin)) {
    return { allowed: true, secure: proto === 'https', expectedOrigin, nativeOrigin: origin };
  }
  const secFetchSite = headerValue(headers, 'sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return { allowed: false, secure: proto === 'https', expectedOrigin: '', nativeOrigin: null };
  }
  if (request.method === 'POST' || request.method === 'DELETE') {
    return { allowed: origin === expectedOrigin, secure: proto === 'https', expectedOrigin, nativeOrigin: null };
  }
  if (origin && origin !== expectedOrigin) {
    return { allowed: false, secure: proto === 'https', expectedOrigin, nativeOrigin: null };
  }
  return { allowed: true, secure: proto === 'https', expectedOrigin, nativeOrigin: null };
}

function applyNativeCorsHeaders(response, nativeOrigin) {
  if (!nativeOrigin) return;
  response.setHeader('Access-Control-Allow-Origin', nativeOrigin);
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', `Authorization, Content-Type, ${byokHeaderName}`);
  response.setHeader('Access-Control-Expose-Headers', byokHeaderName);
  response.setHeader('Access-Control-Max-Age', '600');
  response.setHeader('Vary', 'Origin');
}

function getBearerToken(request) {
  const auth = headerValue(request.headers, 'authorization');
  const match = auth?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

async function readByokSession(request, cookieKey, userId, isNativeOrigin) {
  const empty = { keys: {}, config: {} };
  if (!cookieKey) return empty;
  const rawCookie = headerValue(request.headers, 'cookie') ?? '';
  const cookieToken = rawCookie.match(/(?:^|;\s*)crown_byok=([^;]+)/)?.[1];
  const headerToken = isNativeOrigin ? headerValue(request.headers, 'x-crown-byok')?.trim() : undefined;
  const token = cookieToken || headerToken;
  if (!token) return empty;
  try {
    const { payload } = await jwtDecrypt(token, cookieKey);
    if (payload.sub !== userId || !payload.keys || typeof payload.keys !== 'object') return empty;
    const rawKeys = payload.keys;
    const keys = {};
    for (const provider of keyProviders) {
      const checked = validKey(rawKeys[provider], provider);
      if (checked) keys[provider] = checked;
    }
    const config = {};
    if (payload.config && typeof payload.config === 'object') {
      const geminiModel = normalizeModel(payload.config.geminiModel, 'gemini', '');
      if (geminiModel) config.geminiModel = geminiModel;
      for (const { modelKey, urlKey } of Object.values(gatewayConfigKeys)) {
        const gatewayModel = normalizeFreeModel(payload.config[modelKey], '');
        if (gatewayModel) config[modelKey] = gatewayModel;
        if (urlKey) {
          const gatewayUrl = normalizeBaseUrl(payload.config[urlKey]);
          if (gatewayUrl) config[urlKey] = gatewayUrl;
        }
      }
    }
    return { keys, config };
  } catch {
    return empty;
  }
}

async function writeByokCookie(response, cookieKey, userId, sessionData, secure, isNativeOrigin) {
  const cleanKeys = {};
  for (const provider of keyProviders) {
    if (sessionData.keys[provider]) cleanKeys[provider] = sessionData.keys[provider];
  }
  const attrs = `Path=${endpoint}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
  if (!Object.keys(cleanKeys).length) {
    if (isNativeOrigin) response.setHeader(byokHeaderName, '');
    else response.setHeader('Set-Cookie', `${byokCookieName}=; ${attrs}; Max-Age=0`);
    return;
  }
  const cleanConfig = {};
  if (cleanKeys.gemini && sessionData.config.geminiModel) cleanConfig.geminiModel = sessionData.config.geminiModel;
  for (const [provider, { modelKey, urlKey }] of Object.entries(gatewayConfigKeys)) {
    if (!cleanKeys[provider]) continue;
    if (sessionData.config[modelKey]) cleanConfig[modelKey] = sessionData.config[modelKey];
    if (urlKey && sessionData.config[urlKey]) cleanConfig[urlKey] = sessionData.config[urlKey];
  }

  const payload = Object.keys(cleanConfig).length ? { keys: cleanKeys, config: cleanConfig } : { keys: cleanKeys };
  const token = await new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${sessionSeconds}s`)
    .encrypt(cookieKey);
  if (isNativeOrigin) response.setHeader(byokHeaderName, token);
  else response.setHeader('Set-Cookie', `${byokCookieName}=${token}; ${attrs}; Max-Age=${sessionSeconds}`);
}

export function createVercelAssistantHandler(options = {}) {
  const env = options.env ?? process.env;
  const supabaseUrl = (options.supabaseUrl ?? env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const supabasePublishableKey = (options.supabasePublishableKey ?? env.SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  const configured = {
    openai: validKey(options.apiKey ?? env.CROWN_OPENAI_API_KEY, 'openai'),
    gemini: validKey(options.geminiApiKey ?? env.CROWN_GEMINI_API_KEY, 'gemini'),
    openrouter: validKey(options.openRouterApiKey ?? env.CROWN_OPENROUTER_API_KEY, 'openrouter'),
    nvidia: validKey(options.nvidiaApiKey ?? env.CROWN_NVIDIA_API_KEY, 'nvidia'),
    syntx: validKey(options.syntxApiKey ?? env.CROWN_SYNTX_API_KEY, 'syntx'),
    custom: validKey(options.customApiKey ?? env.CROWN_CUSTOM_API_KEY, 'custom'),
  };
  const rawGeminiModel = options.geminiModel ?? env.CROWN_GEMINI_MODEL;
  const model = normalizeModel(options.model ?? env.CROWN_OPENAI_MODEL, 'gpt', defaultModel);
  const geminiModel = normalizeModel(rawGeminiModel, 'gemini', defaultGeminiModel);
  const openRouterModel = normalizeFreeModel(options.openRouterModel ?? env.CROWN_OPENROUTER_MODEL, defaultOpenRouterModel);
  const nvidiaModel = normalizeFreeModel(options.nvidiaModel ?? env.CROWN_NVIDIA_MODEL, defaultNvidiaModel);
  const nvidiaBaseUrl = normalizeBaseUrl(options.nvidiaBaseUrl ?? env.CROWN_NVIDIA_BASE_URL, defaultNvidiaBaseUrl) ?? defaultNvidiaBaseUrl;
  const syntxModel = normalizeFreeModel(options.syntxModel ?? env.CROWN_SYNTX_MODEL, defaultSyntxModel);
  const syntxBaseUrl = normalizeBaseUrl(options.syntxBaseUrl ?? env.CROWN_SYNTX_BASE_URL, defaultSyntxBaseUrl) ?? defaultSyntxBaseUrl;
  const customModel = normalizeFreeModel(options.customModel ?? env.CROWN_CUSTOM_MODEL, defaultCustomModel);
  const customBaseUrl = normalizeBaseUrl(options.customBaseUrl ?? env.CROWN_CUSTOM_BASE_URL, defaultCustomBaseUrl) ?? defaultCustomBaseUrl;
  const allowedEmails = parseList(options.allowedEmails ?? env.CROWN_AI_ALLOWED_EMAILS, true);
  const allowedUsers = parseList(options.allowedUsers ?? env.CROWN_AI_ALLOWED_USERS, false);
  const dailyLimit = parseDailyLimit(options.dailyLimit ?? env.CROWN_AI_DAILY_LIMIT);
  const sessionSecret = (options.sessionSecret ?? env.CROWN_SESSION_SECRET ?? '').trim();
  const cookieKey = sessionSecret ? createHash('sha256').update(sessionSecret).digest() : null;
  const fetchImpl = options.fetchImpl ?? fetch;

  async function verifySupabaseUser(token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetchImpl(`${supabaseUrl}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: supabasePublishableKey,
          Authorization: `Bearer ${token}`,
        },
        redirect: 'error',
        signal: controller.signal,
      });
      if (response.status === 401 || response.status === 403) {
        return { ok: false, status: 401, code: 'auth_required', error: 'Сессия истекла. Войдите в аккаунт в настройках синхронизации.' };
      }
      if (!response.ok) {
        return { ok: false, status: 503, error: 'Не удалось проверить вход через Supabase. Попробуйте ещё раз.' };
      }
      const user = await response.json().catch(() => null);
      if (!user || typeof user.id !== 'string' || !user.id) {
        return { ok: false, status: 401, code: 'auth_required', error: 'Войдите в аккаунт в настройках синхронизации, чтобы пользоваться ИИ-помощником.' };
      }
      return {
        ok: true,
        user: {
          id: user.id,
          email: typeof user.email === 'string' ? user.email.trim().toLowerCase() : '',
        },
      };
    } catch {
      return { ok: false, status: 503, error: 'Не удалось связаться с Supabase для проверки входа.' };
    } finally {
      clearTimeout(timer);
    }
  }

  async function callQuotaRpc(rpcName, token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetchImpl(`${supabaseUrl}/rest/v1/rpc/${rpcName}`, {
        method: 'POST',
        headers: {
          apikey: supabasePublishableKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_limit: dailyLimit }),
        redirect: 'error',
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data !== 'object') return null;
      if (typeof data.used !== 'number' || typeof data.limit !== 'number' || typeof data.remaining !== 'number') return null;
      return data;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function normalizeQuota(data) {
    if (!data) return undefined;
    return { limit: data.limit, used: data.used, remaining: data.remaining };
  }

  async function handle(request, response, explicitPath) {
    const path = explicitPath ?? (request.url?.split('?')[0] || endpoint);
    const { allowed: originAllowed, secure, expectedOrigin, nativeOrigin } = parseOriginContext(request);
    const isNativeOrigin = Boolean(nativeOrigin);
    applyNativeCorsHeaders(response, nativeOrigin);
    if (request.method === 'OPTIONS') {
      if (!originAllowed) {
        return reply(response, 403, { error: 'Помощник доступен только из этого приложения.' });
      }
      response.writeHead(204);
      response.end();
      return;
    }
    if (!originAllowed) {
      return reply(response, 403, { error: 'Помощник доступен только из этого приложения.' });
    }
    if (request.method === 'POST') {
      const contentType = headerValue(request.headers, 'content-type')?.split(';')[0]?.trim().toLowerCase();
      if (contentType !== 'application/json') {
        return reply(response, 415, { error: 'Нужен запрос в формате JSON.' });
      }
    }

    const token = getBearerToken(request);
    if (!token) {
      return reply(response, 401, {
        error: 'Войдите в аккаунт в настройках синхронизации, чтобы пользоваться ИИ-помощником.',
        code: 'auth_required',
      });
    }
    if (!supabaseUrl || !supabasePublishableKey) {
      return reply(response, 503, { error: 'На сервере не настроена проверка входа Supabase.' });
    }

    const auth = await verifySupabaseUser(token);
    if (!auth.ok) {
      return reply(response, auth.status, auth.code ? { error: auth.error, code: auth.code } : { error: auth.error });
    }

    const { user } = auth;
    const allowlisted = allowedUsers.has(user.id) || (Boolean(user.email) && allowedEmails.has(user.email));
    const hasServerKeys = allowlisted && keyProviders.some((provider) => Boolean(configured[provider]));
    const byokSession = await readByokSession(request, cookieKey, user.id, isNativeOrigin);

    const activeModels = () => ({
      gemini: byokSession.config.geminiModel ?? geminiModel,
      openrouter: byokSession.config.openRouterModel ?? openRouterModel,
      nvidia: byokSession.config.nvidiaModel ?? nvidiaModel,
      syntx: byokSession.config.syntxModel ?? syntxModel,
      custom: byokSession.config.customModel ?? customModel,
    });
    const activeNvidiaBaseUrl = () => byokSession.config.nvidiaBaseUrl ?? nvidiaBaseUrl;
    const activeSyntxBaseUrl = () => byokSession.config.syntxBaseUrl ?? syntxBaseUrl;
    const activeCustomBaseUrl = () => byokSession.config.customBaseUrl ?? customBaseUrl;

    const buildStatus = (quota) => {
      const keyMode = (provider) => (byokSession.keys[provider] ? 'session' : allowlisted && configured[provider] ? 'environment' : 'none');
      return {
        mode: keyMode('openai'),
        openai: keyMode('openai'),
        gemini: keyMode('gemini'),
        openrouter: keyMode('openrouter'),
        nvidia: keyMode('nvidia'),
        syntx: keyMode('syntx'),
        custom: keyMode('custom'),
        chatgpt: 'unsupported',
        byokEnabled: Boolean(cookieKey),
        models: activeModels(),
        nvidiaBaseUrl: activeNvidiaBaseUrl(),
        syntxBaseUrl: activeSyntxBaseUrl(),
        customBaseUrl: activeCustomBaseUrl(),
        ...(quota ? { quota } : {}),
      };
    };

    if (path === `${endpoint}/key`) {
      const body = request.method === 'POST' ? await readJson(request) : null;
      const urlObj = new URL(request.url ?? path, 'http://localhost');
      const provider = urlObj.searchParams.get('provider') ?? body?.provider ?? 'openai';
      if (!keyProviders.includes(provider)) {
        return reply(response, 400, { error: 'Неизвестный поставщик.' });
      }
      const gatewayMeta = gatewayConfigKeys[provider];
      if (request.method === 'DELETE') {
        if (cookieKey) {
          delete byokSession.keys[provider];
          if (provider === 'gemini') delete byokSession.config.geminiModel;
          else if (gatewayMeta) {
            delete byokSession.config[gatewayMeta.modelKey];
            if (gatewayMeta.urlKey) delete byokSession.config[gatewayMeta.urlKey];
          }
          await writeByokCookie(response, cookieKey, user.id, byokSession, secure, isNativeOrigin);
        }
        const quota = hasServerKeys && dailyLimit > 0 ? normalizeQuota(await callQuotaRpc('get_crown_ai_quota', token)) : undefined;
        return reply(response, 200, buildStatus(quota));
      }
      if (request.method !== 'POST') {
        return reply(response, 405, { error: 'Действие не поддерживается.' });
      }
      if (!cookieKey) {
        return reply(response, 503, { error: 'Личные API-ключи отключены на сервере. Добавьте переменную CROWN_SESSION_SECRET.' });
      }
      const key = validKey(body?.key, provider);
      if (!key) {
        return reply(response, 400, { error: keyValidationError(body?.key, provider) });
      }

      let parsedBaseUrl;
      if (gatewayMeta?.urlKey && typeof body?.baseUrl === 'string' && body.baseUrl.trim()) {
        parsedBaseUrl = normalizeBaseUrl(body.baseUrl);
        if (!parsedBaseUrl) {
          return reply(response, 400, { error: `Укажите корректный HTTPS-адрес Base URL (например, ${gatewayMeta.exampleUrl}). Локальные и IP-адреса не поддерживаются.` });
        }
      }

      let chosenModel;
      if (typeof body?.model === 'string' && body.model.trim()) {
        if (provider === 'gemini') {
          chosenModel = normalizeModel(body.model, 'gemini', '');
          if (!chosenModel) return reply(response, 400, { error: 'Укажите корректное имя модели Gemini (например, gemini-2.5-flash или gemini-2.5-flash-lite).' });
        } else if (gatewayMeta) {
          chosenModel = normalizeFreeModel(body.model, '');
          if (!chosenModel) return reply(response, 400, { error: 'Укажите корректный идентификатор модели без пробелов.' });
        }
      }

      byokSession.keys[provider] = key;
      if (provider === 'gemini') {
        if (chosenModel) byokSession.config.geminiModel = chosenModel;
        else delete byokSession.config.geminiModel;
      } else if (gatewayMeta) {
        if (chosenModel) byokSession.config[gatewayMeta.modelKey] = chosenModel;
        else delete byokSession.config[gatewayMeta.modelKey];
        if (gatewayMeta.urlKey) {
          if (parsedBaseUrl) byokSession.config[gatewayMeta.urlKey] = parsedBaseUrl;
          else delete byokSession.config[gatewayMeta.urlKey];
        }
      }

      await writeByokCookie(response, cookieKey, user.id, byokSession, secure, isNativeOrigin);
      const quota = hasServerKeys && dailyLimit > 0 ? normalizeQuota(await callQuotaRpc('get_crown_ai_quota', token)) : undefined;
      return reply(response, 200, buildStatus(quota));
    }

    if (path !== endpoint) {
      return reply(response, 404, { error: 'Маршрут помощника не найден.' });
    }

    if (request.method === 'GET') {
      const quota = hasServerKeys && dailyLimit > 0 ? normalizeQuota(await callQuotaRpc('get_crown_ai_quota', token)) : undefined;
      return reply(response, 200, buildStatus(quota));
    }

    if (request.method !== 'POST') {
      return reply(response, 405, { error: 'Действие не поддерживается.' });
    }

    const body = await readJson(request);
    const provider = body?.provider ?? 'openai';
    if (provider === 'chatgpt') {
      return reply(response, 400, { error: 'Вход через план ChatGPT доступен только в локальной версии «Кроны». Выберите другой сервис.' });
    }
    if (!keyProviders.includes(provider)) {
      return reply(response, 400, { error: 'Неизвестный поставщик.' });
    }

    const input = conversationInput(body);
    if (!input) {
      return reply(response, 400, { error: 'Вопрос или контекст не удалось прочитать. Попробуйте сократить текст.' });
    }

    const byokKey = byokSession.keys[provider];
    const serverKey = allowlisted ? configured[provider] : undefined;
    const usingServerKey = !byokKey && Boolean(serverKey);
    const key = byokKey ?? serverKey;
    if (!key) {
      return reply(response, 503, { error: 'Сначала подключите выбранный сервис.' });
    }

    let quota;
    if (usingServerKey && dailyLimit > 0) {
      const quotaData = await callQuotaRpc('consume_crown_ai_quota', token);
      if (!quotaData || typeof quotaData.allowed !== 'boolean') {
        return reply(response, 503, { error: 'Не удалось проверить дневной лимит ИИ. Примените миграцию базы данных в Supabase.' });
      }
      quota = normalizeQuota(quotaData);
      if (!quotaData.allowed) {
        return reply(response, 429, {
          error: 'Достигнут дневной лимит запросов к серверному ИИ. Вы можете подключить свой API-ключ или вернуться завтра.',
          quota,
        });
      }
    }

    if (response.destroyed) return;
    const controller = new AbortController();
    const stop = () => controller.abort();
    response.once?.('close', stop);
    const timer = setTimeout(stop, 60_000);
    try {
      const models = activeModels();
      const customGeminiModel = Boolean(
        byokSession.config.geminiModel
        || (typeof rawGeminiModel === 'string' && rawGeminiModel.trim() && rawGeminiModel.trim() !== defaultGeminiModel),
      );
      const result = await invokeProvider({
        provider,
        key,
        input,
        model,
        geminiModel: models.gemini,
        customGeminiModel,
        openRouterModel: models.openrouter,
        nvidiaModel: models.nvidia,
        nvidiaBaseUrl: activeNvidiaBaseUrl(),
        syntxModel: models.syntx,
        syntxBaseUrl: activeSyntxBaseUrl(),
        customModel: models.custom,
        customBaseUrl: activeCustomBaseUrl(),
        referer: expectedOrigin,
        plan: false,
        fetchImpl,
        signal: controller.signal,
      });
      if (result.status === 200 && quota) {
        return reply(response, 200, { ...result.payload, quota });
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
    }
  }

  return (request, response, explicitPath) => (
    handle(request, response, explicitPath).catch(() => reply(response, 500, { error: 'Не удалось обработать запрос к помощнику.' }))
  );
}

export function handleVercelAssistant(request, response, path) {
  return createVercelAssistantHandler()(request, response, path);
}
