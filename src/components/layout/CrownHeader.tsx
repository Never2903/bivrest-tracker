import type { CSSProperties } from 'react';
import { BookOpen, Search, Settings2 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { useCloudStatus } from '../../sync/cloud';
import type { ScreenId } from '../../types/apex';
import { MimirWellSigil } from '../ui/NorseSigils';
import { NAV_ITEMS } from './navigation';

interface CrownHeaderProps {
  active: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onPreload?: (screen: ScreenId) => void;
}

const syncHints: Record<string, string> = {
  synced: 'Синхронизировано',
  syncing: 'Синхронизация…',
  pending: 'Ожидают отправки',
  loading: 'Загрузка из облака…',
  setup: 'Ожидает настройки облака',
  offline: 'Нет связи с облаком',
  error: 'Ошибка синхронизации',
  conflict: 'Конфликт версий',
};

export function CrownHeader({ active, onNavigate, onPreload }: CrownHeaderProps) {
  const openCommands = useApexStore((state) => state.setCommandPaletteOpen);
  const openSettings = useApexStore((state) => state.setSettingsOpen);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const openGuide = useApexStore((state) => state.openGuide);
  const demo = useApexStore((state) => state.isDemo);
  const hiddenNavScreens = useApexStore((state) => state.hiddenNavScreens);
  const visibleNavItems = NAV_ITEMS.filter((item) => item.id === 'dashboard' || !hiddenNavScreens.includes(item.id));
  const { phase } = useCloudStatus();
  const showCloudDot = phase !== 'disabled' && phase !== 'signedOut' && phase !== 'checking';
  const settingsTitle = showCloudDot && syncHints[phase]
    ? `Настройки и данные · ${syncHints[phase]}`
    : 'Настройки и данные';

  return (
    <header className="atlas-header">
      <a className="atlas-skip" href="#workspace-content">К содержимому</a>
      <div className="atlas-header-inner">
        <button type="button" className="atlas-brand" onClick={() => onNavigate('dashboard')} aria-label="Crona — сегодня">
          <img className="atlas-brand-icon" src={`${import.meta.env.BASE_URL}crown/icon-192.png`} alt="" />
          <span><strong>Crona</strong><small>Личный атлас</small></span>
        </button>
        <nav
          className="atlas-nav"
          aria-label="Основные разделы"
          data-nav-count={visibleNavItems.length}
          style={{ '--nav-count': visibleNavItems.length } as CSSProperties}
        >
          {visibleNavItems.map(({ id, title, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={id === active ? 'page' : undefined}
              onPointerDown={() => onPreload?.(id)}
              onFocus={() => onPreload?.(id)}
              onClick={() => onNavigate(id)}
            >
              <Icon size={19} strokeWidth={1.65} aria-hidden="true" />
              <span>{title}</span>
            </button>
          ))}
        </nav>
        <div className="atlas-header-actions">
          {demo && <span className="atlas-demo badge" title="Демонстрационные данные">Демо</span>}
          <button type="button" className="atlas-guide action" aria-label="Кодекс Crona — гайд и легенды" title="Кодекс Crona · гайд по интерфейсу и легендам" onClick={() => openGuide(0)}>
            <BookOpen size={16} aria-hidden="true" /><span>Гайд</span>
          </button>
          <button type="button" className="atlas-assistant action action-violet" aria-label="Источник Мимира — ИИ-помощник" title="Источник Мимира · ИИ-помощник" onClick={() => openAssistant()}>
            <MimirWellSigil size={17} /><span>ИИ</span>
          </button>
          <button type="button" className="atlas-command action" aria-label="Поиск и команды" title="Поиск и команды · Ctrl K" onClick={() => openCommands(true)}>
            <Search size={16} aria-hidden="true" /><kbd aria-hidden="true">Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="action-icon atlas-settings-btn"
            aria-label={settingsTitle}
            title={settingsTitle}
            onClick={() => openSettings(true)}
          >
            <Settings2 size={18} strokeWidth={1.7} aria-hidden="true" />
            {showCloudDot && <span className="atlas-cloud-dot" data-phase={phase} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
