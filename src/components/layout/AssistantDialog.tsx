import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { BarChart3, Calendar, CalendarPlus, Check, ChevronDown, ChevronRight, Crosshair, ExternalLink, Eye, EyeOff, GitBranch, History, Laptop, Layers, LockKeyhole, RotateCcw, Send, UserRound } from 'lucide-react';
import {
  countAtlasStats,
  pickAppContext,
  readContextSelection,
  summarizeAppContext,
  summarizeAtlas,
  writeContextSelection,
  type AssistantContextSelection,
  type AssistantMessage,
  type AssistantSkillContext,
} from '../../data/assistant';
import { buildCrownWorlds, findCrownSkill, getCrownSkillSphere } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import { getCloudAccessToken, getCloudSiteOrigin, useCloudStatus } from '../../sync/cloud';
import { findOpenSlot } from '../../utils/behavior';
import { addDaysISO } from '../../utils/date';
import { numberRu } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { Dialog } from '../ui/Dialog';
import './mimir.css';

type Mode = 'none' | 'session' | 'environment';
type Provider = 'chatgpt' | 'gemini' | 'openrouter' | 'nvidia' | 'syntx' | 'openai' | 'custom';
type Quota = { limit: number; used: number; remaining: number };
type Connections = {
  openai: Mode;
  gemini: Mode;
  openrouter: Mode;
  nvidia: Mode;
  syntx: Mode;
  custom: Mode;
  chatgpt: 'none' | 'pending' | 'session' | 'unsupported';
  email?: string;
  chatgptIssue?: string;
  authUrl?: string;
  notice?: string;
  byokEnabled?: boolean;
  quota?: Quota;
  models?: { gemini?: string; openrouter?: string; nvidia?: string; syntx?: string; custom?: string };
  nvidiaBaseUrl?: string;
  syntxBaseUrl?: string;
  customBaseUrl?: string;
};
const envApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const apiBase = envApiBase || (Capacitor.isNativePlatform() ? getCloudSiteOrigin() : '');
const assistantPath = `${apiBase}/api/assistant`;
const BYOK_TOKEN_KEY = 'crown-mimir-byok-token-v1';

function readNativeByokToken(): string {
  if (!Capacitor.isNativePlatform()) return '';
  try {
    return localStorage.getItem(BYOK_TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeNativeByokToken(token: string) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (token) localStorage.setItem(BYOK_TOKEN_KEY, token);
    else localStorage.removeItem(BYOK_TOKEN_KEY);
  } catch { /* Ignore storage failures on restricted devices. */ }
}
const usageUrl = 'https://chatgpt.com/settings/usage';
const preferenceKey = 'crown-assistant-provider';
const maxQuestion = 1800;
const providers: Record<Provider, string> = {
  chatgpt: 'План ChatGPT',
  gemini: 'Gemini API',
  openrouter: 'OpenRouter',
  nvidia: 'NVIDIA NIM',
  syntx: 'SYNTX.AI',
  openai: 'OpenAI API',
  custom: 'Свой API',
};
const keyProviderOrder = ['gemini', 'openrouter', 'nvidia', 'syntx', 'openai', 'custom'] as const;
const providerOrder: Provider[] = ['chatgpt', ...keyProviderOrder];
const providerMeta: Record<Provider, { name: string; vendor: string }> = {
  chatgpt: { name: 'ChatGPT', vendor: 'OpenAI' },
  gemini: { name: 'Gemini', vendor: 'Google' },
  openrouter: { name: 'OpenRouter', vendor: 'OpenRouter' },
  nvidia: { name: 'NVIDIA NIM', vendor: 'NVIDIA' },
  syntx: { name: 'SYNTX.AI', vendor: 'SYNTX.AI' },
  openai: { name: 'GPT', vendor: 'OpenAI' },
  custom: { name: 'Свой API', vendor: 'Выбранный провайдер' },
};
const nvidiaModelPresets = [
  'meta/llama-3.3-70b-instruct',
  'deepseek-ai/deepseek-r1',
  'qwen/qwen2.5-72b-instruct',
  'nvidia/llama-3.1-nemotron-ultra-253b-v1',
] as const;
const customProviderPresets = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { label: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
  { label: 'xAI Grok', baseUrl: 'https://api.x.ai/v1', model: 'grok-3-mini' },
  { label: 'Together AI', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
] as const;

function formatUrlHost(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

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
  return value === 'chatgpt' || value === 'openai' || value === 'gemini' || value === 'openrouter' || value === 'nvidia' || value === 'syntx' || value === 'custom';
}

async function requestAssistant<T>(options?: RequestInit, path = assistantPath): Promise<T> {
  const token = await getCloudAccessToken();
  const headers = new Headers(options?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const nativeByokToken = readNativeByokToken();
  if (nativeByokToken) headers.set('X-Crown-Byok', nativeByokToken);
  const response = await fetch(path, { ...options, headers }).catch(() => {
    throw new AssistantRequestError('Не удалось связаться с сервером «Кроны».');
  });
  if (Capacitor.isNativePlatform()) {
    const nextByok = response.headers.get('X-Crown-Byok');
    if (nextByok !== null) writeNativeByokToken(nextByok);
    if (response.status === 401) writeNativeByokToken('');
  }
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
  const scope = useCloudStatus((state) => state.scope);
  const draftKey = `crown-mimir-draft:${JSON.stringify([scope, selection?.skill?.title])}`;
  return selection && <AssistantChat key={draftKey} draftKey={draftKey} skill={selection.skill} initialPrompt={selection.prompt} onClose={close} />;
}

function AssistantChat({ skill, initialPrompt, draftKey, onClose }: { skill?: AssistantSkillContext; initialPrompt?: string; draftKey: string; onClose: () => void }) {
  const cloudScope = useCloudStatus((state) => state.scope);
  const cloudPhase = useCloudStatus((state) => state.phase);
  const authReady = cloudPhase !== 'checking';
  const skills = useApexStore((state) => state.skills);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const spheres = useApexStore((state) => state.spheres);
  const activeScreen = useApexStore((state) => state.activeScreen);
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const chains = useApexStore((state) => state.chains);
  const checkIns = useApexStore((state) => state.checkIns);
  const reflections = useApexStore((state) => state.reflections);
  const weeklyReviews = useApexStore((state) => state.weeklyReviews);
  const profile = useApexStore((state) => state.profile);
  const today = useToday();
  const atlas = useMemo(() => summarizeAtlas(skills, crownLayout, spheres, today), [skills, crownLayout, spheres, today]);
  const atlasStats = useMemo(() => countAtlasStats(atlas), [atlas]);
  const appContextFull = useMemo(
    () => summarizeAppContext({
      activeScreen,
      tasks,
      habits,
      chains,
      checkIns,
      reflections,
      weeklyReviews,
      profile,
      today,
    }),
    [activeScreen, chains, checkIns, habits, profile, reflections, tasks, today, weeklyReviews],
  );

  const [connections, setConnections] = useState<Connections>();
  const [offline, setOffline] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [preference, setPreference] = useState<Provider | null>(() => {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return isSavedProvider(saved) ? saved : null;
    } catch { return null; }
  });
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [authUrl, setAuthUrl] = useState('');
  const [revealKey, setRevealKey] = useState(false);
  const [baseUrlOverride, setBaseUrlOverride] = useState<string | null>(null);
  const [modelOverride, setModelOverride] = useState<string | null>(null);
  const [restoredQuestion] = useState(() => {
    if (initialPrompt) return '';
    try { return (sessionStorage.getItem(draftKey) ?? '').slice(0, maxQuestion); }
    catch { return ''; }
  });
  const [question, setQuestion] = useState(initialPrompt || restoredQuestion);
  const [contextPrefs, setContextPrefs] = useState<AssistantContextSelection>(() => readContextSelection());
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [actionStatus, setActionStatus] = useState('');
  const activeRequest = useRef<AbortController>();

  const visibleContextKeys: (keyof AssistantContextSelection)[] = skill
    ? ['section', 'atlas', 'tasks', 'habits', 'review', 'skill']
    : ['section', 'atlas', 'tasks', 'habits', 'review'];
  const anyContextSelected = visibleContextKeys.some((key) => contextPrefs[key]);

  function toggleContextPref(key: keyof AssistantContextSelection) {
    setContextPrefs((previous) => {
      const next = { ...previous, [key]: !previous[key] };
      writeContextSelection(next);
      return next;
    });
  }

  function toggleAllContextPrefs() {
    const nextValue = !anyContextSelected;
    const next: AssistantContextSelection = {
      section: nextValue,
      atlas: nextValue,
      tasks: nextValue,
      habits: nextValue,
      review: nextValue,
      skill: nextValue,
    };
    writeContextSelection(next);
    setContextPrefs(next);
  }

  useEffect(() => {
    if (initialPrompt) setQuestion(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    if (!authReady) return;
    try {
      if (question.trim()) sessionStorage.setItem(draftKey, question);
      else sessionStorage.removeItem(draftKey);
    } catch { /* The draft remains in the current dialog. */ }
  }, [authReady, draftKey, question]);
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
  const validPreference = preference && (supportsChatGpt || preference !== 'chatgpt') ? preference : null;
  const provider: Provider = validPreference ?? (
    supportsChatGpt && (connections?.chatgpt === 'session' || connections?.chatgpt === 'pending')
      ? 'chatgpt'
      : keyProviderOrder.find((option) => connections?.[option] !== undefined && connections[option] !== 'none')
        ?? (supportsChatGpt ? 'chatgpt' : 'gemini')
  );
  const connection = connections?.[provider];
  const connected = connection === 'session' || connection === 'environment';
  const { name: providerName, vendor: providerVendor } = providerMeta[provider];
  const activeModel = provider === 'chatgpt' || provider === 'openai' ? undefined : connections?.models?.[provider];
  const activeBaseUrl = provider === 'nvidia'
    ? connections?.nvidiaBaseUrl || 'https://integrate.api.nvidia.com/v1'
    : provider === 'syntx'
      ? connections?.syntxBaseUrl || 'https://api.syntx.ai/v1'
      : provider === 'custom'
        ? connections?.customBaseUrl || 'https://api.deepseek.com/v1'
        : undefined;
  const activeHost = formatUrlHost(activeBaseUrl);
  const supportsBaseUrl = provider === 'syntx' || provider === 'nvidia' || provider === 'custom';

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
  }, [authReady, cloudScope, retryCount]);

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

  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages, pending]);

  function chooseProvider(next: Provider) {
    if (provider === next) return;
    setPreference(next);
    try { localStorage.setItem(preferenceKey, next); } catch { /* The choice remains available in this dialog. */ }
    setMessages([]);
    setError('');
    setSetupError('');
    setRevealKey(false);
    setBaseUrlOverride(null);
    setModelOverride(null);
    setActionStatus('');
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
        ...(supportsBaseUrl && baseUrl ? { baseUrl } : {}),
      };
      setConnections(await requestAssistant<Connections>(post(payload), `${assistantPath}/key`));
      form.reset();
      setRevealKey(false);
      setBaseUrlOverride(null);
      setModelOverride(null);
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
      setError('');
      setActionStatus('');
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
    setActionStatus('');
    try {
      const reply = await requestAssistant<{ text: string; quota?: Quota; model?: string }>({
        ...post({
          provider,
          messages: [...messages.slice(-8), next],
          atlas: contextPrefs.atlas ? atlas : undefined,
          skill: contextPrefs.skill && skill ? skill : undefined,
          appContext: pickAppContext(appContextFull, contextPrefs),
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

  const sectionTitle = appContextFull.section?.title ?? 'Сегодня';
  const suggestions = skill
    ? ['Предложи первый шаг на две минуты', 'Составь посильный план на неделю', 'По каким признакам заметить прогресс?']
    : [
        `Разбери раздел «${sectionTitle}» и подскажи следующий шаг`,
        'Какие задачи, привычки и ветви сейчас требуют внимания?',
        'Как вернуться к практике после паузы?',
      ];
  const suggestionIcons = [BarChart3, Calendar, RotateCcw];
  const skillCount = atlasStats.treeSkills + atlasStats.librarySkills;
  const tasksCount = appContextFull.tasks?.todayTotal ?? 0;
  const habitsCount = (appContextFull.habits?.activeHabits.length ?? 0) + (appContextFull.habits?.activeChains.length ?? 0);
  const enabledContextLabels = [
    contextPrefs.section ? 'текущий раздел' : null,
    contextPrefs.atlas ? 'миры и навыки' : null,
    contextPrefs.tasks ? 'задачи и план' : null,
    contextPrefs.habits ? 'привычки и Оковы' : null,
    contextPrefs.review ? 'самочувствие и итоги' : null,
    contextPrefs.skill && skill ? 'сводка навыка' : null,
  ].filter((item): item is string => Boolean(item));
  const stats = [
    { count: atlasStats.worlds, label: plural(atlasStats.worlds, ['мир', 'мира', 'миров']) },
    { count: atlasStats.branches, label: plural(atlasStats.branches, ['ветвь', 'ветви', 'ветвей']) },
    { count: skillCount, label: plural(skillCount, ['навык', 'навыка', 'навыков']) },
  ];
  const statsLabel = stats.map(({ count, label }) => count + ' ' + label).join(' · ');
  const keyHelp = provider === 'gemini'
    ? { site: 'Google AI Studio', url: 'https://aistudio.google.com/apikey', example: 'AQ… или AIza…' }
    : provider === 'openrouter'
      ? { site: 'OpenRouter', url: 'https://openrouter.ai/keys', example: 'sk-or-v1-…' }
      : provider === 'nvidia'
        ? { site: 'NVIDIA Build', url: 'https://build.nvidia.com/settings/api-keys', example: 'nvapi-…' }
        : { site: 'OpenAI', url: 'https://platform.openai.com/api-keys', example: 'sk-…' };
  const defaultModelValue = provider === 'syntx'
    ? activeModel || 'gpt-4o-mini'
    : provider === 'nvidia'
      ? activeModel || 'meta/llama-3.3-70b-instruct'
      : provider === 'custom'
        ? activeModel || 'deepseek-chat'
        : '';
  const effectiveBaseUrl = baseUrlOverride ?? (activeBaseUrl || '');
  const effectiveModel = modelOverride ?? defaultModelValue;
  const chatOpen = connected && !authRequired;
  const restored = Boolean(restoredQuestion && restoredQuestion === question);
  const draftSelected = suggestions.includes(question);
  const hasConversation = messages.length > 0 || Boolean(pending);
  const showSuggestions = !hasConversation && !(chatOpen && restored);
  const quickActions = (
    <div className="mimir-quick" aria-label="Применить к атласу">
      <span className="mimir-quick-label"><Layers size={16} aria-hidden="true" /> Применить к атласу</span>
      <div className="mimir-button-row">
        <button type="button" className="mimir-button" data-tone="gold" onClick={() => runQuickSession(false)}>
          <CalendarPlus size={16} aria-hidden="true" /> Сессия в план
        </button>
        <button type="button" className="mimir-button" data-tone="mint" onClick={() => runQuickSession(true)}>
          <Crosshair size={16} aria-hidden="true" /> Запустить фокус
        </button>
        {crownMatch.location && (
          <button type="button" className="mimir-button" onClick={openSkillInCrown}>
            <GitBranch size={16} aria-hidden="true" /> На карте
          </button>
        )}
      </div>
      {actionStatus && <p className="mimir-feedback" role="status">{actionStatus}</p>}
    </div>
  );

  return (
    <Dialog
      title="Источник Мимира"
      eyebrow="Крона · Советник атласа"
      description={skill ? 'Разбор навыка «' + skill.title + '»' : 'Задайте вопрос по атласу или попросите помочь с планом развития.'}
      emblem={<span className="mimir-emblem" aria-hidden="true"><MimirMark /></span>}
      drawer
      className="mimir-drawer"
      onClose={onClose}
    >
      <div className="mimir-shell">
        <div className="mimir-stream" ref={chat} tabIndex={0} aria-label="Сообщения и подключение">
          {!connections && !offline && !authRequired && <p className="mimir-loading" role="status"><span className="mimir-ripple" aria-hidden="true" /> Проверяем подключение…</p>}
          {authRequired && (
            <section className="mimir-panel mimir-connection" aria-labelledby="mimir-auth-heading">
              <h3 id="mimir-auth-heading">Войдите в аккаунт для доступа к ИИ</h3>
              <p>Откройте настройки синхронизации, чтобы войти в «Крону».</p>
              <div className="mimir-button-row">
                <button type="button" className="mimir-button" data-tone="gold" onClick={() => {
                  onClose();
                  useApexStore.getState().setSettingsOpen(true);
                }}>Открыть синхронизацию</button>
              </div>
            </section>
          )}
          {offline && (
            <section className="mimir-panel mimir-connection" role="status">
              <h3>Сервер помощника временно недоступен</h3>
              <p>Проверьте подключение к интернету. После деплоя сайта Мимир автоматически заработает в приложении.</p>
              <div className="mimir-button-row">
                <button
                  type="button"
                  className="mimir-button"
                  data-tone="gold"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  <RotateCcw size={15} aria-hidden="true" /> Повторить
                </button>
              </div>
            </section>
          )}

          {connections && !authRequired && (
            <div className="mimir-providers" role="group" aria-label="Способ подключения">
              {providerOrder
                .filter((option) => supportsChatGpt || option !== 'chatgpt')
                .map((option) => (
                  <button
                    type="button"
                    className="mimir-button"
                    key={option}
                    aria-pressed={option === provider}
                    disabled={setupBusy || Boolean(pending)}
                    onClick={() => chooseProvider(option)}
                  >
                    {providers[option]}
                  </button>
                ))}
            </div>
          )}
          {!chatOpen && error && <p className="mimir-error" role="alert">{error}</p>}

          {connections && !authRequired && !connected && (
            <section className="mimir-panel mimir-connection" key={provider} aria-labelledby="mimir-connect-heading">
              <h3 id="mimir-connect-heading">{provider === 'chatgpt' ? 'Подключить план ChatGPT' : 'Подключить ' + providers[provider]}</h3>
              {provider === 'chatgpt' ? <>
                {connection === 'pending'
                  ? <p className="mimir-signin-wait" role="status"><span><Laptop size={22} aria-hidden="true" /></span> Завершите вход во вкладке ChatGPT и вернитесь сюда.</p>
                  : <p>Вход и согласие открываются на сайте OpenAI. Для запросов используются лимиты вашего плана ChatGPT.</p>}
                <div className="mimir-button-row">
                  {connection === 'pending' ? <>
                    {authUrl && <a className="mimir-button" data-tone="gold" href={authUrl} target="_blank" rel="noreferrer" data-oai-siwc-button="">
                      <ExternalLink size={17} aria-hidden="true" /> Открыть ChatGPT
                    </a>}
                    <button className="mimir-button" type="button" disabled={setupBusy} onClick={() => { void disconnect(); }}>Отменить вход</button>
                  </> : (
                    <button className="mimir-button" data-tone="gold" type="button" data-oai-siwc-button="" disabled={setupBusy} onClick={() => { void signIn(); }}>
                      {setupBusy ? 'Подготовка входа…' : 'Продолжить с ChatGPT'}
                    </button>
                  )}
                </div>
                {(setupError || connections.chatgptIssue) && <p className="mimir-error" role="alert">{setupError || connections.chatgptIssue}</p>}
              </> : <>
                <p>
                  {provider === 'syntx'
                    ? 'Укажите токен SYNTX.AI, адрес совместимого API и модель.'
                    : provider === 'custom'
                      ? 'Укажите ключ, HTTPS Base URL (например, DeepSeek, Groq, Mistral, xAI) и ID модели OpenAI-совместимого API.'
                      : <>Создайте ключ {provider === 'openai' ? 'на платформе' : 'в'} <a className="mimir-link" href={keyHelp.url} target="_blank" rel="noreferrer">{keyHelp.site}</a>.</>}
                </p>
                {connections.byokEnabled === false
                  ? <p className="mimir-feedback" role="status">Личные API-ключи отключены на сервере.</p>
                  : (
                    <form className="mimir-key-form" onSubmit={(event) => { void connect(event); }}>
                      {provider === 'nvidia' && (
                        <div className="mimir-field">
                          <span>Популярные модели NVIDIA NIM</span>
                          <div className="mimir-presets" role="group" aria-label="Быстрый выбор модели NVIDIA">
                            {nvidiaModelPresets.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className="mimir-preset"
                                aria-pressed={effectiveModel === preset}
                                onClick={() => setModelOverride(preset)}
                              >
                                {preset.split('/')[1] || preset}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {provider === 'custom' && (
                        <div className="mimir-field">
                          <span>Быстрый шаблон провайдера</span>
                          <div className="mimir-presets" role="group" aria-label="Шаблоны кастомных провайдеров">
                            {customProviderPresets.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                className="mimir-preset"
                                aria-pressed={effectiveBaseUrl === preset.baseUrl && effectiveModel === preset.model}
                                onClick={() => {
                                  setBaseUrlOverride(preset.baseUrl);
                                  setModelOverride(preset.model);
                                }}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="mimir-field">
                        <label htmlFor="mimir-key">{provider === 'syntx' || provider === 'custom' ? 'API-ключ / токен' : 'API-ключ'}</label>
                        <div className="mimir-control" data-invalid={Boolean(setupError)}>
                          <LockKeyhole size={17} aria-hidden="true" />
                          <input id="mimir-key" name="api-key" type={revealKey ? 'text' : 'password'} autoComplete="off" spellCheck={false} required
                            minLength={provider === 'custom' ? 8 : provider === 'syntx' || provider === 'nvidia' ? 10 : provider === 'gemini' ? 20 : 15}
                            maxLength={supportsBaseUrl ? 2048 : 512}
                            placeholder={provider === 'syntx' || provider === 'custom' ? 'Ваш ключ или токен' : keyHelp.example}
                            aria-invalid={Boolean(setupError)} aria-describedby={setupError ? 'mimir-key-error' : undefined}
                            onChange={() => { if (setupError) setSetupError(''); }}
                          />
                          <button type="button" className="mimir-reveal" aria-label={revealKey ? 'Скрыть ключ' : 'Показать ключ'} onClick={() => setRevealKey(!revealKey)}>
                            {revealKey ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                          </button>
                        </div>
                        {setupError && <p className="mimir-error" id="mimir-key-error" role="alert">{setupError}</p>}
                      </div>
                      {supportsBaseUrl && (
                        <label className="mimir-field">
                          Base URL (HTTPS)
                          <span className="mimir-control">
                            <input
                              name="base-url"
                              type="url"
                              autoComplete="off"
                              spellCheck={false}
                              required={provider === 'custom'}
                              value={effectiveBaseUrl}
                              placeholder={activeBaseUrl}
                              maxLength={256}
                              onChange={(event) => setBaseUrlOverride(event.target.value)}
                            />
                          </span>
                        </label>
                      )}
                      {provider !== 'openai' && (
                        <label className="mimir-field">
                          {supportsBaseUrl ? 'Модель' : 'Модель (необязательно)'}
                          <span className="mimir-control">
                            <Layers size={17} aria-hidden="true" />
                            <input
                              name="model"
                              autoComplete="off"
                              spellCheck={false}
                              maxLength={120}
                              value={effectiveModel}
                              placeholder={activeModel || (provider === 'openrouter' ? 'openrouter/auto' : 'Модель по умолчанию')}
                              onChange={(event) => setModelOverride(event.target.value)}
                            />
                          </span>
                        </label>
                      )}
                      <button className="mimir-button" data-tone="gold" type="submit" disabled={setupBusy}>
                        {setupBusy ? 'Подключение…' : 'Подключить ключ'}
                      </button>
                    </form>
                  )}
              </>}
            </section>
          )}

          {!chatOpen && <section className="mimir-panel mimir-atlas" aria-labelledby="mimir-atlas-title">
            <div className="mimir-atlas-summary">
              <Layers size={22} aria-hidden="true" />
              <div><h3 id="mimir-atlas-title">Что уже видит Источник</h3><p>{statsLabel} · раздел «{sectionTitle}»</p></div>
            </div>
            <dl className="mimir-atlas-counts">
              {stats.map(({ count, label }, index) => <div key={index}><dt>{label}</dt><dd>{numberRu.format(count)}</dd></div>)}
            </dl>
          </section>}

          {chatOpen && <>
            <div className="mimir-panel mimir-status">
              <p><span className="mimir-online" aria-hidden="true" />
                {provider === 'chatgpt' ? 'План ChatGPT подключён' : connection === 'environment' ? 'Ключ настроен на сервере' : providers[provider] + ' подключён'}
              </p>
              {activeModel && (
                <span style={{ color: 'var(--mimir-soft)' }}>
                  {provider === 'custom' && activeHost ? `${activeModel} · ${activeHost}` : activeModel}
                </span>
              )}
            </div>
            <section className="mimir-panel mimir-context-box" aria-labelledby="mimir-context-title">
              <div className="mimir-context-head">
                <span className="mimir-context-title" id="mimir-context-title">Что учитывать в ответе</span>
                <button
                  type="button"
                  className="mimir-context-toggle"
                  disabled={Boolean(pending)}
                  onClick={toggleAllContextPrefs}
                >
                  {anyContextSelected ? 'Снять все' : 'Выбрать все'}
                </button>
              </div>
              <div className="mimir-context-grid">
                <label className="mimir-check">
                  <input type="checkbox" checked={contextPrefs.section} disabled={Boolean(pending)} onChange={() => toggleContextPref('section')} />
                  <span>Текущий раздел («{sectionTitle}»)</span>
                </label>
                <label className="mimir-check">
                  <input type="checkbox" checked={contextPrefs.atlas} disabled={Boolean(pending)} onChange={() => toggleContextPref('atlas')} />
                  <span>Миры, ветви и навыки ({skillCount})</span>
                </label>
                <label className="mimir-check">
                  <input type="checkbox" checked={contextPrefs.tasks} disabled={Boolean(pending)} onChange={() => toggleContextPref('tasks')} />
                  <span>Задачи и план дня ({tasksCount})</span>
                </label>
                <label className="mimir-check">
                  <input type="checkbox" checked={contextPrefs.habits} disabled={Boolean(pending)} onChange={() => toggleContextPref('habits')} />
                  <span>Привычки и Оковы ({habitsCount})</span>
                </label>
                <label className="mimir-check">
                  <input type="checkbox" checked={contextPrefs.review} disabled={Boolean(pending)} onChange={() => toggleContextPref('review')} />
                  <span>Самочувствие и итоги</span>
                </label>
                {skill && (
                  <label className="mimir-check">
                    <input type="checkbox" checked={contextPrefs.skill} disabled={Boolean(pending)} onChange={() => toggleContextPref('skill')} />
                    <span>Навык «{skill.title}»</span>
                  </label>
                )}
              </div>
            </section>
            <details className="mimir-details">
              <summary><span>Подключение и данные</span><ChevronDown size={15} aria-hidden="true" /></summary>
              <div className="mimir-details-content">
                <p>{statsLabel}{activeModel ? ' · ' + activeModel : ''}</p>
                {connections?.email && provider === 'chatgpt' && <p>{connections.email}</p>}
                {connection === 'environment' && connections?.quota && <p>Осталось {connections.quota.remaining} из {connections.quota.limit} на сегодня</p>}
                <dl className="mimir-facts">
                  {atlas.worlds.map((world, index) => <div key={index}>
                    <dt>{world.title}</dt>
                    <dd>{world.branches.length ? world.branches.map((branch) => branch.title + ' (' + branch.skills.length + ')').join(', ') : 'Без ветвей'}</dd>
                  </div>)}
                  {atlasStats.librarySkills > 0 && <div><dt>Библиотека</dt><dd>{atlasStats.librarySkills} вне ветвей</dd></div>}
                  {atlasStats.archived > 0 && <div><dt>Архив</dt><dd>{atlasStats.archived}</dd></div>}
                </dl>
                {skill && (
                  <dl className="mimir-facts">
                    <div><dt>Навык</dt><dd>{skill.title}</dd></div>
                    <div><dt>Описание</dt><dd>{skill.description || 'Не задано'}</dd></div>
                    <div><dt>Уровень и сессия</dt><dd>{skill.level} · {skill.minutes} мин</dd></div>
                    <div><dt>Записей за 7 / 30 дней</dt><dd>{skill.entries7} / {skill.entries30}</dd></div>
                    <div><dt>XP за 30 дней</dt><dd>{numberRu.format(skill.xp30)}</dd></div>
                  </dl>
                )}
                <p>
                  {enabledContextLabels.length
                    ? `${providerVendor} получает вопрос, до четырёх предыдущих пар сообщений и выбранные блоки: ${enabledContextLabels.join(', ')}. Черновик хранится в этой вкладке.`
                    : `${providerVendor} получает только вопрос и до четырёх предыдущих пар сообщений без данных приложения. Черновик хранится в этой вкладке.`}
                </p>
                <div className="mimir-button-row">
                  {provider === 'chatgpt' && <a className="mimir-button" href={usageUrl} target="_blank" rel="noreferrer">Лимиты ChatGPT</a>}
                  {connection === 'session' && <button className="mimir-button" type="button" disabled={setupBusy || Boolean(pending)} onClick={() => { void disconnect(); }}>
                    {provider === 'chatgpt' ? 'Отключить аккаунт' : 'Убрать ключ'}
                  </button>}
                  {messages.length > 0 && <button className="mimir-button" type="button" disabled={Boolean(pending)} onClick={() => {
                    setMessages([]); setError(''); setQuestion(''); setActionStatus(''); input.current?.focus();
                  }}>Новый диалог</button>}
                </div>
              </div>
            </details>
            {setupError && <p className="mimir-error" role="alert">{setupError}</p>}
          </>}

          {showSuggestions && <section className="mimir-suggestions" aria-labelledby="mimir-suggestions-title">
            <h3 id="mimir-suggestions-title">О чём можно спросить</h3>
            {suggestions.map((suggestion, index) => {
              const Icon = suggestionIcons[index];
              const selected = question === suggestion;
              return <button className="mimir-panel mimir-suggestion" key={suggestion} type="button" aria-pressed={selected} onClick={() => {
                setQuestion(suggestion);
                if (chatOpen) input.current?.focus();
              }}>
                <Icon size={20} aria-hidden="true" />
                <span>{suggestion}</span>
                {selected ? <Check size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
              </button>;
            })}
            {draftSelected && !chatOpen && <p className="mimir-feedback" role="status"><Check size={17} aria-hidden="true" /> Черновик сохранён. После подключения его можно отправить.</p>}
          </section>}

          {chatOpen && hasConversation && <div className="mimir-log" role="log" aria-label={'Беседа с ' + providerName} aria-live="polite">
            {messages.map((message, index) => <article className="mimir-panel mimir-message" data-role={message.role} key={index}>
              <span className="mimir-avatar" aria-hidden="true">{message.role === 'user' ? <UserRound size={20} /> : <MimirMark />}</span>
              <div>
                <h3>{message.role === 'user' ? 'Вы' : 'Источник Мимира · ' + providerName}</h3>
                <p>{message.text}</p>
              </div>
              {message.role === 'assistant' && index === messages.length - 1 && !pending && quickActions}
            </article>)}
            {pending && <>
              <article className="mimir-panel mimir-message" data-role="user">
                <span className="mimir-avatar" aria-hidden="true"><UserRound size={20} /></span>
                <div><h3>Вы</h3><p>{pending}</p></div>
              </article>
              <p className="mimir-loading" role="status"><span className="mimir-ripple" aria-hidden="true" /> Источник Мимира готовит ответ…</p>
            </>}
          </div>}
          {chatOpen && skill && !hasConversation && quickActions}
          {!chatOpen && <div className="mimir-water-space" aria-hidden="true" />}
        </div>

        {chatOpen && <form className="mimir-compose" onSubmit={(event) => { void submit(event); }}>
          {restored && !hasConversation && <p className="mimir-restored" role="status"><History size={17} aria-hidden="true" /> Черновик восстановлен</p>}
          {error && <p className="mimir-error" role="alert">{error}</p>}
          <div className="mimir-panel mimir-compose-row">
            <textarea className="mimir-compose-input" ref={input} value={question} maxLength={maxQuestion} readOnly={Boolean(pending)}
              placeholder="Ваш вопрос" aria-label="Ваш вопрос" rows={1}
              onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
              }} />
            <button type="submit" className="mimir-button" data-tone="gold" disabled={Boolean(pending) || setupBusy || !question.trim()} aria-label={'Спросить ' + providerName}>
              <Send size={17} aria-hidden="true" /> <span>{'Спросить ' + providerName}</span>
            </button>
          </div>
          {pending && <button className="mimir-button mimir-stop" type="button" onClick={stop}>Остановить</button>}
        </form>}
      </div>
    </Dialog>
  );
}

function plural(count: number, labels: [string, string, string]) {
  const end = count % 10;
  if (count % 100 >= 11 && count % 100 <= 14) return labels[2];
  if (end === 1) return labels[0];
  return end >= 2 && end <= 4 ? labels[1] : labels[2];
}

function MimirMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3.5c-1.6 3.3-4 5.5-4 8.3a4 4 0 0 0 8 0c0-2.8-2.4-5-4-8.3Z" />
      <path d="M4.5 22.4c3.6-2 7.4-2.8 11.5-2.8s7.9.8 11.5 2.8M4 28c3.7-2 7.7-3 12-3s8.3 1 12 3" />
    </svg>
  );
}
