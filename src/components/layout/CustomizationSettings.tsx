import { Check, LayoutGrid, Monitor } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { ScreenId, Theme } from '../../types/apex';
import { NAV_ITEMS } from './navigation';

const themes = [
  { value: 'dark', label: 'Звёздная ночь', mode: 'Тёмная тема', description: 'Чернильно-синее небо и тёплое золото' },
  { value: 'light', label: 'Северный пергамент', mode: 'Светлая тема', description: 'Слоновая кость, чернила и бронза' },
  { value: 'glass', label: 'Полярное сияние', mode: 'Тёмная тема', description: 'Бирюза и глубокое стекло' },
] satisfies { value: Theme; label: string; mode: string; description: string }[];

const NAV_PRESETS: { id: string; label: string; hidden: ScreenId[] }[] = [
  { id: 'all', label: 'Все (6)', hidden: [] },
  { id: 'core', label: 'Основные (4)', hidden: ['forge', 'review'] },
  { id: 'minimal', label: 'Минимум (3)', hidden: ['skills', 'forge', 'review'] },
];

function sameHiddenSet(a: ScreenId[], b: ScreenId[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export function CustomizationSettings() {
  const hiddenNavScreens = useApexStore((state) => state.hiddenNavScreens);
  const setHiddenNavScreens = useApexStore((state) => state.setHiddenNavScreens);
  const toggleNavScreenVisibility = useApexStore((state) => state.toggleNavScreenVisibility);
  const theme = useApexStore((state) => state.theme);
  const setTheme = useApexStore((state) => state.setTheme);

  const visibleItems = NAV_ITEMS.filter(
    (item) => item.id === 'dashboard' || !hiddenNavScreens.includes(item.id),
  );

  return (
    <div className="grid gap-5">
      <section aria-labelledby="nav-customization-title" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="section-title flex items-center gap-2" id="nav-customization-title">
            <LayoutGrid size={17} aria-hidden="true" /> Вкладки навигации
          </h3>
          <span className="badge">Показано: {visibleItems.length} из {NAV_ITEMS.length}</span>
        </div>
        <p className="secondary text-xs">
          Скройте редкие разделы с нижней панели и верхней шапки. Они по-прежнему доступны через поиск (<code className="text-[var(--text)]">Ctrl K</code>).
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Быстрые наборы вкладок">
          {NAV_PRESETS.map((preset) => {
            const active = sameHiddenSet(hiddenNavScreens, preset.hidden);
            return (
              <button
                key={preset.id}
                type="button"
                className={`action action-small ${active ? 'action-violet' : 'action-quiet'}`}
                aria-pressed={active}
                onClick={() => setHiddenNavScreens(preset.hidden)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="inset grid gap-1.5 p-2.5">
          <span className="eyebrow">Предпросмотр нижней панели</span>
          <div
            className="grid gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--rail)] p-1"
            style={{ gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))` }}
          >
            {visibleItems.map(({ id, title, icon: Icon }) => (
              <div
                key={id}
                className={`grid justify-items-center gap-0.5 rounded-[8px] px-1 py-1.5 text-[10px] font-medium ${
                  id === 'dashboard' ? 'bg-[var(--brand-fill)] text-[var(--atlas-gold)]' : 'text-[var(--muted)]'
                }`}
              >
                <Icon size={15} strokeWidth={1.65} aria-hidden="true" />
                <span className="max-w-full truncate">{title}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-2">
          {NAV_ITEMS.map(({ id, title, label, icon: Icon }) => {
            const isDashboard = id === 'dashboard';
            const checked = isDashboard || !hiddenNavScreens.includes(id);
            return (
              <label
                key={id}
                className={`inset flex items-center justify-between gap-3 p-3 text-sm ${
                  isDashboard ? 'cursor-default opacity-80' : 'cursor-pointer'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon size={17} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="row-title block truncate">{title}</span>
                    <span className="secondary block truncate text-xs">{label}</span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {isDashboard && <span className="badge">Главная · всегда</span>}
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--text)]"
                    checked={checked}
                    disabled={isDashboard}
                    onChange={() => toggleNavScreenVisibility(id)}
                  />
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="theme-title" className="quiet-border border-t pt-4">
        <h3 className="section-title mb-2" id="theme-title">Оформление</h3>
        <p className="secondary mb-3 text-xs">Тема не меняет ваши записи. Иггдрасиль остаётся ночной картой в любом оформлении.</p>
        <div className="grid gap-2" role="group" aria-label="Тема интерфейса">
          {themes.map(({ value, label, mode, description }) => (
            <button
              type="button"
              key={value}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
              className="theme-option flex items-center gap-3 p-2.5"
            >
              <span className="theme-swatch shrink-0" data-preset={value} aria-hidden="true"><span /><span /><span /></span>
              <span className="min-w-0 flex-1">
                <span className="eyebrow block">{mode}</span>
                <span className="row-title block">{label}</span>
                <span className="secondary mt-0.5 block text-[11px]">{description}</span>
              </span>
              {theme === value && <Check className="brand-text shrink-0" size={17} aria-hidden="true" />}
            </button>
          ))}
          <button
            type="button"
            className={`action action-small justify-self-start ${theme === 'system' ? 'action-violet' : 'action-quiet'}`}
            aria-pressed={theme === 'system'}
            onClick={() => setTheme('system')}
          >
            <Monitor size={15} aria-hidden="true" /> Как в системе
          </button>
        </div>
      </section>
    </div>
  );
}
