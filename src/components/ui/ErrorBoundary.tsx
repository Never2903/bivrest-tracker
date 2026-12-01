import { Component, type ErrorInfo, type ReactNode } from 'react';
import { STORAGE_KEY } from '../../store/persistence';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

function downloadEmergencyBackup() {
  const dump: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    source: 'crown-emergency-recovery',
  };

  try {
    const localRaw = window.localStorage.getItem(STORAGE_KEY);
    if (localRaw) {
      dump.device = JSON.parse(localRaw) as unknown;
    }
    const cloudEntries: Record<string, unknown> = {};
    for (let idx = 0; idx < window.localStorage.length; idx += 1) {
      const key = window.localStorage.key(idx);
      if (!key || !key.startsWith('crown-cloud:')) continue;
      const value = window.localStorage.getItem(key);
      if (!value) continue;
      try {
        cloudEntries[key] = JSON.parse(value) as unknown;
      } catch {
        cloudEntries[key] = value;
      }
    }
    if (Object.keys(cloudEntries).length > 0) {
      dump.cloud = cloudEntries;
    }
  } catch {
    dump.storageReadError = true;
  }

  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `crown-emergency-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Крона перехватила ошибку рендера:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main
        role="alert"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          background: 'var(--canvas, #050c15)',
          color: 'var(--text, #f3f5fa)',
          fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
        }}
      >
        <section
          style={{
            width: 'min(34rem, 100%)',
            padding: '28px',
            borderRadius: '18px',
            border: '1px solid var(--control, #9ebad64d)',
            background: 'var(--surface, #0b1724)',
            display: 'grid',
            gap: '14px',
          }}
        >
          <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--atlas-gold, #f8d6a5)' }}>
            Аварийное восстановление
          </p>
          <h1 style={{ margin: 0, fontSize: '24px', lineHeight: 1.2 }}>
            Крона временно сбилась с курса
          </h1>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--muted, #bcc9da)' }}>
            Произошла неожиданная ошибка интерфейса, но ваши локальные записи в браузере не затронуты.
            Вы можете перезагрузить страницу или сначала скачать аварийную копию данных.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: '44px',
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid #ffe3af',
                background: 'linear-gradient(174deg, #ffe3af, #e4b576)',
                color: '#211408',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Перезагрузить страницу
            </button>
            <button
              type="button"
              onClick={downloadEmergencyBackup}
              style={{
                minHeight: '44px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: '1px solid var(--control, #9ebad64d)',
                background: 'var(--inset, #08131e)',
                color: 'var(--text, #f3f5fa)',
                fontWeight: 550,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Скачать аварийную копию JSON
            </button>
          </div>
          {this.state.error.message && (
            <details style={{ marginTop: '4px', fontSize: '12px', color: 'var(--subtle, #99aec5)' }}>
              <summary style={{ cursor: 'pointer' }}>Техническая деталь</summary>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: '8px' }}>
                {this.state.error.message}
              </pre>
            </details>
          )}
        </section>
      </main>
    );
  }
}
