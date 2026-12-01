import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { domAnimation, LazyMotion, m, MotionConfig } from 'framer-motion';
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

const CrownTree = lazy(() => import('./components/skills/CrownTree').then(({ CrownTree }) => ({ default: CrownTree })));
const NidavellirForge = lazy(() => import('./components/forge/NidavellirForge').then(({ NidavellirForge }) => ({ default: NidavellirForge })));
const HabitsEnergyTracker = lazy(() => import('./components/habits/HabitsEnergyTracker').then(({ HabitsEnergyTracker }) => ({ default: HabitsEnergyTracker })));
const DailyTimeline = lazy(() => import('./components/timeline/DailyTimeline').then(({ DailyTimeline }) => ({ default: DailyTimeline })));
const WeeklyReview = lazy(() => import('./components/review/WeeklyReview').then(({ WeeklyReview }) => ({ default: WeeklyReview })));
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
    window.scrollTo(0, 0);
  }, [activeScreen]);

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
        setActiveScreen(screen.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hiddenNavScreens, isCommandPaletteOpen, setCommandPaletteOpen, setActiveScreen]);

  function navigate(screen: ScreenId) {
    if (screen === activeScreen && (screen === 'skills' || screen === 'dashboard')) {
      if (screen === 'skills') setMapVisit((visit) => visit + 1);
      window.scrollTo(0, 0);
    }
    setActiveScreen(screen);
  }

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        <div className="atlas-shell" data-screen={activeScreen} key={scope}>
          <CrownHeader active={activeScreen} onNavigate={navigate} />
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
              <m.div
                key={activeScreen}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
              >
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
              </m.div>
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
