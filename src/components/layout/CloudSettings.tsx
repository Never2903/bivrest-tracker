import { useState, type FormEvent } from 'react';
import { ChevronDown, Cloud, RefreshCw } from 'lucide-react';
import { cloudSignIn, cloudSignOut, resolveCloudConflict, startCloudWorkspace, syncNow, useCloudStatus } from '../../sync/cloud';

const phaseLabel = {
  disabled: 'Хранилище ещё не настроено',
  checking: 'Проверяем вход…',
  signedOut: 'Вы не вошли в аккаунт',
  loading: 'Загружаем облачные записи…',
  setup: 'Первое подключение',
  syncing: 'Сохраняем изменения…',
  synced: 'Данные синхронизированы',
  pending: 'Ожидают отправки',
  offline: 'Нет связи с облаком',
  error: 'Синхронизация прервана',
  conflict: 'Нужно выбрать версию',
};

export function CloudSettings() {
  const { phase, scope, email, message } = useCloudStatus();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [choice, setChoice] = useState<'device' | 'cloud' | null>(null);
  const signedIn = scope !== 'device';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setFailure('');
    try {
      const error = await cloudSignIn(String(values.get('email') ?? '').trim(), String(values.get('password') ?? ''));
      if (error) setFailure(error);
      else form.reset();
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setFailure('');
    try { setFailure(await cloudSignOut() ?? ''); }
    finally { setBusy(false); }
  }

  return (
    <details className="disclosure quiet-border border-b pb-2" open={phase === 'setup' || phase === 'conflict' || signedIn && (phase === 'error' || phase === 'offline') || undefined}>
      <summary className="section-title"><span className="flex items-center gap-2"><Cloud size={17} aria-hidden="true" /> Синхронизация</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
      <div className="grid gap-3 py-2">
        <p className="secondary text-sm" role="status">{phaseLabel[phase]}{email ? ` · ${email}` : ''}</p>
        {phase === 'disabled' && <p className="secondary text-xs">Подключите Supabase по инструкции из README. Сейчас записи сохраняются в этом браузере.</p>}
        {phase === 'signedOut' && <form className="grid gap-3" onSubmit={(event) => { void submit(event); }}>
          <p className="secondary text-xs">Войдите в один аккаунт на телефоне и компьютере, чтобы видеть те же задачи, привычки и статистику.</p>
          <label className="field">Почта<input className="control" name="email" type="email" autoComplete="username" required /></label>
          <label className="field">Пароль<input className="control" name="password" type="password" autoComplete="current-password" required /></label>
          <button type="submit" className="action action-primary justify-self-start" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</button>
        </form>}
        {phase === 'setup' && <>
          <p className="secondary text-sm">В аккаунте ещё нет записей. Скопируйте данные из этого браузера в облако или начните с пустого пространства.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="action action-primary" onClick={() => startCloudWorkspace(true)}>Перенести записи</button>
            <button type="button" className="action" onClick={() => startCloudWorkspace(false)}>Начать с пустого</button>
          </div>
        </>}
        {phase === 'conflict' && <>
          <p className="secondary text-sm">Оба устройства изменили данные. Выберите, какую версию оставить. Перед выбором можно скачать текущие записи через «Сохранить копию».</p>
          {choice ? <div className="inset grid gap-2 p-3">
            <p className="text-sm">{choice === 'cloud' ? 'Облачная версия заменит правки в этом браузере.' : 'Версия этого браузера заменит облачные записи на всех подключённых устройствах.'}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="action action-small" onClick={() => setChoice(null)}>Отмена</button>
              <button type="button" className="action action-small action-primary" onClick={() => { resolveCloudConflict(choice === 'cloud'); setChoice(null); }}>Подтвердить</button>
            </div>
          </div> : <div className="flex flex-wrap gap-2">
            <button type="button" className="action action-small" onClick={() => setChoice('cloud')}>Загрузить из облака</button>
            <button type="button" className="action action-small" onClick={() => setChoice('device')}>Сохранить мою версию</button>
          </div>}
        </>}
        {message && <p className="form-error text-sm" role="alert">{message}</p>}
        {failure && <p className="form-error text-sm" role="alert">{failure}</p>}
        {signedIn && <div className="flex flex-wrap gap-2">
          {phase !== 'conflict' && phase !== 'setup' && phase !== 'loading' && <button type="button" className="action action-small" disabled={busy || phase === 'syncing'} onClick={syncNow}><RefreshCw size={14} aria-hidden="true" /> Проверить обновления</button>}
          <button type="button" className="action action-small action-quiet" disabled={busy} onClick={() => { void signOut(); }}>Выйти на этом устройстве</button>
        </div>}
      </div>
    </details>
  );
}
