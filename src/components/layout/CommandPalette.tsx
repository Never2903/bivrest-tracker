import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowUpRight, BookOpen, CheckSquare, Flame, GitBranch, Hammer, Play, Plus, Search, Settings2, Wind } from 'lucide-react';
import { buildCrownWorlds } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import { CreateTaskModal } from '../timeline/CreateTaskModal';
import { Dialog } from '../ui/Dialog';
import { MimirWellSigil } from '../ui/NorseSigils';
import { NAV_ITEMS } from './navigation';

interface PaletteAction {
  key: string;
  icon: (props: { size?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) => ReactNode;
  label: string;
  subtitle?: string;
  hint: string;
  isShortcut?: boolean;
  action: () => void;
  focusAction?: () => void;
}

export function CommandPalette() {
  const open = useApexStore((state) => state.isCommandPaletteOpen);
  const setOpen = useApexStore((state) => state.setCommandPaletteOpen);
  const [creating, setCreating] = useState(false);
  return (
    <>
      {open && <CommandSearch onClose={() => setOpen(false)} onCreate={() => { setOpen(false); setCreating(true); }} />}
      {creating && <CreateTaskModal onClose={() => setCreating(false)} />}
    </>
  );
}

function CommandSearch({ onClose, onCreate }: { onClose: () => void; onCreate: () => void }) {
  const navigate = useApexStore((state) => state.setActiveScreen);
  const openSettings = useApexStore((state) => state.setSettingsOpen);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const openGuide = useApexStore((state) => state.openGuide);
  const setActiveFocusTask = useApexStore((state) => state.setActiveFocusTask);
  const openRestTimer = useApexStore((state) => state.openRestTimer);
  const focusCrownNode = useApexStore((state) => state.focusCrownNode);
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const skills = useApexStore((state) => state.skills);
  const forgePlans = useApexStore((state) => state.forgePlans);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);

  const worlds = useMemo(() => buildCrownWorlds(skills, crownLayout), [skills, crownLayout]);
  const trimmed = query.trim().toLowerCase();

  const actions = useMemo(() => {
    const base: Array<PaletteAction & { search: string }> = [
      ...NAV_ITEMS.map(({ id, icon, title, label, shortcut }) => ({
        key: `nav-${id}`, icon, label, search: `${label} ${title}`, hint: shortcut, isShortcut: true,
        action: () => { onClose(); navigate(id); },
      })),
      { key: 'add', icon: Plus, label: 'Новая задача', search: 'Новая задача создать блок', hint: trimmed ? 'Действие' : '', action: onCreate },
      { key: 'rest-nsdr', icon: Wind, label: 'Отдых и NSDR', subtitle: 'Восстановление и дыхание · 2–20 мин', search: 'отдых перерыв nsdr сон дыхание вздох перезагрузка таймер помодоро', hint: trimmed ? 'Действие' : '', action: () => { onClose(); openRestTimer('nsdr', 10); } },
      { key: 'assistant', icon: MimirWellSigil, label: 'ИИ-помощник', subtitle: 'Источник Мимира · советник атласа', search: 'ИИ-помощник мимир источник советник чат gpt', hint: trimmed ? 'Действие' : '', action: () => { onClose(); openAssistant(); } },
      { key: 'guide', icon: BookOpen, label: 'Кодекс Кроны и легенды', subtitle: 'Гайд по интерфейсу, Иггдрасилю и Оковам', search: 'кодекс гайд руководство обучение легенда фенрир глейпнир иггдрасиль', hint: trimmed ? 'Действие' : '', action: () => { onClose(); openGuide(0); } },
      { key: 'settings', icon: Settings2, label: 'Настройки', search: 'Настройки тема облако бэкап', hint: trimmed ? 'Действие' : '', action: () => { onClose(); openSettings(true); } },
    ];

    if (!trimmed) return base;

    const matchedBase = base.filter((item) => item.search.toLowerCase().includes(trimmed));

    const matchedTasks: PaletteAction[] = tasks
      .filter((task) => !task.isCompleted && task.title.toLowerCase().includes(trimmed))
      .map((task) => ({
        key: `task-${task.id}`,
        icon: CheckSquare,
        label: task.title,
        subtitle: task.startTime ? `${task.date} · ${task.startTime}` : task.placement === 'backlog' ? 'На потом' : task.date,
        hint: 'Задача',
        action: () => { onClose(); navigate('timeline'); },
        focusAction: () => { onClose(); setActiveFocusTask(task.id); },
      }));

    const matchedSkills: PaletteAction[] = worlds.flatMap((world) =>
      world.branches.flatMap((branch) =>
        branch.leaves
          .filter((leaf) => `${leaf.title} ${branch.title} ${world.title}`.toLowerCase().includes(trimmed))
          .map((leaf) => ({
            key: `leaf-${leaf.id}`,
            icon: GitBranch,
            label: leaf.title,
            subtitle: `${world.title} · ${branch.title}`,
            hint: 'Навык',
            action: () => { onClose(); focusCrownNode({ worldId: world.id, branchId: branch.id, leafId: leaf.id }); },
          })),
      ),
    );

    const matchedHabits: PaletteAction[] = habits
      .filter((habit) => habit.title.toLowerCase().includes(trimmed))
      .map((habit) => ({
        key: `habit-${habit.id}`,
        icon: Flame,
        label: habit.title,
        subtitle: habit.plan?.twoMinuteVersion,
        hint: 'Привычка',
        action: () => { onClose(); navigate('habits'); },
      }));

    const matchedForge: PaletteAction[] = forgePlans
      .filter((plan) => !plan.archived)
      .flatMap((plan) => [
        ...plan.stages.flatMap((stage) =>
          stage.steps
            .filter((step) => `${step.title} ${stage.title} ${plan.title}`.toLowerCase().includes(trimmed))
            .map((step) => ({
              key: `forge-step-${step.id}`,
              icon: Hammer,
              label: step.title,
              subtitle: `${plan.title} · ${stage.title}`,
              hint: 'Кузница',
              action: () => { onClose(); navigate('forge'); },
            })),
        ),
        ...plan.resources
          .filter((res) => `${res.title} ${res.direction}`.toLowerCase().includes(trimmed))
          .map((res) => ({
            key: `forge-res-${res.id}`,
            icon: BookOpen,
            label: res.title,
            subtitle: `${plan.title} · ${res.direction}`,
            hint: 'Ресурс',
            action: () => { onClose(); navigate('forge'); },
          })),
      ]);

    return [...matchedBase, ...matchedTasks, ...matchedForge, ...matchedSkills, ...matchedHabits].slice(0, 12);
  }, [focusCrownNode, forgePlans, habits, navigate, onClose, onCreate, openAssistant, openGuide, openRestTimer, openSettings, setActiveFocusTask, tasks, trimmed, worlds]);

  const activeIndex = Math.min(selected, Math.max(0, actions.length - 1));

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') { event.preventDefault(); actions[activeIndex]?.action(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (actions.length) setSelected((current) => (current + (event.key === 'ArrowDown' ? 1 : actions.length - 1)) % actions.length);
    }
  }

  return (
    <Dialog title="Поиск и команды" onClose={onClose}>
      <label className="field mb-3">
        <span className="sr-only">Найти раздел, задачу, навык или привычку</span>
        <span className="relative block">
          <Search className="subtle absolute left-3 top-3.5" size={15} aria-hidden="true" />
          <input
            className="control pl-9"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setSelected(0); }}
            onKeyDown={handleKey}
            placeholder="Раздел, задача, навык или привычка"
            data-initial-focus
          />
        </span>
      </label>
      <ul className="grid max-h-[55vh] gap-1 overflow-y-auto">
        {actions.map(({ key, icon: Icon, label, subtitle, hint, isShortcut, action, focusAction }, index) => (
          <li key={key} className="flex items-center gap-1">
            <button
              type="button"
              className={`nav-item min-h-[44px] flex-1 ${index === activeIndex ? 'bg-[var(--hover)] text-[var(--text)]' : ''}`}
              onClick={action}
            >
              <Icon size={16} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate">{label}</span>
                {subtitle && <span className="secondary block truncate text-[11px]">{subtitle}</span>}
              </span>
              {hint ? (
                isShortcut ? <kbd className="subtle">{hint}</kbd> : <span className="secondary shrink-0 text-[11px]">{hint}</span>
              ) : (
                <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
              )}
            </button>
            {focusAction && (
              <button
                type="button"
                className="action-icon action-quiet shrink-0"
                onClick={focusAction}
                aria-label={`Запустить фокус: ${label}`}
                title="Запустить фокус-таймер"
              >
                <Play size={15} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!actions.length && <p role="status" className="secondary text-sm">Ничего не найдено.</p>}
    </Dialog>
  );
}
