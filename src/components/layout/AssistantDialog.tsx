import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, KeyRound, Send, Sparkles, Square } from 'lucide-react';
import type { AssistantMessage, AssistantSkillContext } from '../../data/assistant';
import { useApexStore } from '../../store/useApexStore';
import { numberRu } from '../../utils/progress';
import { Dialog } from '../ui/Dialog';

type Mode = 'none' | 'session' | 'environment';
type Connection = Mode | 'checking' | 'offline';
type AssistantReply = { mode?: Mode; text?: string; error?: string };
const assistantPath = '/api/assistant';
const maxQuestion = 1800;

async function requestAssistant<T extends 'mode' | 'text'>(key: T, options?: RequestInit, path = assistantPath): Promise<NonNullable<AssistantReply[T]>> {
  const response = await fetch(path, options).catch(() => { throw new Error('Не удалось связаться с локальным сервером «Кроны».'); });
  const result = await response.json().catch(() => null) as AssistantReply | null;
  const value = result?.[key];
  if (!response.ok || typeof value !== 'string') throw new Error(result?.error || 'Помощник недоступен. Откройте «Крону» через локальный сервер.');
  return value as NonNullable<AssistantReply[T]>;
}

export function AssistantDialog() {
  const selection = useApexStore((state) => state.assistant);
  const close = useApexStore((state) => state.closeAssistant);
  return selection && <AssistantChat skill={selection.skill} onClose={close} />;
}

function AssistantChat({ skill, onClose }: { skill?: AssistantSkillContext; onClose: () => void }) {
  const [connection, setConnection] = useState<Connection>('checking');
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [question, setQuestion] = useState('');
  const [shareSkill, setShareSkill] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const activeRequest = useRef<AbortController>();
  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const connected = connection === 'session' || connection === 'environment';

  useEffect(() => {
    const check = new AbortController();
    void requestAssistant('mode', { signal: check.signal }).then(setConnection).catch(() => {
      if (!check.signal.aborted) setConnection('offline');
    });
    return () => { check.abort(); activeRequest.current?.abort(); };
  }, []);

  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages, pending]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(new FormData(form).get('openai-key') ?? '').trim();
    setSetupBusy(true);
    setSetupError('');
    try {
      setConnection(await requestAssistant('mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) }, `${assistantPath}/key`));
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
    try { setConnection(await requestAssistant('mode', { method: 'DELETE' }, `${assistantPath}/key`)); }
    catch (failure) { setSetupError(failure instanceof Error ? failure.message : 'Не удалось убрать ключ.'); }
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
      const reply = await requestAssistant('text', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ messages: [...messages.slice(-8), next], skill: shareSkill ? skill : undefined }),
      });
      if (activeRequest.current !== controller) return;
      setMessages((previous) => [...previous.slice(-18), next, { role: 'assistant', text: reply }]);
      setQuestion('');
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Не удалось получить ответ. Вопрос остался в поле.');
        void requestAssistant('mode', { signal: controller.signal }).then(setConnection).catch(() => {});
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
    <Dialog title="Помощник GPT" eyebrow="Крона · Развитие" description={skill ? `Разбор: ${skill.title}` : 'Задайте вопрос или попросите помочь с планом развития.'} drawer className="assistant-drawer" onClose={onClose}>
      <div className="assistant-shell">
        <div className="assistant-stream" ref={chat} tabIndex={0} aria-label="Сообщения и подключение">
        {connection === 'checking' && <p className="secondary text-sm" role="status">Проверяем подключение…</p>}
        {connection === 'offline' && <p className="inset secondary p-3 text-sm" role="status">Сервер помощника недоступен. Запустите локальную версию «Кроны», затем откройте помощника снова.</p>}
        {connection === 'none' && <section className="inset assistant-connection" aria-labelledby="assistant-connect-heading">
          <h3 className="section-title flex items-center gap-2" id="assistant-connect-heading"><KeyRound size={17} className="brand-text" aria-hidden="true" /> Подключение OpenAI</h3>
          <p className="secondary mt-2 text-xs">Создайте ключ на <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="assistant-link">платформе OpenAI</a> и вставьте его сюда, не в чат. Локальный сервер держит ключ в памяти до отключения, перезапуска или 8 часов.</p>
          <form className="mt-3 grid gap-2" onSubmit={(event) => { void connect(event); }}>
            <label className="field">API-ключ OpenAI<input className="control" name="openai-key" type="password" autoComplete="off" spellCheck={false} required minLength={16} maxLength={512} /></label>
            <button className="action action-small self-start justify-self-start" type="submit" disabled={setupBusy}><KeyRound size={14} aria-hidden="true" /> {setupBusy ? 'Подключение…' : 'Подключить ключ'}</button>
          </form>
        </section>}
        {connected && <div className="assistant-connection-line">
          <span className="badge badge-done">Ключ настроен</span>
          {connection === 'session' && <button type="button" className="action action-small action-quiet" disabled={setupBusy || Boolean(pending)} onClick={() => { void disconnect(); }}>Убрать ключ</button>}
          {messages.length > 0 && <button type="button" className="action action-small action-quiet ml-auto" disabled={Boolean(pending)} onClick={() => { setMessages([]); setError(''); setQuestion(''); }}>Новый диалог</button>}
        </div>}
        {setupError && <p className="form-error text-xs" role="alert">{setupError}</p>}

        {skill && <div className="inset px-3 py-2">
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

        {messages.length === 0 && !pending && <div className="assistant-suggestions" aria-label="Готовые вопросы">
          <p className="eyebrow">Вопросы для начала</p>
          {suggestions.map((suggestion) => <button className="action action-small" type="button" key={suggestion} onClick={() => { setQuestion(suggestion); input.current?.focus(); }}>{suggestion}</button>)}
        </div>}
        {(messages.length > 0 || pending) && <div className="assistant-log" role="log" aria-label="Беседа с GPT" aria-live="polite">
          {messages.map((message, index) => <article className="assistant-message inset" data-role={message.role} key={index}>
            <p className="eyebrow">{message.role === 'user' ? 'Вы' : 'GPT'}</p><p className="assistant-copy">{message.text}</p>
          </article>)}
          {pending && <><article className="assistant-message inset" data-role="user"><p className="eyebrow">Вы</p><p className="assistant-copy">{pending}</p></article><p className="secondary text-sm" role="status">GPT готовит ответ…</p></>}
        </div>}
        </div>

        <form className="assistant-compose grid gap-2" onSubmit={(event) => { void submit(event); }}>
          <label className="field">Ваш вопрос<textarea className="control" ref={input} value={question} maxLength={maxQuestion} readOnly={Boolean(pending)} onChange={(event) => setQuestion(event.target.value)} placeholder="Например: как потренироваться, если есть только 10 минут?" onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); }
          }} /></label>
          {error && <p className="form-error text-sm" role="alert">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="secondary tabular text-xs">{question.length} / {maxQuestion}</span>
            {pending ? <button key="stop" className="action" type="button" onClick={(event) => { event.preventDefault(); stop(); }}><Square size={15} aria-hidden="true" /> Остановить</button>
              : <button key="submit" className="action action-primary" type="submit" disabled={!connected || !question.trim()}><Send size={15} aria-hidden="true" /> Спросить GPT</button>}
          </div>
        </form>
        <p className="assistant-privacy secondary text-xs"><Sparkles size={14} aria-hidden="true" /><span>OpenAI получает вопрос и до четырёх предыдущих пар сообщений. Сводка отправляется только с вашего согласия. Дневник и полный архив не передаются. «Крона» не сохраняет переписку, а помощник не меняет ваши записи.</span></p>
      </div>
    </Dialog>
  );
}
