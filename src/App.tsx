import React, { lazy, Suspense, useEffect, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { CommandCenter } from './components/dashboard/CommandCenter';
import { CommandPalette } from './components/layout/CommandPalette';
import { SettingsModal } from './components/layout/SettingsModal';
import { AssistantDialog } from './components/layout/AssistantDialog';
import { CrownHeader } from './components/layout/CrownHeader';
import { NAV_ITEMS } from './components/layout/navigation';
import { WeeklyReview } from './components/review/WeeklyReview';
import { DailyTimeline } from './components/timeline/DailyTimeline';
import { FocusTimerOverlay } from './components/timeline/FocusTimerOverlay';
import { Notice } from './components/ui/Notice';
import { useApexStore } from './store/useApexStore';
import { useCloudStatus } from './sync/cloud';
import type { ScreenId } from './types/apex';
import { useTheme } from './utils/theme';
import './components/skills/crown.css';

const CrownTree = lazy(() => import('./components/skills/CrownTree').then(({ CrownTree }) => ({ default: CrownTree })));
const HabitsEnergyTracker = lazy(() => import('./components/habits/HabitsEnergyTracker').then(({ HabitsEnergyTracker }) => ({ default: HabitsEnergyTracker })));

export const App: React.FC = () => {
  const activeScreen = useApexStore((s) => s.activeScreen);
  const setActiveScreen = useApexStore((s) => s.setActiveScreen);
  const isCommandPaletteOpen = useApexStore((s) => s.isCommandPaletteOpen);
  const setCommandPaletteOpen = useApexStore((s) => s.setCommandPaletteOpen);
  const theme = useApexStore((state) => state.theme);
  const { phase, scope, canEdit } = useCloudStatus();
  const [mapVisit, setMapVisit] = useState(0);
  useTheme(theme);

  useEffect(() => {
    function openLinkedScreen() {
      if (window.location.hash === '#gjallarhorn') setActiveScreen('habits');
      if (window.location.hash === '#bivrest-tracker') setActiveScreen('dashboard');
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
      if (document.querySelector('dialog[open]')) return;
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
      if (screen) setActiveScreen(screen.id);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCommandPaletteOpen, setCommandPaletteOpen, setActiveScreen]);

  function navigate(screen: ScreenId) {
    if (screen === activeScreen && (screen === 'skills' || screen === 'dashboard')) {
      if (screen === 'skills') setMapVisit((visit) => visit + 1);
      window.scrollTo(0, 0);
    }
    setActiveScreen(screen);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="atlas-shell" data-screen={activeScreen} key={scope}>
        <CrownHeader active={activeScreen} onNavigate={navigate} />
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
            <motion.div
              key={activeScreen}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeScreen === 'dashboard' && <CommandCenter />}
              {activeScreen === 'timeline' && <DailyTimeline />}
              {activeScreen === 'habits' && (
                <Suspense fallback={<p role="status" className="secondary text-sm">Открываем привычки…</p>}>
                  <HabitsEnergyTracker />
                </Suspense>
              )}
              {activeScreen === 'review' && <WeeklyReview />}
            </motion.div>
          </main>
        )}
      </div>
      <CommandPalette />
      <SettingsModal />
      <FocusTimerOverlay />
      <AssistantDialog />
      <Notice />
    </MotionConfig>
  );
};

export default App;
