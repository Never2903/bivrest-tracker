import { Capacitor } from '@capacitor/core';
import { create } from 'zustand';

interface PwaUpdateState {
  updateAvailable: boolean;
  dismissed: boolean;
}

export const usePwaUpdate = create<PwaUpdateState>(() => ({
  updateAvailable: false,
  dismissed: false,
}));

let waitingWorker: ServiceWorker | null = null;
let initialized = false;
let refreshing = false;

function markWaiting(worker: ServiceWorker | null) {
  if (!worker) return;
  waitingWorker = worker;
  usePwaUpdate.setState({ updateAvailable: true, dismissed: false });
}

export function registerPwaUpdater() {
  if (initialized || Capacitor.isNativePlatform() || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  initialized = true;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((registration) => {
        if (registration.waiting) {
          markWaiting(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              markWaiting(installing);
            }
          });
        });

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  });
}

export function applyPwaUpdate() {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    return;
  }
  window.location.reload();
}

export function dismissPwaUpdate() {
  usePwaUpdate.setState({ dismissed: true });
}
