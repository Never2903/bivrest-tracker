import { useEffect, useLayoutEffect, useState } from 'react';
import type { Theme } from '../types/apex';

export function useTheme(theme: Theme) {
  const [systemLight, setSystemLight] = useState(() => window.matchMedia('(prefers-color-scheme: light)').matches);
  const resolved = theme === 'system' ? (systemLight ? 'light' : 'dark') : theme;

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const change = () => setSystemLight(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);
}
