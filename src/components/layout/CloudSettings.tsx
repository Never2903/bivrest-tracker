import { useState, type FormEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { ChevronDown, Cloud, ExternalLink, KeyRound, RefreshCw } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import {
  beginNativeWebSignIn,
  cloudRequestPasswordReset,
  cloudSignIn,
  cloudSignOut,
  cloudSignUp,
  cloudUpdatePassword,
  dismissRecoveryMode,
  getCloudSiteOrigin,
  refreshCloudConfigFromSite,
  resolveCloudConflict,
  startCloudWorkspace,
  syncNow,
  useCloudStatus,
} from '../../sync/cloud';
import { TurnstileWidget } from '../ui/TurnstileWidget';

type AuthMode = 'signin' | 'signup' | 'reset';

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
  const { phase, scope, email, message, recoveryMode, turnstileSiteKey } = useCloudStatus();
  const theme = useApexStore((state) => state.theme);
  const turnstileTheme = theme === 'light' ? 'light' : theme === 'system' ? 'auto' : 'dark';
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [choice, setChoice] = useState<'device' | 'cloud' | null>(null);
  const signedIn = scope !== 'device';
  const isNative = Capacitor.isNativePlatform();
  const siteHost = new URL(getCloudSiteOrigin()).host;

  async function handleWebSignIn() {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const res = await beginNativeWebSignIn();
      if (!res.ok) setFailure(res.error);
      else setNotice('Подтвердите вход в открывшемся браузере и нажмите «Открыть приложение Crona».');
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectCloud() {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const res = await refreshCloudConfigFromSite();
      if (!res.ok) setFailure(res.error);
      else setNotice('Настройки облака загружены. Теперь можно войти прямо здесь или через сайт.');
    } finally {
      setBusy(false);
    }
  }

  function resetCaptcha() {
    setCaptchaToken(null);
    setCaptchaResetKey((key) => key + 1);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (turnstileSiteKey && !captchaToken) {
      setFailure('Подтвердите, что вы не робот, и попробуйте снова.');
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);
    const mail = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    const confirmPassword = String(values.get('confirmPassword') ?? '');

    setBusy(true);
    setFailure('');
    setNotice('');
    let authAttempted = false;
    try {
      if (authMode === 'signin') {
        authAttempted = true;
        const error = await cloudSignIn(mail, password, captchaToken ?? undefined);
        if (error) setFailure(error);
        else form.reset();
        return;
      }

      if (authMode === 'signup') {
        if (password !== confirmPassword) {
          setFailure('Пароли не совпадают.');
          return;
        }
        authAttempted = true;
        const res = await cloudSignUp(mail, password, captchaToken ?? undefined);
        if (!res.ok) {
          setFailure(res.error);
          return;
        }
        form.reset();
        if (res.needsConfirmation) {
          setNotice('Письмо с подтверждением отправлено на вашу почту. Перейдите по ссылке и затем войдите.');
        } else {
          setNotice('Аккаунт создан и подключён.');
        }
        return;
      }

      authAttempted = true;
      const resetRes = await cloudRequestPasswordReset(mail, captchaToken ?? undefined);
      if (!resetRes.ok) {
        setFailure(resetRes.error);
        return;
      }
      form.reset();
      setNotice('Если этот email зарегистрирован, мы отправили письмо со ссылкой для смены пароля.');
    } finally {
      setBusy(false);
      if (turnstileSiteKey && authAttempted) {
        resetCaptcha();
      }
    }
  }

  async function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const nextPassword = String(values.get('newPassword') ?? '');
    const confirmPassword = String(values.get('confirmNewPassword') ?? '');

    if (nextPassword !== confirmPassword) {
      setFailure('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const res = await cloudUpdatePassword(nextPassword);
      if (!res.ok) {
        setFailure(res.error);
        return;
      }
      form.reset();
      setNotice('Пароль обновлён.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      setFailure((await cloudSignOut()) ?? '');
    } finally {
      setBusy(false);
    }
  }

  function switchAuthMode(next: AuthMode) {
    setAuthMode(next);
    setFailure('');
    setNotice('');
    if (turnstileSiteKey) {
      resetCaptcha();
    }
  }

  const shouldOpen = Boolean(
    recoveryMode
      || (isNative && !signedIn)
      || phase === 'setup'
      || phase === 'conflict'
      || (signedIn && (phase === 'error' || phase === 'offline')),
  );

  return (
    <details className="disclosure quiet-border border-b pb-2" open={shouldOpen || undefined}>
      <summary className="section-title">
        <span className="flex items-center gap-2"><Cloud size={17} aria-hidden="true" /> Синхронизация</span>
        <ChevronDown className="subtle" size={16} aria-hidden="true" />
      </summary>
      <div className="grid gap-3 py-2">
        <p className="secondary text-sm" role="status">{phaseLabel[phase]}{email ? ` · ${email}` : ''}</p>
        {isNative && !signedIn && (phase === 'signedOut' || phase === 'disabled') && (
          <div className="inset grid gap-2.5 p-3">
            <p className="row-title">Вход через сайт</p>
            <p className="secondary text-xs">
              Откроет {siteHost} в браузере. Если вы уже вошли там, авторизация займёт один клик.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="action action-primary action-small"
                disabled={busy}
                onClick={() => { void handleWebSignIn(); }}
              >
                <ExternalLink size={14} aria-hidden="true" /> Войти через сайт
              </button>
              {phase === 'disabled' && (
                <button
                  type="button"
                  className="action action-small"
                  disabled={busy}
                  onClick={() => { void handleConnectCloud(); }}
                >
                  <RefreshCw size={14} aria-hidden="true" /> Подключить облако
                </button>
              )}
            </div>
          </div>
        )}

        {phase === 'disabled' && (
          <p className="secondary text-xs">
            {isNative
              ? 'Не удалось автоматически получить настройки с сайта (возможно, нет сети). Нажмите «Подключить облако» или «Войти через сайт».'
              : 'Подключите Supabase по инструкции из README. Сейчас записи сохраняются в этом браузере.'}
          </p>
        )}

        {recoveryMode && (
          <form className="inset grid gap-3 p-3" onSubmit={(event) => { void submitRecovery(event); }}>
            <p className="row-title flex items-center gap-1.5">
              <KeyRound size={15} className="brand-text" aria-hidden="true" /> Задайте новый пароль
            </p>
            <label className="field">
              Новый пароль (от 8 символов)
              <input className="control" name="newPassword" type="password" minLength={8} autoComplete="new-password" required />
            </label>
            <label className="field">
              Повторите пароль
              <input className="control" name="confirmNewPassword" type="password" minLength={8} autoComplete="new-password" required />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="action action-primary action-small" disabled={busy}>
                {busy ? 'Сохраняем…' : 'Сохранить пароль'}
              </button>
              <button type="button" className="action action-quiet action-small" disabled={busy} onClick={dismissRecoveryMode}>
                Отмена
              </button>
            </div>
          </form>
        )}

        {phase === 'signedOut' && (
          <div className="grid gap-3">
            <div className="segmented" role="group" aria-label="Режим авторизации">
              <button type="button" aria-pressed={authMode === 'signin'} onClick={() => switchAuthMode('signin')}>Вход</button>
              <button type="button" aria-pressed={authMode === 'signup'} onClick={() => switchAuthMode('signup')}>Регистрация</button>
              <button type="button" aria-pressed={authMode === 'reset'} onClick={() => switchAuthMode('reset')}>Сброс пароля</button>
            </div>

            <form className="grid gap-3" onSubmit={(event) => { void submitAuth(event); }}>
              <p className="secondary text-xs">
                {authMode === 'signin'
                  ? 'Войдите в один аккаунт на телефоне и компьютере, чтобы видеть те же задачи, привычки и планы.'
                  : authMode === 'signup'
                    ? 'Создайте аккаунт для синхронизации между устройствами и доступа к облачному резерву.'
                    : 'Укажите почту от аккаунта — мы отправим ссылку для задания нового пароля.'}
              </p>
              <label className="field">
                Почта
                <input className="control" name="email" type="email" autoComplete="username" required />
              </label>
              {authMode !== 'reset' && (
                <label className="field">
                  {authMode === 'signup' ? 'Пароль (минимум 8 символов)' : 'Пароль'}
                  <input
                    className="control"
                    name="password"
                    type="password"
                    minLength={authMode === 'signup' ? 8 : undefined}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    required
                  />
                </label>
              )}
              {authMode === 'signup' && (
                <label className="field">
                  Повторите пароль
                  <input className="control" name="confirmPassword" type="password" minLength={8} autoComplete="new-password" required />
                </label>
              )}
              {turnstileSiteKey && (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  theme={turnstileTheme}
                  resetKey={captchaResetKey}
                  onToken={setCaptchaToken}
                  onError={(msg) => setFailure(msg)}
                />
              )}
              <button type="submit" className="action action-primary justify-self-start" disabled={busy}>
                {busy
                  ? 'Отправляем…'
                  : authMode === 'signin'
                    ? 'Войти'
                    : authMode === 'signup'
                      ? 'Создать аккаунт'
                      : 'Отправить ссылку'}
              </button>
            </form>
          </div>
        )}

        {phase === 'setup' && (
          <>
            <p className="secondary text-sm">В аккаунте ещё нет записей. Скопируйте данные из этого браузера в облако или начните с пустого пространства.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="action action-primary" onClick={() => startCloudWorkspace(true)}>Перенести записи</button>
              <button type="button" className="action" onClick={() => startCloudWorkspace(false)}>Начать с пустого</button>
            </div>
          </>
        )}

        {phase === 'conflict' && (
          <>
            <p className="secondary text-sm">Оба устройства изменили данные. Выберите, какую версию оставить. Перед выбором можно скачать текущие записи через «Сохранить копию».</p>
            {choice ? (
              <div className="inset grid gap-2 p-3">
                <p className="text-sm">{choice === 'cloud' ? 'Облачная версия заменит правки в этом браузере.' : 'Версия этого браузера заменит облачные записи на всех подключённых устройствах.'}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="action action-small" onClick={() => setChoice(null)}>Отмена</button>
                  <button type="button" className="action action-small action-primary" onClick={() => { resolveCloudConflict(choice === 'cloud'); setChoice(null); }}>Подтвердить</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="action action-small" onClick={() => setChoice('cloud')}>Загрузить из облака</button>
                <button type="button" className="action action-small" onClick={() => setChoice('device')}>Сохранить мою версию</button>
              </div>
            )}
          </>
        )}

        {notice && <p className="success-text text-sm" role="status">{notice}</p>}
        {message && <p className="form-error text-sm" role="alert">{message}</p>}
        {failure && <p className="form-error text-sm" role="alert">{failure}</p>}

        {signedIn && (
          <div className="flex flex-wrap gap-2">
            {phase !== 'conflict' && phase !== 'setup' && phase !== 'loading' && (
              <button type="button" className="action action-small" disabled={busy || phase === 'syncing'} onClick={syncNow}>
                <RefreshCw size={14} aria-hidden="true" /> Проверить обновления
              </button>
            )}
            <button type="button" className="action action-small action-quiet" disabled={busy} onClick={() => { void signOut(); }}>
              Выйти на этом устройстве
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
