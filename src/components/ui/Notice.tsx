import { useEffect } from 'react';
import { CircleAlert } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { RatatoskrSigil } from './NorseSigils';

export function Notice() {
  const notice = useApexStore((state) => state.notice);
  const clear = useApexStore((state) => state.clearNotice);

  useEffect(() => {
    if (!notice) return;
    const duration = notice.kind === 'level' ? 6000 : 5000;
    const timer = window.setTimeout(() => clear(notice.id), duration);
    return () => window.clearTimeout(timer);
  }, [notice, clear]);

  return (
    <div className="notice-region" role="status" aria-live="polite">
      {notice && (
        notice.kind === 'xp' || notice.kind === 'level' ? (
          <button
            type="button"
            key={notice.id}
            className="notice xp-notice ratatoskr-notice"
            data-kind={notice.kind}
            onClick={() => clear(notice.id)}
            aria-label={`${notice.text} — нажмите, чтобы скрыть`}
          >
            <span className="ratatoskr-badge" aria-hidden="true">
              <RatatoskrSigil size={18} />
            </span>
            <span className="ratatoskr-copy">
              {notice.kind === 'level' && <span className="ratatoskr-eyebrow">Весть с Иггдрасиля</span>}
              <span>{notice.text}</span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            key={notice.id}
            className="notice"
            onClick={() => clear(notice.id)}
            aria-label={`${notice.text} — нажмите, чтобы скрыть`}
          >
            <CircleAlert size={16} aria-hidden="true" />
            <span>{notice.text}</span>
          </button>
        )
      )}
    </div>
  );
}
