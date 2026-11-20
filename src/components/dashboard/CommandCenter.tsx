import { useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronDown, Compass, MoonStar, NotebookPen, Pencil } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { addDaysISO, formatDayWithWeekday } from '../../utils/date';
import { isIntentionalTask } from '../../utils/behavior';
import { progressPercent } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { DailyBigThree } from './DailyBigThree';
import { EnglishActivityCard } from './EnglishActivityCard';
import { HabitTodayList } from '../habits/HabitTodayList';
import { ConsistencyPanel } from '../habits/ConsistencyPanel';
import { ShutdownDialog } from './ShutdownDialog';
import { DayAllocationBar } from './BalanceCards';
import { BivrestTracker } from './BivrestTracker';
import { ProfileLevelCard } from './ProfileLevelCard';
import { AtlasHero, AtlasReadout } from '../layout/AtlasHero';
import { art } from '../skills/CrownVisuals';

const shortcuts = [
  { screen: 'skills', realm: 'asgard', marker: 'Иггдрасиль', title: 'Дерево навыков', description: 'Ветви, уровни и история', image: art.mountain },
  { screen: 'habits', realm: 'midgard', marker: 'Мидгард', title: 'Привычки и энергия', description: 'Повторения и самочувствие', image: art.leaves },
  { screen: 'review', realm: 'alfheim', marker: 'Летопись', title: 'Итоги недели', description: 'Результаты и опыт', image: art.lotus },
] as const;

export function CommandCenter() {
  const today = useToday();
  const tasks = useApexStore((state) => state.tasks);
  const reflection = useApexStore((state) => state.reflections[today]);
  const previous = useApexStore((state) => state.reflections[addDaysISO(today, -1)]);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const [closing, setClosing] = useState(false);

  const day = tasks.filter((task) => isIntentionalTask(task, today));
  const priorities = day.filter((task) => task.isBigThree);
  const done = day.filter((task) => task.isCompleted).length;
  return (
    <div className="atlas-page">
      <AtlasHero title="Сегодня" realm="dawn" eyebrow={<time dateTime={today}>{formatDayWithWeekday(today)}</time>}
        subtitle={reflection ? 'День закрыт. Итоги сохранены, остальное перенесено в план.' : 'Выберите главное и выделите время на то, что для вас важно.'}
        aside={<AtlasReadout value={day.length ? <>{done} <span>/ {day.length}</span></> : '—'} label={day.length ? 'Задач выполнено' : 'Пока нет задач'} progress={progressPercent(done, day.length)} />}>
        <button type="button" className="action action-primary" onClick={() => navigate('timeline')}><CalendarDays size={16} aria-hidden="true" /> Открыть расписание <ArrowRight size={15} aria-hidden="true" /></button>
      </AtlasHero>

      {!reflection && previous?.nextStep && (
        <aside className="inset flex items-start gap-3 px-4 py-3 text-sm">
          <Compass size={17} className="subtle mt-0.5 shrink-0" aria-hidden="true" />
          <div><span className="eyebrow block">Первый шаг на сегодня</span><p className="mt-0.5 break-words">{previous.nextStep}</p></div>
        </aside>
      )}

      <div className="today-grid grid gap-4">
        <DailyBigThree today={today} priorities={priorities} closed={Boolean(reflection)} />
        <EnglishActivityCard today={today} />
      </div>
      <section aria-labelledby="route-heading">
        <header className="atlas-block-heading"><h2 id="route-heading">Ваши маршруты</h2></header>
        <nav aria-label="Быстрые переходы" className="atlas-route-grid">
          {shortcuts.map(({ screen, realm, marker, title, description, image }) => (
            <button type="button" key={screen} className="atlas-route apex-card apex-card-hover" data-realm={realm} onClick={() => navigate(screen)}>
              <img src={image} alt="" />
              <span><span className="atlas-route-label">{marker}</span><span className="atlas-route-title">{title}</span><span className="atlas-route-note">{description}</span></span>
              <ArrowRight size={18} className="atlas-route-arrow" aria-hidden="true" />
            </button>
          ))}
        </nav>
      </section>
      <section className="space-y-4" aria-labelledby="balance-heading">
        <header className="atlas-block-heading"><h2 id="balance-heading">Прогресс и баланс</h2><p>Время, цели и личные достижения</p></header>
        <ProfileLevelCard today={today} />
        <DayAllocationBar today={today} />
        <BivrestTracker today={today} />
      </section>

      <details className="disclosure apex-card px-4 sm:px-5">
        <summary className="py-1"><span className="flex items-center gap-2 text-sm font-medium"><NotebookPen size={16} className="subtle" aria-hidden="true" /> Привычки сегодня и история</span><ChevronDown size={16} className="subtle" aria-hidden="true" /></summary>
        <div className="today-grid grid items-start gap-4 pb-4"><HabitTodayList today={today} /><ConsistencyPanel today={today} /></div>
      </details>

      <section className="apex-card atlas-closing panel" aria-labelledby="shutdown-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="brand-tile grid h-10 w-10 shrink-0 place-items-center rounded-xl border">{reflection ? <Check size={17} className="success-text" aria-hidden="true" /> : <MoonStar size={17} aria-hidden="true" />}</span>
            <div>
              <h2 className="section-title" id="shutdown-title">{reflection ? 'День закрыт' : 'Закрытие дня'}</h2>
              <p className="secondary mt-1 text-xs">{reflection ? 'Итог сохранён, незавершённые задачи разобраны.' : 'Отметьте, что получилось, и решите, куда уйдёт остальное.'}</p>
            </div>
          </div>
          <button type="button" className="action action-small" onClick={() => setClosing(true)}>{reflection ? <><Pencil size={14} aria-hidden="true" /> Изменить итог</> : <>Закрыть день <ArrowRight size={14} aria-hidden="true" /></>}</button>
        </div>
        {reflection && (reflection.win || reflection.nextStep) && (
          <dl className="quiet-border mt-4 grid gap-3 border-t pt-4 text-sm">
            {reflection.win && <div><dt className="eyebrow">Что получилось</dt><dd className="mt-1 whitespace-pre-wrap break-words">{reflection.win}</dd></div>}
            {reflection.nextStep && <div><dt className="eyebrow">Первый шаг на завтра</dt><dd className="mt-1 whitespace-pre-wrap break-words">{reflection.nextStep}</dd></div>}
          </dl>
        )}
      </section>
      {closing && <ShutdownDialog date={today} onClose={() => setClosing(false)} />}
    </div>
  );
}
