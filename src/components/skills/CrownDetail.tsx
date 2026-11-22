import { ArrowRight, BarChart3, CalendarDays, Check, Link2, LockKeyhole, Sparkles } from 'lucide-react';
import { CROWN_XP, getCrownProgress, type CrownBranch, type CrownLeaf, type CrownWorld } from '../../data/crownTree';
import type { SkillLevelUp } from '../../store/useApexStore';
import type { Habit, Skill } from '../../types/apex';
import { numberRu } from '../../utils/progress';
import { LEVEL_SPACE, MOBILE_LEVEL_SPACE, getLevelAnchors, levelStroke } from './crownGeometry';
import { anchorStyle, crownTone, EnergyFibers, Medallion, Star } from './CrownVisuals';
import { LevelUpFlare, LevelUpMark, levelUpMeterStyle, levelUpPulse } from './SkillLevelUp';

type Progress = ReturnType<typeof getCrownProgress>;

function Divider() {
  return <div className="crown-divider" aria-hidden="true"><Star /></div>;
}

function Meter({ progress, levelUp }: { progress: Progress; levelUp?: SkillLevelUp }) {
  const fill = (ratio: number, index: number) => Math.min(1, Math.max(0, ratio * progress.segmentCount - index));
  return (
    <div className="crown-meter skill-level-meter" data-level-up={Boolean(levelUp)} role="progressbar" aria-valuemin={0} aria-valuemax={progress.target}
      aria-valuenow={Math.min(progress.xp, progress.target)} aria-label="Опыт до следующего уровня"
      style={{ gridTemplateColumns: `repeat(${progress.segmentCount}, minmax(0, 1fr))` }}>
      {Array.from({ length: progress.segmentCount }, (_, index) => {
        const filled = fill(progress.ratio, index);
        return <span key={index} aria-hidden="true"><i key={levelUp?.id} className="skill-level-meter-fill" style={{
          width: `${filled * 100}%`,
          ...(levelUp && levelUpMeterStyle(fill(levelUp.fromRatio, index), filled, levelUp.toLevel >= 100)),
        }} /></span>;
      })}
    </div>
  );
}

export function CrownInsightCard({ world, branch, leaf, skill, prerequisite, levelUp, onOpen, onSelectPrerequisite }: {
  world: CrownWorld;
  branch?: CrownBranch;
  leaf?: CrownLeaf;
  skill?: Skill;
  prerequisite?: CrownLeaf;
  levelUp?: SkillLevelUp;
  onOpen: () => void;
  onSelectPrerequisite?: () => void;
}) {
  const progress = getCrownProgress(skill);

  return (
    <aside className="crown-insight crown-frame" aria-label="Выбранный навык">
      <div className="crown-insight-sigil">
        <Medallion warm={world.id === 'asgard'} star={!prerequisite} sigil={leaf ? undefined : world.sigil} />
        {levelUp && <LevelUpFlare key={levelUp.id} delay={670} />}
        {prerequisite && <LockKeyhole className="crown-emblem-lock" aria-hidden="true" />}
      </div>
      {leaf ? (
        <>
          <h2>{leaf.title}</h2>
          <p className="crown-insight-level">{prerequisite ? 'Навык закрыт' : <>Уровень{' '}
            <span key={levelUp?.id} className={levelUp ? 'level-up-number' : undefined}>{progress.level}</span></>}</p>
          {world.id === 'asgard' && <Divider />}
          {prerequisite ? <p className="crown-card-note">Сначала выполните одну сессию навыка «{prerequisite.title}».</p> : (
            <>
              <p className="crown-insight-progress" title={`Шаг шкалы — ${CROWN_XP} XP`}>
                {world.id === 'alfheim' && <Star />}
                {progress.level >= 100 ? 'Максимальный уровень' : `${numberRu.format(progress.stepsDone)} из ${numberRu.format(progress.steps)} шагов`}
              </p>
              <Meter progress={progress} levelUp={levelUp} />
            </>
          )}
          {world.id !== 'asgard' && <Divider />}
          {prerequisite && onSelectPrerequisite && (
            <button type="button" className="crown-outline mb-2 w-full" onClick={onSelectPrerequisite}>
              Перейти к «{prerequisite.title}» <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="crown-outline crown-open" onClick={onOpen}>{prerequisite ? 'Условие открытия' : 'Открыть навык'} <ArrowRight size={19} aria-hidden="true" /></button>
        </>
      ) : world.branches.length ? (
        <><h2>{branch?.title ?? 'Выберите ветвь'}</h2><p className="crown-card-note">{branch ? 'В этой ветви пока нет навыков.' : 'Нажмите на созвездие, чтобы увидеть навыки и прогресс.'}</p></>
      ) : (
        <><h2>Ветвей пока нет</h2><p className="crown-card-note">Добавьте первую ветвь, чтобы разместить в ней навыки.</p></>
      )}
    </aside>
  );
}

export function CrownLevelScene({ narrow, progress, levelUp }: { narrow: boolean; progress: Progress; levelUp?: SkillLevelUp }) {
  const space = narrow ? MOBILE_LEVEL_SPACE : LEVEL_SPACE;
  const anchors = getLevelAnchors(narrow);
  const firstLevel = Math.max(1, progress.level - 1);
  const levels = [firstLevel, firstLevel + 1, firstLevel + 2].map((level) => Math.min(100, level));
  const distinctLevels = progress.level >= 99 ? [98, 99, 100] : levels;
  const receivingIndex = distinctLevels.indexOf(progress.level);

  return (
    <div className={`crown-level-scene ${narrow ? 'crown-level-narrow' : ''}`} data-level-up={Boolean(levelUp)} role="group" aria-label="Уровни навыка">
      <div className="crown-level-orbit" aria-hidden="true" />
      {!narrow && <div className="crown-level-vault" aria-hidden="true">
        <svg viewBox="0 0 990 570" preserveAspectRatio="none">
          <path d="M31 331C168 84 373 58 518 58S853 120 965 331M72 302C250 113 421 100 518 100S800 128 926 304" />
          <path className="crown-vault-ticks" d="M38 329C182 91 376 72 518 72S846 123 957 329" />
          <path className="crown-vault-meridian" d="M518 53V507M285 121Q446 245 518 507M737 132Q580 268 518 507" />
          <path className="crown-vault-base" d="M105 505Q515 439 890 502M280 467Q527 539 820 464" />
        </svg>
        <Star className="crown-vault-star" />
      </div>}
      <EnergyFibers space={space} edges={anchors.slice(0, -1).map((point, index) => ({
        ...levelStroke(point, anchors[index + 1], narrow), id: `level-fiber-${index}`, color: '#92bfff', light: '#f1f8ff', depth: 'spine',
        delay: 200 + index * 155, active: true, quiet: distinctLevels[index] > progress.level,
        pulse: levelUpPulse(index + 1 === receivingIndex ? levelUp : undefined, 190, 490),
      }))} />
      {anchors.map((point, index) => {
        const level = distinctLevels[index];
        const current = level === progress.level;
        const locked = level > progress.level;
        return (
          <div className="crown-level-node crown-reveal" key={level} data-current={current} data-locked={locked}
            style={{ ...anchorStyle(point, space, narrow ? (current ? 117 : 81) : (current ? 221 : 138), 140 + index * 250), ...(current ? crownTone('#ffc675', '#fff1d9') : {}) }}>
            <span className="crown-level-medallion">
              <Medallion warm={current} star={!locked} />
              {current && levelUp && <LevelUpFlare key={levelUp.id} delay={620} />}
              {locked && <LockKeyhole className="crown-emblem-lock" aria-hidden="true" />}
            </span>
            <div className="crown-level-label">
              <span>Уровень {level}</span>
              {current ? <span className="sr-only"> — текущий</span> : locked ? <span className="sr-only"> — закрыт</span> : <span className="crown-level-check" aria-label="Пройден"><Check size={18} aria-hidden="true" /></span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface DetailProps {
  leaf: CrownLeaf;
  skill?: Skill;
  habit?: Habit;
  prerequisite?: CrownLeaf;
  narrow: boolean;
  canOpenStats: boolean;
  levelUp?: SkillLevelUp;
  burst: number;
  message: string;
  onPlan: () => void;
  onComplete: () => void;
  onStats: () => void;
  onSelectPrerequisite?: () => void;
}

export function CrownSkillDetail({ leaf, skill, habit, prerequisite, narrow, canOpenStats, levelUp, burst, message, onPlan, onComplete, onStats, onSelectPrerequisite }: DetailProps) {
  const progress = getCrownProgress(skill);
  const maxed = progress.level >= 100;

  return (
    <div className="crown-detail-layout">
      <div className="crown-detail-figure">
        <CrownLevelScene narrow={narrow} progress={progress} levelUp={levelUp} />
        <div className="crown-detail-facts crown-frame">
          <div><Link2 aria-hidden="true" /><p><small>{habit ? 'Связанная привычка' : 'Формат практики'}</small><strong>{habit?.title ?? leaf.description}</strong></p></div>
          <div>{prerequisite ? <LockKeyhole aria-hidden="true" /> : <Check aria-hidden="true" />}<p><small>Условие открытия</small><strong>{prerequisite?.title ?? 'Навык доступен'}</strong></p></div>
        </div>
      </div>
      <aside className="crown-progress-panel crown-frame" aria-label="Текущий прогресс">
        <h2>Текущий прогресс</h2>
        <div className="crown-progress-value">
          <strong>{numberRu.format(maxed ? progress.level : progress.stepsDone)}</strong>
          {!maxed && <><span>/</span>{numberRu.format(progress.steps)}</>}
        </div>
        <p className="crown-progress-meta crown-progress-level-meta">
          <span>{maxed ? 'Максимальный уровень' : `шагов до уровня ${progress.level + 1}`}</span>
          {levelUp && <LevelUpMark key={levelUp.id} event={levelUp} compact delay={425} />}
        </p>
        <Meter progress={progress} levelUp={levelUp} />
        {!maxed && <p className="crown-progress-xp">{numberRu.format(progress.xp)} / {numberRu.format(progress.target)} XP <span>· +{CROWN_XP} за сессию</span></p>}
        <div className="crown-detail-actions">
          <button type="button" className="crown-primary" onClick={onPlan} disabled={Boolean(prerequisite)}><CalendarDays size={19} aria-hidden="true" /> Запланировать сессию</button>
          <button type="button" className="crown-outline" onClick={onComplete} disabled={Boolean(prerequisite)}><Check size={19} aria-hidden="true" /> Отметить выполнение</button>
          <button type="button" className="crown-stat-link" onClick={onStats} disabled={!canOpenStats}><BarChart3 size={16} aria-hidden="true" /> История и статистика <ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        {prerequisite && (
          <div className="mt-2 grid gap-2">
            <p className="crown-card-note"><LockKeyhole size={14} aria-hidden="true" /> Сначала выполните сессию «{prerequisite.title}».</p>
            {onSelectPrerequisite && (
              <button type="button" className="crown-outline w-full" onClick={onSelectPrerequisite}>
                Перейти к «{prerequisite.title}» <ArrowRight size={17} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <p className="crown-detail-feedback" role="status">
          {levelUp
            ? <span key={levelUp.id} className="crown-xp-burst"><Sparkles size={16} aria-hidden="true" />Новый уровень {levelUp.toLevel}</span>
            : burst > 0 && <span key={burst} className="crown-xp-burst"><Sparkles size={16} aria-hidden="true" />{message}</span>}
        </p>
      </aside>
    </div>
  );
}
