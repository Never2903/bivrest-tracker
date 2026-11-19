const MONTHS_RU_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

const WEEKDAYS_RU_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function formatLocalISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatLocalISO(new Date());
}

export function parseLocalDate(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(dateISO: string, delta: number): string {
  const dt = parseLocalDate(dateISO);
  dt.setDate(dt.getDate() + delta);
  return formatLocalISO(dt);
}

/** Возвращает массив 7 дней текущей недели (Пн..Вс) для переданной даты */
export function getCurrentWeekDays(anchorISO: string = getTodayISO()): string[] {
  const dt = parseLocalDate(anchorISO);
  const day = dt.getDay(); // 0=Вс, 1=Пн ... 6=Сб
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt);
  monday.setDate(dt.getDate() + diffToMonday);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    days.push(formatLocalISO(cur));
  }
  return days;
}

export function getWeekStartISO(anchorISO: string = getTodayISO()): string {
  return getCurrentWeekDays(anchorISO)[0];
}

/** Возвращает последние N дней по возрастанию (последний элемент — anchorISO) */
export function getLastNDays(n: number, anchorISO: string = getTodayISO()): string[] {
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    result.push(addDaysISO(anchorISO, -i));
  }
  return result;
}

export function formatShortRuDate(dateISO: string): string {
  const dt = parseLocalDate(dateISO);
  return `${dt.getDate()} ${MONTHS_RU_SHORT[dt.getMonth()]}`;
}

export function formatDayWithWeekday(dateISO: string): string {
  const dt = parseLocalDate(dateISO);
  const wd = WEEKDAYS_RU_SHORT[dt.getDay()];
  return `${wd}, ${dt.getDate()} ${MONTHS_RU_SHORT[dt.getMonth()]}`;
}

export function getWeekdayShort(dateISO: string): string {
  const dt = parseLocalDate(dateISO);
  return WEEKDAYS_RU_SHORT[dt.getDay()];
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDurationRu(minutes: number): string {
  if (minutes < 60) return `${minutes}м`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}ч` : `${h}ч ${m}м`;
}

export function formatHours(hours: number): string {
  return hours % 1 === 0 ? `${hours}ч` : `${hours.toFixed(1)}ч`;
}
