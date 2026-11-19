import { useEffect } from 'react';
import { CircleAlert, Sparkles, Trophy } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';

export function Notice() {
  const notice = useApexStore((state) => state.notice);
  const clear = useApexStore((state) => state.clearNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => clear(notice.id), 5000);
    return () => window.clearTimeout(timer);
  }, [notice, clear]);

  return <div className="notice-region" role="status">{notice && (
    <span key={notice.id} className={`notice ${notice.kind !== 'message' ? 'xp-notice' : ''}`}>
      {notice.kind === 'level' ? <Trophy size={16} className="identity-text" aria-hidden="true" /> : notice.kind === 'xp' ? <Sparkles size={16} className="brand-text" aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
      {notice.text}
    </span>
  )}</div>;
}
