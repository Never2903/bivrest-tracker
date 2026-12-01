import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, LogOut } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import {
  buildAppAuthDeepLink,
  cloudSignIn,
  cloudSignOut,
  cloudSignUp,
  getCloudSessionForAppHandoff,
  useCloudStatus,
} from '../../sync/cloud';
import { Dialog } from '../ui/Dialog';
import { TurnstileWidget } from '../ui/TurnstileWidget';

interface WebAuthHandoffModalProps {
  authState: string;
  onClose: () => void;
}

export function WebAuthHandoffModal({ authState, onClose }: WebAuthHandoffModalProps) {
  const { phase, scope, email, turnstileSiteKey } = useCloudStatus();
  const theme = useApexStore((state) => state.theme);
  const turnstileTheme = theme === 'light' ? 'light' : theme === 'system' ? 'auto' : 'dark';
  const signedIn = scope !== 'device';
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [handoffError, setHandoffError] = useState('');
  const [handoffAttempted, setHandoffAttempted] = useState(false);

  useEffect(() => {
    if (!signedIn) {
      setHandoffUrl(null);
      setHandoffError('');
      setHandoffAttempted(false);
      return;
    }

    let cancelled = false;
    setHandoffError('');
    void getCloudSessionForAppHandoff().then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setHandoffUrl(null);
        setHandoffError(res.error);
        return;
      }
      setHandoffUrl(
        buildAppAuthDeepLink({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          state: authState,
          supabaseUrl: res.supabaseUrl,
          supabaseKey: res.supabaseKey,
        }),
      );
    });

    return () => {
      cancelled = true;
    };
  }, [authState, signedIn]);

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
    } finally {
      setBusy(false);
      if (turnstileSiteKey && authAttempted) {
        resetCaptcha();
      }
    }
  }

  async function handleSwitchAccount() {
    setBusy(true);
    setFailure('');
    try {
      const error = await cloudSignOut();
      if (error) setFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Вход в приложение Crona"
      description="Передача входа с сайта в Android-приложение."
      onClose={onClose}
    >
      <div className="grid gap-4">
        {phase === 'checking' && (
          <p className="secondary text-sm" role="status">Проверяем сессию на сайте…</p>
        )}

        {phase === 'disabled' && (
          <p className="form-error text-sm" role="alert">
            Облачная синхронизация на сайте пока не настроена.
          </p>
        )}

        {signedIn && (
          <div className="inset grid gap-3 p-4">
            <p className="row-title">Вы вошли на сайте как {email || 'пользователь'}</p>
            {handoffUrl ? (
              <div className="grid gap-2.5">
                <p className="secondary text-xs">
                  Нажмите кнопку ниже, чтобы передать сессию и вернуться в Android-приложение.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    className="action action-primary"
                    href={handoffUrl}
                    onClick={() => setHandoffAttempted(true)}
                  >
                    <ExternalLink size={15} aria-hidden="true" /> Открыть приложение Crona
                  </a>
                  <button
                    type="button"
                    className="action action-quiet"
                    disabled={busy}
                    onClick={() => { void handleSwitchAccount(); }}
                  >
                    <LogOut size={15} aria-hidden="true" /> Войти под другим аккаунтом
                  </button>
                </div>
                {handoffAttempted ? (
                  <p className="secondary text-xs" role="status">
                    Если приложение не открылось автоматически, нажмите кнопку «Открыть приложение Crona» ещё раз.
                  </p>
                ) : (
                  <p className="secondary text-xs">
                    Переход откроет приложение на телефоне и начнёт синхронизацию.
                  </p>
                )}
              </div>
            ) : handoffError ? (
              <p className="form-error text-sm" role="alert">{handoffError}</p>
            ) : (
              <p className="secondary text-sm" role="status">Подготавливаем перенос сессии…</p>
            )}
          </div>
        )}

        {phase === 'signedOut' && (
          <div className="grid gap-3">
            <div className="segmented" role="group" aria-label="Режим входа для приложения">
              <button
                type="button"
                aria-pressed={authMode === 'signin'}
                onClick={() => {
                  setAuthMode('signin');
                  setFailure('');
                  setNotice('');
                  if (turnstileSiteKey) resetCaptcha();
                }}
              >
                Вход
              </button>
              <button
                type="button"
                aria-pressed={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setFailure('');
                  setNotice('');
                  if (turnstileSiteKey) resetCaptcha();
                }}
              >
                Регистрация
              </button>
            </div>

            <form className="grid gap-3" onSubmit={(event) => { void submitAuth(event); }}>
              <p className="secondary text-xs">
                Войдите в свой аккаунт на сайте — сразу после этого появится кнопка возврата в приложение Crona.
              </p>
              <label className="field">
                Почта
                <input className="control" name="email" type="email" autoComplete="username" required />
              </label>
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
                {busy ? 'Отправляем…' : authMode === 'signin' ? 'Войти' : 'Создать аккаунт'}
              </button>
            </form>
          </div>
        )}

        {notice && <p className="success-text text-sm" role="status">{notice}</p>}
        {failure && <p className="form-error text-sm" role="alert">{failure}</p>}
      </div>
    </Dialog>
  );
}
