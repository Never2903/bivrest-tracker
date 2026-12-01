import { useEffect, useRef, useState } from 'react';

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'dark' | 'light' | 'auto';
      language?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'timeout-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptLoader: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile requires a browser window'));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (scriptLoader) {
    return scriptLoader;
  }

  scriptLoader = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-crown-turnstile="1"]');
    if (existing) {
      const waitForApi = () => {
        if (window.turnstile) resolve(window.turnstile);
        else {
          scriptLoader = null;
          reject(new Error('Turnstile API unavailable'));
        }
      };
      existing.addEventListener('load', waitForApi, { once: true });
      existing.addEventListener('error', () => {
        scriptLoader = null;
        reject(new Error('Failed to load Turnstile script'));
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.crownTurnstile = '1';
    script.addEventListener('load', () => {
      if (window.turnstile) resolve(window.turnstile);
      else {
        scriptLoader = null;
        reject(new Error('Turnstile API unavailable'));
      }
    }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      scriptLoader = null;
      reject(new Error('Failed to load Turnstile script'));
    }, { once: true });
    document.head.appendChild(script);
  });

  return scriptLoader;
}

interface TurnstileWidgetProps {
  siteKey: string;
  theme?: 'dark' | 'light' | 'auto';
  resetKey?: number;
  onToken: (token: string | null) => void;
  onError?: (message: string) => void;
}

export function TurnstileWidget({
  siteKey,
  theme = 'dark',
  resetKey = 0,
  onToken,
  onError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const [loading, setLoading] = useState(() => typeof window !== 'undefined' && !window.turnstile);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    let cancelled = false;
    onTokenRef.current(null);

    void loadTurnstileScript()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        setLoading(false);
        if (widgetIdRef.current) {
          try { api.remove(widgetIdRef.current); } catch { /* Ignore cleanup failure. */ }
          widgetIdRef.current = null;
        }
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          language: 'ru',
          callback: (token) => {
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            onTokenRef.current(null);
          },
          'timeout-callback': () => {
            onTokenRef.current(null);
          },
          'error-callback': () => {
            onTokenRef.current(null);
            onErrorRef.current?.('Не удалось загрузить защиту от ботов. Обновите проверку.');
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
        onTokenRef.current(null);
        onErrorRef.current?.('Не удалось загрузить проверку Cloudflare Turnstile. Проверьте соединение или блокировщик рекламы.');
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch { /* Ignore unmount failure. */ }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, theme]);

  useEffect(() => {
    if (resetKey === 0) return;
    onTokenRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch { /* Ignore reset failure if widget not mounted yet. */ }
    }
  }, [resetKey]);

  return (
    <div className="grid gap-1.5">
      {loading && <p className="secondary text-xs" role="status">Загружаем проверку безопасности…</p>}
      <div ref={containerRef} className="min-h-[65px]" />
    </div>
  );
}
