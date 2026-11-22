import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarPlus, ChevronDown, GitBranch, KeyRound, Play, Send, Sparkles, Square } from 'lucide-react';
import { countAtlasStats, summarizeAtlas, type AssistantMessage, type AssistantSkillContext } from '../../data/assistant';
import { buildCrownWorlds, findCrownSkill, getCrownSkillSphere } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import { getCloudAccessToken, useCloudStatus } from '../../sync/cloud';
import { findOpenSlot } from '../../utils/behavior';
import { addDaysISO } from '../../utils/date';
import { numberRu } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { Dialog } from '../ui/Dialog';

type Mode = 'none' | 'session' | 'environment';
type Provider = 'chatgpt' | 'gemini' | 'openrouter' | 'syntx' | 'openai';
type Quota = { limit: number; used: number; remaining: number };
type Connections = {
  openai: Mode;
  gemini: Mode;
  openrouter: Mode;
  syntx: Mode;
  chatgpt: 'none' | 'pending' | 'session' | 'unsupported';
  email?: string;
  chatgptIssue?: string;
  authUrl?: string;
  notice?: string;
  byokEnabled?: boolean;
  quota?: Quota;
  models?: { gemini?: string; openrouter?: string; syntx?: string };
  syntxBaseUrl?: string;
};
const assistantPath = '/api/assistant';
const usageUrl = 'https://chatgpt.com/settings/usage';
const preferenceKey = 'crown-assistant-provider';
const maxQuestion = 1800;
const providers: Record<Provider, string> = {
  chatgpt: 'План ChatGPT',
  gemini: 'Gemini API',
  openrouter: 'OpenRouter',
  syntx: 'SYNTX.AI',
  openai: 'OpenAI API',
};
const keyProviderOrder = ['gemini', 'openrouter', 'syntx', 'openai'] as const;

class AssistantRequestError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isAuthError(failure: unknown): boolean {
  return failure instanceof AssistantRequestError && (failure.status === 401 || failure.code === 'auth_required');
}

function isSavedProvider(value: string | null): value is Provider {
  return value === 'chatgpt' || value === 'openai' || value === 'gemini' || value === 'openrouter' || value === 'syntx';
}

async function requestAssistant<T>(options?: RequestInit, path = assistantPath): Promise<T> {
  const token = await getCloudAccessToken();
  const headers = new Headers(options?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers }).catch(() => {
    throw new AssistantRequestError('Не удалось связаться с сервером «Кроны».');
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new AssistantRequestError(
      result?.error || 'Помощник недоступен. Откройте «Крону» через локальный сервер.',
      response.status,
      typeof result?.code === 'string' ? result.code : undefined,
    );
  }
  return result as T;
}

function post(payload: object): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
}

export function AssistantDialog() {
  const selection = useApexStore((state) => state.assistant);
  const close = useApexStore((state) => state.closeAssistant);
  return selection && <AssistantChat skill={selection.skill} onClose={close} />;
}

function AssistantChat({ skill, onClose }: { skill?: AssistantSkillContext; onClose: () => void }) {
  const cloudScope = useCloudStatus((state) => state.scope);
  const cloudPhase = useCloudStatus((state) => state.phase);
  const authReady = cloudPhase !== 'checking';
  const skills = useApexStore((state) => state.skills);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const spheres = useApexStore((state) => state.spheres);
  const today = useToday();
  const atlas = useMemo(() => summarizeAtlas(skills, crownLayout, spheres, today), [skills, crownLayout, spheres, today]);
  const atlasStats = useMemo(() => countAtlasStats(atlas), [atlas]);

  const [connections, setConnections] = useState<Connections>();
  const [offline, setOffline] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [preference, setPreference] = useState<Provider | null>(() => {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return isSavedProvider(saved) ? saved : null;
    } catch { return null; }
  });
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [authUrl, setAuthUrl] = useState('');
  const [welcome, setWelcome] = useState(false);
  const [question, setQuestion] = useState('');
  const [shareAtlas, setShareAtlas] = useState(true);
  const [shareSkill, setShareSkill] = useState(Boolean(skill));
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [actionStatus, setActionStatus] = useState('');
  const activeRequest = useRef<AbortController>();
  const crownMatch = useMemo(() => {
    const worlds = buildCrownWorlds(skills, crownLayout);
    const titleQuery = skill?.title.trim().toLowerCase();
    for (const world of worlds) {
      for (const branch of world.branches) {
        for (const leaf of branch.leaves) {
          if (titleQuery && leaf.title.toLowerCase() === titleQuery) {
            const matchedSkill = findCrownSkill(leaf, skills);
            return {
              title: leaf.title,
              minutes: matchedSkill?.practiceMinutes ?? leaf.minutes,
              sphereId: matchedSkill?.sphereId ?? getCrownSkillSphere(world, leaf, spheres) ?? spheres[0]?.id ?? 'personal',
              skillId: matchedSkill?.id ?? leaf.existingId ?? leaf.id,
              description: matchedSkill?.description ?? leaf.description,
              location: { worldId: world.id, branchId: branch.id, leafId: leaf.id },
            };
          }
        }
      }
    }
    const existingSkill = (titleQuery ? skills.find((item) => item.name.toLowerCase() === titleQuery) : undefined)
      ?? skills.find((item) => !item.archived);
    if (existingSkill) {
      return {
        title: skill?.title ?? existingSkill.name,
        minutes: skill?.minutes ?? existingSkill.practiceMinutes ?? 25,
        sphereId: existingSkill.sphereId,
        skillId: existingSkill.id,
        description: skill?.description ?? existingSkill.description,
        location: undefined,
      };
    }
    return {
      title: skill?.title ?? 'Фокус-сессия',
      minutes: skill?.minutes ?? 25,
      sphereId: spheres[0]?.id ?? 'personal',
      skillId: undefined,
      description: skill?.description ?? '',
      location: undefined,
    };
  }, [crownLayout, skill, skills, spheres]);

  function runQuickSession(startFocus: boolean) {
    const current = useApexStore.getState();
    const targetDay = current.reflections[today] ? addDaysISO(today, 1) : today;
    const duration = Math.min(480, Math.max(5, Math.round(crownMatch.minutes || 25)));
    const now = new Date();
    const earliest = targetDay === today ? Math.max(9 * 60, now.getHours() * 60 + now.getMinutes()) : 9 * 60;
    const slot = findOpenSlot(current.tasks, targetDay, duration, earliest) ?? undefined;

    if (startFocus) {
      const existing = current.tasks.find((item) => !item.isCompleted && item.title.toLowerCase() === crownMatch.title.toLowerCase());
      if (existing) {
        current.setActiveFocusTask(existing.id);
        onClose();
        return;
      }
    }

    const validSphere = spheres.find((item) => item.id === crownMatch.sphereId)?.id ?? spheres[0]?.id;
    if (!validSphere) return;
    const linked = crownMatch.skillId
      ? { id: crownMatch.skillId, name: crownMatch.title, sphereId: validSphere, description: crownMatch.description }
      : undefined;
    const result = current.addTask(
      {
        title: crownMatch.title,
        sphereId: validSphere,
        skillId: crownMatch.skillId,
        date: targetDay,
        startTime: slot,
        durationMinutes: duration,
        isBigThree: false,
        energy: 'medium',
        placement: 'day',
      },
      true,
      linked,
    );
    if (!result.ok) {
      setActionStatus(result.error);
      return;
    }
    if (startFocus) {
      current.setActiveFocusTask(result.task.id);
      onClose();
      return;
    }
    setActionStatus(`Запланировано: ${crownMatch.title} (${slot ?? (targetDay === today ? 'сегодня' : 'завтра')})`);
  }

  function openSkillInCrown() {
    if (!crownMatch.location) return;
    useApexStore.getState().focusCrownNode(crownMatch.location);
    onClose();
  }

  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const supportsChatGpt = connections?.chatgpt !== 'unsupported';
  const availableProviders: Provider[] = supportsChatGpt
    ? ['chatgpt', 'gemini', 'openrouter', 'syntx', 'openai']
    : ['gemini', 'openrouter', 'syntx', 'openai'];
  const validPreference = preference && (supportsChatGpt || preference !== 'chatgpt') ? preference : null;
  const provider: Provider = validPreference ?? (
    supportsChatGpt && (connections?.chatgpt === 'session' || connections?.chatgpt === 'pending')
      ? 'chatgpt'
      : keyProviderOrder.find((option) => connections?.[option] !== undefined && connections[option] !== 'none')
        ?? (supportsChatGpt ? 'chatgpt' : 'gemini')
  );
  const connection = connections?.[provider];
  const connected = connection === 'session' || connection === 'environment';
  const providerName = provider === 'gemini'
    ? 'Gemini'
    : provider === 'chatgpt'
      ? 'ChatGPT'
      : provider === 'openrouter'
        ? 'OpenRouter'
        : provider === 'syntx'
          ? 'SYNTX.AI'
          : 'GPT';
  const providerVendor = provider === 'gemini'
    ? 'Google'
    : provider === 'openrouter'
      ? 'OpenRouter'
      : provider === 'syntx'
        ? 'SYNTX.AI'
        : 'OpenAI';
  const activeModel = provider === 'gemini'
    ? connections?.models?.gemini
    : provider === 'openrouter'
      ? connections?.models?.openrouter
      : provider === 'syntx'
        ? connections?.models?.syntx
        : undefined;

  useEffect(() => {
    if (!authReady) return;
    const check = new AbortController();
    setConnections(undefined);
    setOffline(false);
    setAuthRequired(false);
    void requestAssistant<Connections>({ signal: check.signal }).then((status) => {
      if (check.signal.aborted) return;
      setConnections(status);
      setAuthRequired(false);
      setOffline(false);
    }).catch((failure) => {
      if (check.signal.aborted) return;
      if (isAuthError(failure)) setAuthRequired(true);
      else setOffline(true);
    });
    return () => { check.abort(); activeRequest.current?.abort(); };
  }, [authReady, cloudScope]);

  const waitingForSignIn = connections?.chatgpt === 'pending';
  useEffect(() => {
    if (!waitingForSignIn || setupBusy) return;
    const check = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const status = await requestAssistant<Connections>({ signal: check.signal });
        if (check.signal.aborted) return;
        if (status.chatgpt !== 'pending') {
          setConnections(status);
          setAuthUrl('');
          if (status.chatgpt === 'session') requestAnimationFrame(() => input.current?.focus());
          return;
        }
      } catch { /* Retry while the sign-in tab is open. */ }
      if (!check.signal.aborted) timer = setTimeout(() => { void poll(); }, 1500);
    }
    timer = setTimeout(() => { void poll(); }, 1500);
    return () => { check.abort(); clearTimeout(timer); };
  }, [waitingForSignIn, setupBusy]);

  const usingPlan = connections?.chatgpt === 'session';
  useEffect(() => {
    if (!usingPlan) return;
    try { setWelcome(!localStorage.getItem('crown-chatgpt-welcomed')); }
    catch { setWelcome(true); }
  }, [usingPlan]);

  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages, pending]);

  function chooseProvider(next: Provider) {
    if (provider === next) return;
    setPreference(next);
    try { localStorage.setItem(preferenceKey, next); } catch { /* The choice remains available in this dialog. */ }
    setMessages([]);
    setShareSkill(Boolean(skill));
    setError('');
    setSetupError('');
  }

  async function signIn() {
    const popup = window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    setSetupBusy(true);
    setSetupError('');
    try {
      const status = await requestAssistant<Connections>(post({}), `${assistantPath}/chatgpt`);
      if (!status.authUrl || new URL(status.authUrl).origin !== 'https://auth.openai.com') throw new Error('Не удалось открыть вход в ChatGPT.');
      setConnections(status);
      setAuthUrl(status.authUrl);
      if (popup && !popup.closed) popup.location.replace(status.authUrl);
    } catch (failure) {
      popup?.close();
      setSetupError(failure instanceof Error ? failure.message : 'Не удалось подготовить вход в ChatGPT.');
    } finally { setSetupBusy(false); }
  }

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const key = String(formData.get('api-key') ?? '').trim();
    const model = String(formData.get('model') ?? '').trim();
    const baseUrl = String(formData.get('base-url') ?? '').trim();
    setSetupBusy(true);
    setSetupError('');
    try {
      const payload = {
        key,
        provider,
        ...(model ? { model } : {}),
        ...(provider === 'syntx' && baseUrl ? { baseUrl } : {}),
      };
      setConnections(await requestAssistant<Connections>(post(payload), `${assistantPath}/key`));
      form.reset();
      requestAnimationFrame(() => input.current?.focus());
    } catch (failure) {
      if (isAuthError(failure)) {
        setConnections(undefined);
        setAuthRequired(true);
      } else {
        setSetupError(failure instanceof Error ? failure.message : 'Не удалось сохранить ключ на сервере.');
      }
    } finally {
      setSetupBusy(false);
    }
  }

  async function disconnect() {
    setSetupBusy(true);
    setSetupError('');
    try {
      const path = provider === 'chatgpt' ? 'chatgpt' : `key?provider=${provider}`;
      const status = await requestAssistant<Connections>({ method: 'DELETE' }, `${assistantPath}/${path}`);
      setConnections(status);
      setSetupError(status.notice ?? '');
      setAuthUrl('');
      setMessages([]);
      setShareSkill(Boolean(skill));
      setError('');
    }
    catch (failure) {
      if (isAuthError(failure)) {
        setConnections(undefined);
        setAuthRequired(true);
      } else {
        setSetupError(failure instanceof Error ? failure.message : 'Не удалось отключить сервис.');
      }
    }
    finally { setSetupBusy(false); }
  }

  function stop() {
    const controller = activeRequest.current;
    activeRequest.current = undefined;
    controller?.abort();
    setPending('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!connected || !text || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const next: AssistantMessage = { role: 'user', text };
    setPending(text);
    setError('');
    try {
      const reply = await requestAssistant<{ text: string; quota?: Quota; model?: string }>({
        ...post({
          provider,
          messages: [...messages.slice(-8), next],
          atlas: shareAtlas ? atlas : undefined,
          skill: shareSkill ? skill : undefined,
        }),
        signal: controller.signal,
      });
      if (activeRequest.current !== controller) return;
      if (reply.quota || (provider === 'gemini' && reply.model)) {
        setConnections((previous) => (previous ? {
          ...previous,
          ...(reply.quota ? { quota: reply.quota } : {}),
          ...(provider === 'gemini' && reply.model ? { models: { ...previous.models, gemini: reply.model } } : {}),
        } : previous));
      }
      setMessages((previous) => [...previous.slice(-18), next, { role: 'assistant', text: reply.text }]);
      setQuestion('');
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (isAuthError(failure)) {
          setConnections(undefined);
          setAuthRequired(true);
        } else {
          setError(failure instanceof Error ? failure.message : 'Не удалось получить ответ. Вопрос остался в поле.');
          const status = await requestAssistant<Connections>({ signal: controller.signal }).catch(() => null);
          if (status && activeRequest.current === controller) setConnections(status);
        }
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = undefined;
        setPending('');
      }
    }
  }

  const suggestions = skill
    ? ['Предложи первый шаг на две минуты', 'Составь посильный план на неделю', 'По каким признакам заметить прогресс?']
    : ['Какие ветви и навыки у меня сейчас проседают?', 'На что сделать упор на этой неделе по моему атласу?', 'Как вернуться к практике после паузы?'];

  return (
    <Dialog title="ИИ-помощник" eyebrow="Крона · Развитие" description={skill ? `Разбор навыка «${skill.title}»` : 'Задайте вопрос по атласу или попросите помочь с планом развития.'} drawer className="assistant-drawer" onClose={onClose}>
      <div className="assistant-shell">
        <div className="assistant-stream" ref={chat} tabIndex={0} aria-label="Сообщения и подключение">
        {!connections && !offline && !authRequired && <p className="secondary text-sm" role="status">Проверяем подключение…</p>}
        {authRequired && (
          <section className="inset assistant-connection" role="status" aria-labelledby="assistant-auth-heading">
            <h3 className="section-title" id="assistant-auth-heading">Войдите в аккаунт для доступа к ИИ</h3>
            <p className="secondary mt-2 text-sm">Чтобы пользоваться ИИ-помощником в облачной версии «Кроны», войдите в аккаунт в настройках синхронизации.</p>
            <div className="assistant-connection-line mt-3">
              <button
                type="button"
                className="action action-primary"
                onClick={() => {
                  onClose();
                  useApexStore.getState().setSettingsOpen(true);
                }}
              >
                Открыть синхронизацию
              </button>
            </div>
          </section>
        )}
        {offline && <p className="inset secondary p-3 text-sm" role="status">Сервер помощника недоступен. Запустите локальную версию «Кроны» или откройте опубликованную версию на сервере.</p>}
        {connections && !authRequired && <div className="assistant-providers" role="group" aria-label="Способ подключения">
          {availableProviders.map((option) => (
            <button className="action action-small" type="button" key={option} aria-pressed={option === provider}
              disabled={setupBusy || Boolean(pending)} onClick={() => chooseProvider(option)}>{providers[option]}</button>
          ))}
        </div>}
        {connections && !authRequired && !connected && (
          <section className="inset assistant-connection" key={provider} aria-labelledby="assistant-connect-heading">
            {provider === 'chatgpt' ? <>
              <h3 className="section-title" id="assistant-connect-heading">Подключить план ChatGPT</h3>
              <p className="secondary mt-2 text-sm">Подходящие аккаунты ChatGPT Plus и Pro могут использовать лимиты плана и доступные кредиты. Вход и согласие открываются на сайте OpenAI.</p>
              {connection === 'pending' && <p className="mt-2 text-sm" role="status">Завершите вход во вкладке ChatGPT и вернитесь сюда.</p>}
              <div className="assistant-connection-line mt-3">
                {connection === 'pending' && authUrl ? <a href={authUrl} target="_blank" rel="noreferrer" className="action action-primary" data-oai-siwc-button="">Открыть ChatGPT</a>
                  : <button type="button" className="action action-primary" data-oai-siwc-button="" disabled={setupBusy} onClick={() => { void signIn(); }}>{setupBusy ? 'Подготовка входа…' : 'Продолжить с ChatGPT'}</button>}
                {connection === 'pending' && <button type="button" className="action action-small action-quiet" disabled={setupBusy} onClick={() => { void disconnect(); }}>Отменить вход</button>}
              </div>
              {connections.chatgptIssue && <p className="form-error mt-2 text-xs" role="alert">{connections.chatgptIssue}</p>}
            </> : <>
              <h3 className="section-title flex items-center gap-2" id="assistant-connect-heading"><KeyRound size={17} className="brand-text" aria-hidden="true" /> Подключить {providers[provider]}</h3>
              <p className="secondary mt-2 text-sm">{provider === 'gemini'
                ? <>Для Gemini создайте ключ в <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="assistant-link">Google AI Studio</a>. При копировании откройте ключ и нажмите «Copy key», чтобы скопировался весь ключ (<code>AQ.…</code> или <code>AIza…</code>).</>
                : provider === 'openrouter'
                  ? <>Создайте ключ в <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer" className="assistant-link">OpenRouter</a> (начинается с <code>sk-or-</code>). Даёт доступ к десяткам моделей без региональных ограничений.</>
                  : provider === 'syntx'
                    ? <>Укажите API-ключ или токен для <strong>SYNTX.AI</strong> (совместимого с форматом OpenAI <code>/chat/completions</code>), HTTPS-адрес Base URL и нужную модель.</>
                    : <>Создайте ключ на <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="assistant-link">платформе OpenAI</a>. Запросы учитываются по квоте проекта OpenAI API.</>}</p>
              {connections.byokEnabled === false ? (
                <p className="secondary mt-3 text-sm" role="status">
                  Личные API-ключи отключены на сервере (не задана переменная <code>CROWN_SESSION_SECRET</code>).
                </p>
              ) : (
                <form className="mt-3 grid gap-2" onSubmit={(event) => { void connect(event); }}>
                  <label className="field">
                    {provider === 'syntx' ? 'API-ключ / токен' : 'API-ключ'}
                    <input
                      className="control"
                      name="api-key"
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      minLength={provider === 'syntx' ? 10 : provider === 'gemini' ? 20 : 15}
                      maxLength={provider === 'syntx' ? 2048 : 512}
                      placeholder={provider === 'gemini' ? 'AQ.... или AIza...' : provider === 'openrouter' ? 'sk-or-v1-...' : provider === 'openai' ? 'sk-...' : ''}
                    />
                  </label>
                  {provider === 'syntx' && (
                    <label className="field">
                      Base URL (HTTPS)
                      <input
                        className="control"
                        name="base-url"
                        type="url"
                        autoComplete="off"
                        spellCheck={false}
                        defaultValue={connections.syntxBaseUrl || 'https://api.syntx.ai/v1'}
                        placeholder="https://api.syntx.ai/v1"
                        maxLength={256}
                      />
                    </label>
                  )}
                  {(provider === 'gemini' || provider === 'openrouter' || provider === 'syntx') && (
                    <label className="field">
                      {provider === 'syntx' ? 'Модель' : 'Модель (необязательно)'}
                      <input
                        className="control"
                        name="model"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        defaultValue={provider === 'syntx' ? (connections.models?.syntx || 'gpt-4o-mini') : ''}
                        placeholder={
                          provider === 'gemini'
                            ? (connections.models?.gemini || 'gemini-3.8-flash')
                            : provider === 'openrouter'
                              ? (connections.models?.openrouter || 'openrouter/auto')
                              : (connections.models?.syntx || 'gpt-4o-mini')
                        }
                        maxLength={120}
                      />
                    </label>
                  )}
                  <button className="action action-small self-start justify-self-start" type="submit" disabled={setupBusy}><KeyRound size={14} aria-hidden="true" /> {setupBusy ? 'Подключение…' : 'Подключить ключ'}</button>
                </form>
              )}
            </>}
          </section>
        )}
        {connected && !authRequired && <div className="assistant-connection-line">
          <span className="badge badge-done">{provider === 'chatgpt' ? 'План ChatGPT подключён' : connection === 'environment' ? 'Ключ настроен на сервере' : 'Ключ настроен'}</span>
          {activeModel && <span className="secondary text-xs">{activeModel}</span>}
          {connection === 'environment' && connections?.quota && (
            <span className="secondary tabular text-xs">
              Осталось {connections.quota.remaining} из {connections.quota.limit} на сегодня
            </span>
          )}
          {connection === 'session' && <button type="button" className="action action-small action-quiet" disabled={setupBusy || Boolean(pending)} onClick={() => { void disconnect(); }}>{provider === 'chatgpt' ? 'Отключить аккаунт' : 'Убрать ключ'}</button>}
          {messages.length > 0 && <button type="button" className="action action-small action-quiet ml-auto" disabled={Boolean(pending)} onClick={() => { setMessages([]); setError(''); setQuestion(''); }}>Новый диалог</button>}
          {provider === 'chatgpt' && connections?.email && <span className="assistant-account secondary text-xs">{connections.email}</span>}
        </div>}
        {provider === 'chatgpt' && connected && welcome && (
          <div className="inset assistant-connection" role="status">
            <p className="text-sm">Помощник использует доступные лимиты вашего плана ChatGPT.</p>
            <button type="button" className="action action-small action-quiet mt-2" onClick={() => {
              setWelcome(false);
              try { localStorage.setItem('crown-chatgpt-welcomed', 'yes'); } catch { /* Dismissed for this dialog. */ }
            }}>Понятно</button>
          </div>
        )}
        {setupError && <p className="form-error text-xs" role="alert">{setupError}</p>}

        {connected && !authRequired && <div className="inset px-3 py-2">
          <label className="assistant-context">
            <input type="checkbox" checked={shareAtlas} disabled={Boolean(pending)} onChange={(event) => setShareAtlas(event.target.checked)} />
            Учитывать мои миры, ветви и навыки
          </label>
          <details className="disclosure quiet-border border-t">
            <summary className="secondary text-xs">
              <span>{atlasStats.worlds} миров · {atlasStats.branches} ветвей · {atlasStats.treeSkills + atlasStats.librarySkills} навыков</span>
              <ChevronDown size={14} aria-hidden="true" />
            </summary>
            <dl className="assistant-facts text-xs">
              {atlas.worlds.map((world, index) => (
                <div key={`${index}-${world.title}`}>
                  <dt>{world.title}</dt>
                  <dd>{world.branches.length ? world.branches.map((branch) => `${branch.title} (${branch.skills.length})`).join(', ') : 'Без ветвей'}</dd>
                </div>
              ))}
              {atlasStats.librarySkills > 0 && (
                <div><dt>Библиотека</dt><dd>{atlasStats.librarySkills} вне ветвей</dd></div>
              )}
              {atlasStats.archived > 0 && (
                <div><dt>Архив</dt><dd>{atlasStats.archived}</dd></div>
              )}
            </dl>
          </details>
        </div>}

        {connected && !authRequired && skill && <div className="inset px-3 py-2">
          <label className="assistant-context"><input type="checkbox" checked={shareSkill} disabled={Boolean(pending)} onChange={(event) => setShareSkill(event.target.checked)} /> Приложить подробную сводку этого навыка</label>
          <details className="disclosure quiet-border border-t">
            <summary className="secondary text-xs"><span>Что входит в сводку</span><ChevronDown size={14} aria-hidden="true" /></summary>
            <dl className="assistant-facts text-xs">
              <div><dt>Навык</dt><dd>{skill.title}</dd></div><div><dt>Описание</dt><dd>{skill.description || 'Не задано'}</dd></div>
              <div><dt>Уровень и сессия</dt><dd>{skill.level} · {skill.minutes} мин</dd></div>
              <div><dt>Записей за 7 / 30 дней</dt><dd>{skill.entries7} / {skill.entries30}</dd></div>
              <div><dt>XP за 30 дней</dt><dd>{numberRu.format(skill.xp30)}</dd></div>
            </dl>
          </details>
        </div>}

        {connected && !authRequired && messages.length === 0 && !pending && <div className="assistant-suggestions" aria-label="Готовые вопросы">
          <p className="eyebrow">Вопросы для начала</p>
          {suggestions.map((suggestion) => <button className="action action-small" type="button" key={suggestion} onClick={() => { setQuestion(suggestion); input.current?.focus(); }}>{suggestion}</button>)}
        </div>}
        {(messages.length > 0 || pending) && <div className="assistant-log" role="log" aria-label={`Беседа с ${providerName}`} aria-live="polite">
          {messages.map((message, index) => <article className="assistant-message inset" data-role={message.role} key={index}>
            <p className="eyebrow">{message.role === 'user' ? 'Вы' : providerName}</p><p className="assistant-copy">{message.text}</p>
          </article>)}
          {pending && <><article className="assistant-message inset" data-role="user"><p className="eyebrow">Вы</p><p className="assistant-copy">{pending}</p></article><p className="secondary text-sm" role="status">{providerName} готовит ответ…</p></>}
        </div>}
        {(skill || messages.some((message) => message.role === 'assistant')) && !pending && (
          <div className="inset grid gap-2 p-2.5" aria-label="Быстрые действия">
            <p className="eyebrow">Применить к атласу</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="action action-small" onClick={() => runQuickSession(false)}>
                <CalendarPlus size={14} aria-hidden="true" /> Сессия в план
              </button>
              <button type="button" className="action action-small action-primary" onClick={() => runQuickSession(true)}>
                <Play size={14} aria-hidden="true" /> Запустить фокус
              </button>
              {crownMatch.location && (
                <button type="button" className="action action-small action-quiet" onClick={openSkillInCrown}>
                  <GitBranch size={14} aria-hidden="true" /> На карте
                </button>
              )}
            </div>
            {actionStatus && <p role="status" className="success-text text-xs">{actionStatus}</p>}
          </div>
        )}
        </div>

        {(connected || error) && !authRequired && <form className="assistant-compose grid gap-2" onSubmit={(event) => { void submit(event); }}>
          {provider === 'chatgpt' && <div className="assistant-connection-line text-xs">
            <span className="secondary">Лимиты плана ChatGPT</span>
            <a className="assistant-link" href={usageUrl} target="_blank" rel="noreferrer">Использование ChatGPT</a>
          </div>}
          <label className="field">Ваш вопрос<textarea className="control" ref={input} value={question} maxLength={maxQuestion} readOnly={Boolean(pending)} onChange={(event) => setQuestion(event.target.value)} placeholder="Например: какие навыки и ветви стоит подтянуть на этой неделе?" onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
          }} /></label>
          {error && <p className="form-error text-sm" role="alert">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="secondary tabular text-xs">{question.length} / {maxQuestion}</span>
            {pending ? <button key="stop" className="action" type="button" onClick={(event) => { event.preventDefault(); stop(); }}><Square size={15} aria-hidden="true" /> Остановить</button>
              : <button key="submit" className="action action-primary" type="submit" disabled={!connected || setupBusy || !question.trim()}><Send size={15} aria-hidden="true" /> { `Спросить ${providerName}` }</button>}
          </div>
        </form>}
        {connected && !authRequired && <p className="assistant-privacy secondary text-xs"><Sparkles size={14} aria-hidden="true" /><span>{providerVendor} получает вопрос, до четырёх предыдущих пар сообщений{shareAtlas ? ' и данные ваших миров, ветвей и навыков' : ''}{shareSkill && skill ? ' (включая выбранный навык)' : ''}. Переписка хранится в окне помощника до его закрытия.</span></p>}
      </div>
    </Dialog>
  );
}
