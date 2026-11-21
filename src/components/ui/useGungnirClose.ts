import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export const gungnirExitMs = 240;

export function useGungnirClose(animated = true) {
  const reducedMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const closing = useRef(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function finish(callback: () => void) {
    if (closing.current) return;
    closing.current = true;
    if (!animated || reducedMotion) {
      callback();
      return;
    }
    setLeaving(true);
    timer.current = window.setTimeout(callback, gungnirExitMs);
  }

  return { closing, leaving, finish };
}
