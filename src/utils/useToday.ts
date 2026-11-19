import { useEffect, useState } from 'react';
import { getTodayISO } from './date';

export function useToday() {
  const [today, setToday] = useState(getTodayISO);
  useEffect(() => {
    const refresh = () => setToday(getTodayISO());
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}
