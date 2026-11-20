import { useId, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, LockKeyhole, Pencil, Plus, Search, SlidersHorizontal, SquareCheck, Swords, Zap } from 'lucide-react';
import { crownPrerequisite, findCrownNode, getCrownProgress, skillCountLabel, type CrownWorld } from '../../data/crownTree';
import { useApexStore, type SkillLevelUp } from '../../store/useApexStore';
import type { SkillTarget } from '../../types/apex';
import { formatDayWithWeekday, formatShortRuDate } from '../../utils/date';
import { getSkillTierLabel, getSkillTrend, numberRu } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { DynamicIcon } from '../ui/DynamicIcon';
import { art, Medallion, Star } from './CrownVisuals';
import { SkillDetailModal } from './SkillDetailModal';
import { useSkillLevelUp } from './SkillLevelUp';
import {
  getSkillLibraryStyle, saveSkillLibraryStyle, SkillLibraryHammer, SkillLibraryStyleDialog, SkillLibraryTrack, type SkillLibraryStyle,
} from './SkillLibraryProgress';
import './skillLibrary.css';

interface SkillMatrixProps {
  worlds: CrownWorld[];
  animationsVisible: boolean;
  onCreate: () => void;
  onEdit: (target: SkillTarget) => void;
}

const practiceXp = 25;
const practicePress = 'library-practice-press';
const panelEase = [.16, 1, .3, 1] as const;
const taskPlurals = new Intl.PluralRules('ru');
const libraryTree = `${import.meta.env.BASE_URL}crown/library-yggdrasil.webp`;

function taskCountLabel(count: number) {
  const form = taskPlurals.select(count);
  return `${numberRu.format(count)} ${form === 'one' ? 'задача' : form === 'few' ? 'задачи' : 'задач'}`;
}

export function SkillMatrix({ worlds, animationsVisible, onCreate, onEdit }: SkillMatrixProps) {
  const today = useToday();
  const reducedMotion = useReducedMotion();
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const levelUps = useApexStore((state) => state.skillLevelUps);
  const tasks = useApexStore((state) => state.tasks);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(() => {
    const active = skills.filter((skill) => !skill.archived);
    const firstSphere = spheres.find((sphere) => active.some((skill) => skill.sphereId === sphere.id));
    return active.find((skill) => skill.sphereId === firstSphere?.id && skill.currentXp > 0)?.id ?? null;
  });
  const [statsId, setStatsId] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [query, setQuery] = useState('');
  const [style, setStyle] = useState(getSkillLibraryStyle);
  const [showStyles, setShowStyles] = useState(false);
  const [promotionId, setPromotionId] = useState<string>();
  const detailId = useId();

  const statsSkill = skills.find((skill) => skill.id === statsId);
  const statsNode = findCrownNode(worlds, statsId ?? undefined);
  const statsLocked = Boolean(statsNode && crownPrerequisite(worlds, statsNode.leaf, skills));
  const search = query.trim().toLocaleLowerCase('ru');
  const displayed = skills.filter((skill) => Boolean(skill.archived) === archived && skill.name.toLocaleLowerCase('ru').includes(search));
  const archivedCount = skills.filter((skill) => skill.archived).length;
  const groups = spheres.map((sphere) => ({
    sphere, items: displayed.filter((skill) => skill.sphereId === sphere.id).sort((first, second) => second.level - first.level),
  }));
  const visible = groups.filter(({ sphere, items }) => (!filter || sphere.id === filter) && items.length > 0);
  const totalLevels = skills.reduce((sum, skill) => sum + skill.level, 0);
  const expandedVisible = visible.some(({ items }) => items.some((skill) => skill.id === expanded));
  const cardVisible = animationsVisible && !statsId && !showStyles;
  const levelUp = useSkillLevelUp('library', cardVisible && expandedVisible
    ? levelUps.find((event) => event.id === promotionId && event.skillId === expanded) : undefined);

  function practice(skillId: string, button: HTMLButtonElement) {
    const state = useApexStore.getState();
    const previous = state.skillLevelUps[0];
    state.logSkillPractice(skillId, practiceXp, 'Короткая практика', today);
    const awarded = useApexStore.getState().skillLevelUps[0];
    if (awarded?.skillId === skillId && awarded !== previous) setPromotionId(awarded.id);

    if (reducedMotion || !button.animate) return;
    const scale = window.getComputedStyle(button).scale || '1';
    button.getAnimations?.().find((animation) => animation.id === practicePress)?.cancel();
    button.animate([
      { scale, easing: 'ease-out' },
      { scale: '.973', offset: .32, easing: 'cubic-bezier(.16, 1, .3, 1)' },
      { scale: '1' },
    ], { id: practicePress, duration: 240 });
  }

  function changeArchive(next: boolean) {
    setArchived(next);
    setFilter('');
  }

  function chooseStyle(next: SkillLibraryStyle) {
    setStyle(next);
    saveSkillLibraryStyle(next);
  }

  return (
    <div className="library-layout">
      <header className="library-banner">
        <img className="library-banner-tree" src={libraryTree} alt="" draggable={false} />
        <img className="library-banner-knot library-banner-knot-start" src={art.weave} alt="" draggable={false} />
        <img className="library-banner-knot library-banner-knot-end" src={art.weave} alt="" draggable={false} />
        <LibraryFrameStars />
        <span className="library-banner-icon"><Swords aria-hidden="true" /></span>
        <div className="library-banner-copy">
          <h2>Личная библиотека</h2>
          <p>Сумма уровней: <strong>{numberRu.format(totalLevels)}</strong> · <strong>{skillCountLabel(skills.length)}</strong></p>
        </div>
      </header>

      <div className="library-toolbar">
        <div className="library-tabs" role="group" aria-label="Состояние навыков">
          <button type="button" className="action" aria-pressed={!archived} onClick={() => changeArchive(false)}>В работе · {skills.length - archivedCount}</button>
          <button type="button" className="action" aria-pressed={archived} onClick={() => changeArchive(true)}>Архив · {archivedCount}</button>
        </div>
        <button type="button" className="action action-primary library-create" onClick={onCreate}><Plus aria-hidden="true" />Создать навык</button>
      </div>

      <div className="library-search-row">
        <label className="library-search">
          <span className="sr-only">Найти навык</span>
          <Search aria-hidden="true" />
          <input type="search" className="control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти по названию" />
        </label>
        <button type="button" className="action library-style-trigger" onClick={() => setShowStyles(true)} aria-haspopup="dialog" aria-label="Шкалы XP" title="Оформление шкалы XP">
          <SlidersHorizontal size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="library-filters" role="group" aria-label="Фильтр навыков">
        <button type="button" className="action" aria-pressed={filter === ''} onClick={() => setFilter('')}>Все навыки ({displayed.length})</button>
        {groups.map(({ sphere, items }) => (
          <button type="button" key={sphere.id} className="action" aria-pressed={filter === sphere.id} onClick={() => setFilter(sphere.id)}>
            <span className="library-filter-dot" style={{ backgroundColor: sphere.color }} aria-hidden="true" />{sphere.name} <span className="secondary">({items.length})</span>
          </button>
        ))}
      </div>

      <LibraryRule />

      {!visible.length && <section className="library-empty">
        <h3>{search ? 'Ничего не найдено' : archived ? 'Архив пуст' : 'Здесь пока нет навыков'}</h3>
        {!archived && !search && <button type="button" className="action" onClick={onCreate}>Добавить навык</button>}
      </section>}

      {visible.map(({ sphere, items }) => (
        <section className="library-group" key={sphere.id} aria-label={sphere.name}>
          <h3 className="sr-only">{sphere.name}</h3>
          <ul className="library-list">
            {items.map((skill) => {
              const isOpen = expanded === skill.id;
              const relatedCount = tasks.filter((task) => task.skillId === skill.id).length;
              const maxed = skill.level >= 100;
              const { ratio } = getCrownProgress(skill);
              const percent = Math.round(ratio * 100);
              const node = findCrownNode(worlds, skill.id);
              const requirement = node && crownPrerequisite(worlds, node.leaf, skills);
              const trend = isOpen ? getSkillTrend(skill, 7, today) : null;
              const promotion = levelUp?.skillId === skill.id ? levelUp : undefined;
              const panelId = `${detailId}-${encodeURIComponent(skill.id)}`;
              return (
                <li className="library-item" key={skill.id} data-open={isOpen} data-style={style}>
                  <AnimatePresence initial={false}>
                    {isOpen && <motion.div className="library-card-trim" aria-hidden="true" initial={reducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : .2 }}>
                      <LibraryFrameStars />
                      <img className="library-card-knot" src={art.weave} alt="" draggable={false} />
                      {style !== 'hammer-front' && <SkillLibraryHammer />}
                    </motion.div>}
                  </AnimatePresence>
                  {promotion && <LibraryPromotion key={promotion.id} event={promotion} />}
                  <h4 className="library-skill-heading">
                    <button type="button" className="library-skill-toggle" aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined}
                      onClick={() => { setExpanded(isOpen ? null : skill.id); setPromotionId(undefined); }}>
                      <span className="library-skill-icon"><DynamicIcon name={skill.icon} aria-hidden="true" /></span>
                      <span className="library-skill-name">
                        <strong>{skill.name}</strong>
                        <span>{getSkillTierLabel(skill.level)} · {isOpen ? taskCountLabel(relatedCount) : `Задач: ${relatedCount}`}</span>
                      </span>
                      <span className="library-level"><span className="library-level-full">Уровень</span><span className="library-level-short">Ур.</span> {skill.level}</span>
                      <ChevronDown className="library-caret" aria-hidden="true" />
                    </button>
                  </h4>
                  <AnimatePresence initial={false}>
                    {isOpen && trend && <motion.div className="library-disclosure" id={panelId}
                      initial={reducedMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0, pointerEvents: 'none' }} transition={{ duration: reducedMotion ? 0 : .29, ease: panelEase }}>
                      <div className="library-skill-body">
                        {skill.description && <p className="library-skill-description">{skill.description}</p>}
                        <div className="library-xp" role="progressbar" aria-label={`Прогресс навыка «${skill.name}»`} aria-valuemin={0} aria-valuemax={100}
                          aria-valuenow={percent} aria-valuetext={maxed ? 'Максимальный уровень' : `${numberRu.format(skill.currentXp)} из ${numberRu.format(skill.xpToNextLevel)} XP, ${percent}%`}>
                          <div className="library-xp-label">
                            <span>{maxed ? 'Максимальный уровень' : <>{numberRu.format(skill.currentXp)} <span>/</span> {numberRu.format(skill.xpToNextLevel)} XP</>}</span>
                            <span>{percent}%</span>
                          </div>
                          <SkillLibraryTrack variant={style} ratio={ratio} levelUp={promotion} />
                        </div>
                        <div className="library-metrics">
                          <span><CalendarDays aria-hidden="true" /><span><small>За 7 дней</small><strong>+{numberRu.format(trend.total)} XP</strong></span></span>
                          <span><SquareCheck aria-hidden="true" /><strong>{taskCountLabel(relatedCount)}</strong></span>
                        </div>
                        <LibraryChart points={trend.points} skillName={skill.name} onOpen={() => setStatsId(skill.id)} />
                        {requirement && <p className="library-lock"><LockKeyhole size={16} aria-hidden="true" />Откроется после: {requirement.title}</p>}
                        <div className="library-skill-actions">
                          <button type="button" className="action" aria-label={`Редактировать: ${skill.name}`} onClick={() => onEdit({ skillId: skill.id })}>
                            <Pencil aria-hidden="true" />{archived ? 'Открыть' : 'Изменить'}
                          </button>
                          {!archived && !requirement && <button type="button" className="action action-primary library-practice-action" aria-label={`Быстрая практика +${practiceXp} XP: ${skill.name}`} onClick={(event) => practice(skill.id, event.currentTarget)}>
                            <Zap aria-hidden="true" />+{practiceXp} XP
                          </button>}
                        </div>
                      </div>
                    </motion.div>}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {showStyles && <SkillLibraryStyleDialog value={style} onSelect={chooseStyle} onClose={() => setShowStyles(false)} />}
      {statsSkill && <SkillDetailModal key={statsSkill.id} skill={statsSkill} today={today} readOnly={archived || statsLocked}
        onClose={() => setStatsId(null)} onEdit={() => { setStatsId(null); onEdit({ skillId: statsSkill.id }); }} />}
    </div>
  );
}

function LibraryPromotion({ event }: { event: SkillLevelUp }) {
  return (
    <div className="library-promotion" aria-hidden="true">
      <div className="library-promotion-light" />
      <div className="library-promotion-reveal">
        <Star className="library-promotion-north" />
        <p>Новый уровень</p>
        <div className="library-promotion-levels">
          <span className="library-promotion-from">{event.fromLevel}</span>
          <ArrowRight className="library-promotion-arrow" />
          <span className="library-promotion-seal">
            <Medallion warm star={false} />
            <strong>{event.toLevel}</strong>
          </span>
        </div>
        <img className="library-promotion-knot" src={art.weave} alt="" draggable={false} />
      </div>
    </div>
  );
}

function LibraryFrameStars() {
  return <><Star className="library-frame-star library-frame-star-top" /><Star className="library-frame-star library-frame-star-bottom" /></>;
}

function LibraryRule() {
  return <div className="library-rule" aria-hidden="true"><Star /></div>;
}

function LibraryChart({ points, skillName, onOpen }: { points: ReturnType<typeof getSkillTrend>['points']; skillName: string; onOpen: () => void }) {
  const peak = Math.max(0, ...points.map(({ xp }) => xp));
  const maximum = Math.max(practiceXp * 4, peak + practiceXp * 2);
  return (
    <div className="library-chart" role="group" aria-label="Начисления XP за последние семь дней">
      <Star className="library-chart-star" />
      <button type="button" className="library-chart-open" title="Статистика и история" aria-label={`Открыть статистику: ${skillName}`} onClick={onOpen}>
        <ArrowUpRight aria-hidden="true" />
      </button>
      <ul>
        {points.map(({ date, xp }) => (
          <li key={date} aria-label={`${formatDayWithWeekday(date)}, +${numberRu.format(xp)} XP`}
            title={`${formatShortRuDate(date)} · +${numberRu.format(xp)} XP`} style={{ '--obelisk-height': `${Math.max(0, xp) / maximum * 100}%` } as CSSProperties}>
            <span className="library-obelisk" data-empty={xp <= 0} aria-hidden="true"><span /></span>
            <time dateTime={date} aria-hidden="true">{formatShortRuDate(date)}</time>
          </li>
        ))}
      </ul>
    </div>
  );
}
