import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, KeyRound, Send, Sparkles, Square } from 'lucide-react';
import type { AssistantMessage, AssistantSkillContext } from '../../data/assistant';
import { useApexStore } from '../../store/useApexStore';
import { numberRu } from '../../utils/progress';
import { Dialog } from '../ui/Dialog';

type Mode = 'none' | 'session' | 'environment';
type Provider = 'chatgpt' | 'gemini' | 'openai';
type Connections = {
  openai: Mode;
  gemini: Mode;
  chatgpt: 'none' | 'pending' | 'session';
  email?: string;
  chatgptIssue?: string;
  authUrl?: string;
  notice?: string;
};
const assistantPath = '/api/assistant';
const usageUrl = 'https://chatgpt.com/settings/usage';
const preferenceKey = 'crown-assistant-provider';
const maxQuestion = 1800;
const providers = { chatgpt: 'План ChatGPT', gemini: 'Gemini API', openai: 'OpenAI API' };

async function requestAssistant<T>(options?: RequestInit, path = assistantPath): Promise<T> {
  const response = await fetch(path, options).catch(() => { throw new Error('Не удалось связаться с локальным сервером «Кроны».'); });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'Помощник недоступен. Откройте «Крону» через локальный сервер.');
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
  const [connections, setConnections] = useState<Connections>();
  const [offline, setOffline] = useState(false);
  const [preference, setPreference] = useState<Provider | null>(() => {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return saved === 'chatgpt' || saved === 'openai' || saved === 'gemini' ? saved : null;
    } catch { return null; }
  });
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [authUrl, setAuthUrl] = useState('');
  const [welcome, setWelcome] = useState(false);
  const [question, setQuestion] = useState('');
  const [shareSkill, setShareSkill] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const activeRequest = useRef<AbortController>();
  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const provider = preference ?? (connections?.chatgpt === 'session' || connections?.chatgpt === 'pending'
    ? 'chatgpt' : connections?.openai !== undefined && connections.openai !== 'none' ? 'openai' : 'chatgpt');
  const connection = connections?.[provider];
  const connected = connection === 'session' || connection === 'environment';
  const providerName = provider === 'gemini' ? 'Gemini' : provider === 'chatgpt' ? 'ChatGPT' : 'GPT';

  useEffect(() => {
    const check = new AbortController();
    void requestAssistant<Connections>({ signal: check.signal }).then(setConnections).catch(() => {
      if (!check.signal.aborted) setOffline(true);
    });
    return () => { check.abort(); activeRequest.current?.abort(); };
  }, []);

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
    setShareSkill(false);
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
    const key = String(new FormData(form).get('api-key') ?? '').trim();
    setSetupBusy(true);
    setSetupError('');
    try {
      setConnections(await requestAssistant<Connections>(post({ key, provider }), `${assistantPath}/key`));
      form.reset();
      requestAnimationFrame(() => input.current?.focus());
    } catch (failure) {
      setSetupError(failure instanceof Error ? failure.message : 'Не удалось сохранить ключ на сервере.');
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
      setShareSkill(false);
      setError('');
    }
    catch (failure) { setSetupError(failure instanceof Error ? failure.message : 'Не удалось отключить сервис.'); }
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
      const reply = await requestAssistant<{ text: string }>({
        ...post({ provider, messages: [...messages.slice(-8), next], skill: shareSkill ? skill : undefined }),
        signal: controller.signal,
      });
      if (activeRequest.current !== controller) return;
      setMessages((previous) => [...previous.slice(-18), next, { role: 'assistant', text: reply.text }]);
      setQuestion('');
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Не удалось получить ответ. Вопрос остался в поле.');
        const status = await requestAssistant<Connections>({ signal: controller.signal }).catch(() => null);
        if (status && activeRequest.current === controller) setConnections(status);
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = undefined;
        setPending('');
      }
    }
  }

  const suggestions = skill ? ['Предложи первый шаг на две минуты', 'Составь посильный план на неделю', 'По каким признакам заметить прогресс?'] : ['Как выбрать один навык на неделю?', 'Как вернуться к практике после паузы?', 'Как тренировать разговорный английский?'];

  return (
    <Dialog title="ИИ-помощник" eyebrow="Крона · Развитие" description={skill ? `Разбор навыка «${skill.title}»` : 'Задайте вопрос или попросите помочь с планом развития.'} drawer className="assistant-drawer" onClose={onClose}>
      <div className="assistant-shell">
        <div className="assistant-stream" ref={chat} tabIndex={0} aria-label="Сообщения и подключение">
        {!connections && !offline && <p className="secondary text-sm" role="status">Проверяем подключение…</p>}
        {offline && <p className="inset secondary p-3 text-sm" role="status">Сервер помощника недоступен. Запустите локальную версию «Кроны», затем откройте помощника снова.</p>}
        {connections && <div className="assistant-providers" role="group" aria-label="Способ подключения">
          {(Object.keys(providers) as Provider[]).map((option) => (
            <button className="action action-small" type="button" key={option} aria-pressed={option === provider}
              disabled={setupBusy || Boolean(pending)} onClick={() => chooseProvider(option)}>{providers[option]}</button>
          ))}
        </div>}
        {connections && !connected && (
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
                ? <>Для Gemini используйте ключ из <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="assistant-link">Google AI Studio</a>. Запросы учитываются по квоте проекта Gemini API.</>
                : <>Создайте ключ на <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="assistant-link">платформе OpenAI</a>. Запросы учитываются по квоте проекта OpenAI API.</>}</p>
              <form className="mt-3 grid gap-2" onSubmit={(event) => { void connect(event); }}>
                <label className="field">API-ключ<input className="control" name="api-key" type="password" autoComplete="off" spellCheck={false} required minLength={provider === 'gemini' ? 20 : 16} maxLength={512} /></label>
                <button className="action action-small self-start justify-self-start" type="submit" disabled={setupBusy}><KeyRound size={14} aria-hidden="true" /> {setupBusy ? 'Подключение…' : 'Подключить ключ'}</button>
              </form>
            </>}
          </section>
        )}
        {connected && <div className="assistant-connection-line">
          <span className="badge badge-done">{provider === 'chatgpt' ? 'План ChatGPT подключён' : connection === 'environment' ? 'Ключ настроен на сервере' : 'Ключ настроен'}</span>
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

        {connected && skill && <div className="inset px-3 py-2">
          <label className="assistant-context"><input type="checkbox" checked={shareSkill} disabled={Boolean(pending)} onChange={(event) => setShareSkill(event.target.checked)} /> Приложить сводку этого навыка</label>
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

        {connected && messages.length === 0 && !pending && <div className="assistant-suggestions" aria-label="Готовые вопросы">
          <p className="eyebrow">Вопросы для начала</p>
          {suggestions.map((suggestion) => <button className="action action-small" type="button" key={suggestion} onClick={() => { setQuestion(suggestion); input.current?.focus(); }}>{suggestion}</button>)}
        </div>}
        {(messages.length > 0 || pending) && <div className="assistant-log" role="log" aria-label={`Беседа с ${providerName}`} aria-live="polite">
          {messages.map((message, index) => <article className="assistant-message inset" data-role={message.role} key={index}>
            <p className="eyebrow">{message.role === 'user' ? 'Вы' : providerName}</p><p className="assistant-copy">{message.text}</p>
          </article>)}
          {pending && <><article className="assistant-message inset" data-role="user"><p className="eyebrow">Вы</p><p className="assistant-copy">{pending}</p></article><p className="secondary text-sm" role="status">{providerName} готовит ответ…</p></>}
        </div>}
        </div>

        {(connected || error) && <form className="assistant-compose grid gap-2" onSubmit={(event) => { void submit(event); }}>
          {provider === 'chatgpt' && <div className="assistant-connection-line text-xs">
            <span className="secondary">Лимиты плана ChatGPT</span>
            <a className="assistant-link" href={usageUrl} target="_blank" rel="noreferrer">Использование ChatGPT</a>
          </div>}
          <label className="field">Ваш вопрос<textarea className="control" ref={input} value={question} maxLength={maxQuestion} readOnly={Boolean(pending)} onChange={(event) => setQuestion(event.target.value)} placeholder="Например: как потренироваться, если есть только 10 минут?" onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
          }} /></label>
          {error && <p className="form-error text-sm" role="alert">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="secondary tabular text-xs">{question.length} / {maxQuestion}</span>
            {pending ? <button key="stop" className="action" type="button" onClick={(event) => { event.preventDefault(); stop(); }}><Square size={15} aria-hidden="true" /> Остановить</button>
              : <button key="submit" className="action action-primary" type="submit" disabled={!connected || setupBusy || !question.trim()}><Send size={15} aria-hidden="true" /> { `Спросить ${providerName}` }</button>}
          </div>
        </form>}
        {connected && <p className="assistant-privacy secondary text-xs"><Sparkles size={14} aria-hidden="true" /><span>{provider === 'gemini' ? 'Google' : 'OpenAI'} получает вопрос и до четырёх предыдущих пар сообщений. Сводка навыка отправляется по вашей отметке. Переписка хранится в окне помощника до его закрытия.</span></p>}
      </div>
    </Dialog>
  );
}
