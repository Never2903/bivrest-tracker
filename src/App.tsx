import React, { lazy, startTransition, Suspense, useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion';
import { CommandCenter } from './components/dashboard/CommandCenter';
import { CrownHeader } from './components/layout/CrownHeader';
import { NAV_ITEMS } from './components/layout/navigation';
import { Notice } from './components/ui/Notice';
import { useApexStore } from './store/useApexStore';
import { initNativeAuthBridge, useCloudStatus } from './sync/cloud';
import { parseWebAuthRequest } from './sync/webAuth';
import type { ScreenId } from './types/apex';
import { initNativePlatform, syncScheduledNotifications, useNotificationStore } from './utils/notifications';
import { applyPwaUpdate, dismissPwaUpdate, usePwaUpdate } from './utils/pwa';
import { useTheme } from './utils/theme';

const loadCrownTree = () => import('./components/skills/CrownTree');
const loadNidavellirForge = () => import('./components/forge/NidavellirForge');
const loadHabitsEnergyTracker = () => import('./components/habits/HabitsEnergyTracker');
const loadDailyTimeline = () => import('./components/timeline/DailyTimeline');
const loadWeeklyReview = () => import('./components/review/WeeklyReview');

const SCREEN_PRELOADERS: Partial<Record<ScreenId, () => Promise<unknown>>> = {
  skills: loadCrownTree,
  forge: loadNidavellirForge,
  habits: loadHabitsEnergyTracker,
  timeline: loadDailyTimeline,
  review: loadWeeklyReview,
};

const preloadedScreens = new Set<ScreenId>();

function preloadScreen(screen: ScreenId) {
  if (preloadedScreens.has(screen)) return;
  const loader = SCREEN_PRELOADERS[screen];
  if (!loader) return;
  preloadedScreens.add(screen);
  void loader().catch(() => {
    preloadedScreens.delete(screen);
  });
}

const CrownTree = lazy(() => loadCrownTree().then(({ CrownTree }) => ({ default: CrownTree })));
const NidavellirForge = lazy(() => loadNidavellirForge().then(({ NidavellirForge }) => ({ default: NidavellirForge })));
const HabitsEnergyTracker = lazy(() => loadHabitsEnergyTracker().then(({ HabitsEnergyTracker }) => ({ default: HabitsEnergyTracker })));
const DailyTimeline = lazy(() => loadDailyTimeline().then(({ DailyTimeline }) => ({ default: DailyTimeline })));
const WeeklyReview = lazy(() => loadWeeklyReview().then(({ WeeklyReview }) => ({ default: WeeklyReview })));
const CommandPalette = lazy(() => import('./components/layout/CommandPalette').then(({ CommandPalette }) => ({ default: CommandPalette })));
const SettingsModal = lazy(() => import('./components/layout/SettingsModal').then(({ SettingsModal }) => ({ default: SettingsModal })));
const FocusTimerOverlay = lazy(() => import('./components/timeline/FocusTimerOverlay').then(({ FocusTimerOverlay }) => ({ default: FocusTimerOverlay })));
const AssistantDialog = lazy(() => import('./components/layout/AssistantDialog').then(({ AssistantDialog }) => ({ default: AssistantDialog })));
const CrownGuideModal = lazy(() => import('./components/layout/CrownGuideModal').then(({ CrownGuideModal }) => ({ default: CrownGuideModal })));
const WebAuthHandoffModal = lazy(() => import('./components/layout/WebAuthHandoffModal').then(({ WebAuthHandoffModal }) => ({ default: WebAuthHandoffModal })));

export const App: React.FC = () => {
  const activeScreen = useApexStore((s) => s.activeScreen);
  const setActiveScreen = useApexStore((s) => s.setActiveScreen);
  const hiddenNavScreens = useApexStore((s) => s.hiddenNavScreens);
  const isCommandPaletteOpen = useApexStore((s) => s.isCommandPaletteOpen);
  const setCommandPaletteOpen = useApexStore((s) => s.setCommandPaletteOpen);
  const isSettingsOpen = useApexStore((s) => s.isSettingsOpen);
  const isGuideOpen = useApexStore((s) => s.guideStep !== null);
  const openGuide = useApexStore((s) => s.openGuide);
  const hasActiveFocusTask = useApexStore((s) => Boolean(s.activeFocusTaskId));
  const hasActiveRestSession = useApexStore((s) => Boolean(s.activeRestSession));
  const isAssistantOpen = useApexStore((s) => Boolean(s.assistant));
  const theme = useApexStore((state) => state.theme);
  const tasks = useApexStore((state) => state.tasks);
  const forgePlans = useApexStore((state) => state.forgePlans);
  const notificationPrefs = useNotificationStore((state) => state.prefs);
  const notificationPermission = useNotificationStore((state) => state.permission);
  const { phase, scope, canEdit } = useCloudStatus();
  const { updateAvailable, dismissed } = usePwaUpdate();
  const [visualScreen, setVisualScreen] = useState<ScreenId>(activeScreen);
  const [mapVisit, setMapVisit] = useState(0);
  const [paletteMounted, setPaletteMounted] = useState(isCommandPaletteOpen);
  const [hasPendingFocusSession] = useState(() => {
    try {
      return Boolean(localStorage.getItem('crown-focus-session'));
    } catch {
      return false;
    }
  });
  const [webAuthState, setWebAuthState] = useState<string | null>(() => {
    if (Capacitor.isNativePlatform()) return null;
    return parseWebAuthRequest(window.location.search)?.state ?? null;
  });
  useTheme(theme);

  const closeWebAuthHandoff = useCallback(() => {
    setWebAuthState(null);
    try {
      const currentUrl = new URL(window.location.href);
      currentUrl.searchParams.delete('app_auth');
      currentUrl.searchParams.delete('state');
      window.history.replaceState({}, '', `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);
    } catch { /* Ignore history errors in restricted contexts. */ }
  }, []);

  useEffect(() => {
    if (isCommandPaletteOpen) setPaletteMounted(true);
  }, [isCommandPaletteOpen]);

  useEffect(() => {
    initNativePlatform(setActiveScreen);
    initNativeAuthBridge();
  }, [setActiveScreen]);

  useEffect(() => {
    if (!canEdit) return;
    const timer = window.setTimeout(() => {
      void syncScheduledNotifications(tasks, forgePlans);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [canEdit, forgePlans, notificationPermission, notificationPrefs, tasks]);

  useEffect(() => {
    if (!canEdit) return;
    try {
      if (localStorage.getItem('crown-codex-seen') !== '1') openGuide(0);
    } catch { /* Ignore storage errors in restricted contexts. */ }
  }, [canEdit, openGuide]);

  useEffect(() => {
    function openLinkedScreen() {
      if (window.location.hash === '#gjallarhorn' || window.location.hash === '#fetters') setActiveScreen('habits');
      if (window.location.hash === '#bivrest-tracker') setActiveScreen('dashboard');
      if (window.location.hash === '#nidavellir') setActiveScreen('forge');
    }
    openLinkedScreen();
    window.addEventListener('hashchange', openLinkedScreen);
    return () => window.removeEventListener('hashchange', openLinkedScreen);
  }, [setActiveScreen]);

  useEffect(() => {
    setVisualScreen(activeScreen);
    window.scrollTo(0, 0);
  }, [activeScreen]);

  useEffect(() => {
    if (!canEdit) return;
    const targets = NAV_ITEMS
      .map((item) => item.id)
      .filter((id) => id !== 'dashboard' && id !== activeScreen && !hiddenNavScreens.includes(id));
    if (!targets.length) return;

    const childTimers: number[] = [];
    let cancelled = false;

    const scheduleWarmup = () => {
      if (cancelled) return;
      targets.forEach((screen, index) => {
        const timer = window.setTimeout(() => {
          if (!cancelled) preloadScreen(screen);
        }, index * 120);
        childTimers.push(timer);
      });
    };

    let startTimeout: number | undefined;
    let idleId: number | undefined;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(scheduleWarmup, { timeout: 1500 });
    } else {
      startTimeout = window.setTimeout(scheduleWarmup, 450);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (startTimeout !== undefined) window.clearTimeout(startTimeout);
      for (const timer of childTimers) window.clearTimeout(timer);
    };
  }, [activeScreen, canEdit, hiddenNavScreens]);

  // Global keyboard shortcuts: Cmd/Ctrl + K (works on any layout via e.code === 'KeyK') and 1..5
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open], [data-codex-tour]')) return;
      if ((e.metaKey || e.ctrlKey) && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen(!isCommandPaletteOpen);
        return;
      }

      // Numeric quick screen switchers 1..5 when not typing in an input/textarea
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      const screen = NAV_ITEMS.find((item) => item.shortcut === e.key);
      if (screen && (screen.id === 'dashboard' || !hiddenNavScreens.includes(screen.id))) {
        preloadScreen(screen.id);
        setVisualScreen(screen.id);
        startTransition(() => {
          setActiveScreen(screen.id);
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hiddenNavScreens, isCommandPaletteOpen, setCommandPaletteOpen, setActiveScreen]);

  function navigate(screen: ScreenId) {
    preloadScreen(screen);
    if (screen === activeScreen && (screen === 'skills' || screen === 'dashboard')) {
      if (screen === 'skills') setMapVisit((visit) => visit + 1);
      window.scrollTo(0, 0);
    }
    setVisualScreen(screen);
    startTransition(() => {
      setActiveScreen(screen);
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        <div className="atlas-shell" data-screen={activeScreen} key={scope}>
          <CrownHeader active={visualScreen} onNavigate={navigate} onPreload={preloadScreen} />
          {updateAvailable && !dismissed && (
            <aside className="atlas-content pb-0">
              <div className="inset flex flex-wrap items-center justify-between gap-2 p-3" role="status">
                <p className="text-sm">Доступна новая версия Кроны.</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="action action-small action-quiet" onClick={dismissPwaUpdate}>Позже</button>
                  <button type="button" className="action action-small action-primary" onClick={applyPwaUpdate}>Обновить</button>
                </div>
              </div>
            </aside>
          )}
          {canEdit && phase === 'conflict' && <aside className="atlas-content">
            <div className="inset flex flex-wrap items-center justify-between gap-2 p-3" role="status">
              <p className="text-sm">Записи изменились на другом устройстве. Откройте настройки, чтобы выбрать версию.</p>
              <button type="button" className="action action-small" onClick={() => useApexStore.getState().setSettingsOpen(true)}>К синхронизации</button>
            </div>
          </aside>}
          {!canEdit ? (
            <main className="atlas-content" id="workspace-content" tabIndex={-1}>
              <section className="inset grid justify-items-start gap-3 p-5">
                <h1 className="section-title">{phase === 'checking' || phase === 'loading' ? 'Загружаем записи' : phase === 'setup' ? 'Подключите свои записи' : 'Облачные записи пока недоступны'}</h1>
                {phase !== 'checking' && <button type="button" className="action" onClick={() => useApexStore.getState().setSettingsOpen(true)}>Открыть синхронизацию</button>}
              </section>
            </main>
          ) : activeScreen === 'skills' ? (
            <Suspense fallback={<main className="atlas-content" id="workspace-content" tabIndex={-1}><p role="status" className="secondary text-sm">Открываем карту…</p></main>}>
              <CrownTree key={mapVisit} />
            </Suspense>
          ) : (
            <main className="atlas-content" id="workspace-content" tabIndex={-1}>
              <div key={activeScreen} className="atlas-screen-enter">
                {activeScreen === 'dashboard' && <CommandCenter />}
                {activeScreen === 'forge' && (
                  <Suspense fallback={<p role="status" className="secondary text-sm">Растапливаем горн Нидавеллира…</p>}>
                    <NidavellirForge />
                  </Suspense>
                )}
                {activeScreen === 'timeline' && (
                  <Suspense fallback={<p role="status" className="secondary text-sm">Открываем расписание…</p>}>
                    <DailyTimeline />
                  </Suspense>
                )}
                {activeScreen === 'habits' && (
                  <Suspense fallback={<p role="status" className="secondary text-sm">Открываем привычки…</p>}>
                    <HabitsEnergyTracker />
                  </Suspense>
                )}
                {activeScreen === 'review' && (
                  <Suspense fallback={<p role="status" className="secondary text-sm">Открываем обзор…</p>}>
                    <WeeklyReview />
                  </Suspense>
                )}
              </div>
            </main>
          )}
        </div>
        <Suspense fallback={null}>
          {paletteMounted && <CommandPalette />}
          {isSettingsOpen && <SettingsModal />}
          {(hasActiveFocusTask || hasActiveRestSession || (canEdit && hasPendingFocusSession)) && <FocusTimerOverlay />}
          {isAssistantOpen && <AssistantDialog />}
          {isGuideOpen && <CrownGuideModal />}
          {webAuthState && <WebAuthHandoffModal authState={webAuthState} onClose={closeWebAuthHandoff} />}
        </Suspense>
        <Notice />
      </LazyMotion>
    </MotionConfig>
  );
};

export default App;
