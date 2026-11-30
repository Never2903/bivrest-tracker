import { CalendarDays, Hammer, Network, NotebookPen, Sprout, Sun } from 'lucide-react';
import type { ScreenId } from '../../types/apex';

export const NAV_ITEMS = [
  { id: 'dashboard', title: 'Сегодня', label: 'Главная', icon: Sun, shortcut: '1' },
  { id: 'habits', title: 'Привычки', label: 'Привычки и энергия', icon: Sprout, shortcut: '4' },
  { id: 'skills', title: 'Навыки', label: 'Дерево навыков', icon: Network, shortcut: '2' },
  { id: 'forge', title: 'Кузница', label: 'Нидавеллир · Комплексные планы', icon: Hammer, shortcut: '6' },
  { id: 'timeline', title: 'План', label: 'Расписание', icon: CalendarDays, shortcut: '3' },
  { id: 'review', title: 'Итоги', label: 'Итоги недели', icon: NotebookPen, shortcut: '5' },
] satisfies { id: ScreenId; title: string; label: string; icon: typeof Sun; shortcut: string }[];
