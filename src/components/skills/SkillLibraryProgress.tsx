import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { SkillLevelUp } from '../../store/useApexStore';
import { Dialog } from '../ui/Dialog';
import { levelUpMeterStyle } from './SkillLevelUp';

const asset = `${import.meta.env.BASE_URL}crown/`;
const hammer = `${asset}mjolnir.webp`;
const horn = `${asset}gjallarhorn.webp`;

export const skillLibraryStyles = [
  { id: 'forge', name: 'Золотая ковка', detail: 'Литая шкала с узором и Мьёльнир в углу.' },
  { id: 'spear', name: 'Копьё', detail: 'Тонкая золотая нить с гранёным наконечником.' },
  { id: 'horn-goal', name: 'Печать Гьяллархорна', detail: 'Маленький рог на отметке 100%.' },
  { id: 'horn-source', name: 'Зов рога', detail: 'Золотая нить выходит из раструба у начала шкалы.' },
  { id: 'horn-front', name: 'Гьяллархорн на шкале', detail: 'Рог движется вместе с границей заполнения.' },
  { id: 'horn-etch', name: 'Оттиск на стали', detail: 'Контур рога проступает под полосой XP.' },
  { id: 'runes', name: 'Рунные пластины', detail: 'Восемь чеканных секций с непрерывным заполнением.' },
  { id: 'stars', name: 'Созвездие', detail: 'Тонкая дуга и четыре звезды, которые зажигаются по ходу шкалы.' },
  { id: 'threads', name: 'Двойная нить', detail: 'Две световые жилы сходятся в одной точке.' },
  { id: 'hammer-front', name: 'Мьёльнир на шкале', detail: 'Молот отмечает достигнутый процент.' },
] as const;

export type SkillLibraryStyle = (typeof skillLibraryStyles)[number]['id'];

const preferenceKey = 'crown-library-xp-style';

export function getSkillLibraryStyle(): SkillLibraryStyle {
  try {
    const saved = localStorage.getItem(preferenceKey);
    return skillLibraryStyles.find(({ id }) => id === saved)?.id ?? 'forge';
  } catch {
    return 'forge';
  }
}

export function saveSkillLibraryStyle(style: SkillLibraryStyle) {
  try {
    localStorage.setItem(preferenceKey, style);
  } catch {
    // The selected style still works for the current visit.
  }
}

export function SkillLibraryHammer() {
  return <img className="library-hammer" src={hammer} alt="" aria-hidden="true" draggable={false} />;
}

export function SkillLibraryTrack({ variant, ratio, levelUp }: { variant: SkillLibraryStyle; ratio: number; levelUp?: SkillLevelUp }) {
  const [completedLevelUp, setCompletedLevelUp] = useState<string>();
  const rollover = levelUp && completedLevelUp !== levelUp.id ? levelUp : undefined;
  const trackKey = levelUp?.id ?? completedLevelUp;
  const displayedRatio = rollover?.toRatio ?? ratio;
  const percent = displayedRatio * 100;
  const style = {
    '--xp-fill': `${percent}%`,
    ...(rollover && {
      ...levelUpMeterStyle(rollover.fromRatio, displayedRatio, rollover.toLevel >= 100),
      '--library-front-opacity': displayedRatio === 0 ? 0 : 1,
    }),
  } as CSSProperties;
  const movingEmblem = variant === 'horn-front' ? horn : variant === 'hammer-front' ? hammer : null;

  return (
    <span className="library-track" data-variant={variant} data-empty={displayedRatio === 0} data-level-up={Boolean(rollover)} style={style} aria-hidden="true">
      {variant === 'horn-etch' && <img className="library-track-etch" src={horn} alt="" />}
      {variant === 'horn-source' && <img className="library-track-source" src={horn} alt="" />}
      <span className="library-track-scale" key={trackKey}>
        <span className="library-track-rail">
          <span className="library-track-fill" onAnimationEnd={rollover && (() => setCompletedLevelUp(rollover.id))} />
        </span>
        {variant === 'runes' && <span className="library-track-runes">
          {['ᚠ', 'ᚱ', 'ᚨ', 'ᛋ', 'ᛏ', 'ᛒ', 'ᛗ', 'ᛟ'].map((rune) => <span key={rune}>{rune}</span>)}
        </span>}
        {variant === 'stars' && <span className="library-track-stars">
          {[0, 33, 66, 100].map((mark, index) => <i key={mark} data-lit={index === 0 ? percent > 0 : percent >= mark} />)}
        </span>}
        <span className="library-track-front">
          {movingEmblem && <img src={movingEmblem} alt="" />}
        </span>
      </span>
      {variant === 'horn-goal' && <span className="library-track-goal" key={trackKey && `goal-${trackKey}`} data-lit={percent === 100}><img src={horn} alt="" /></span>}
    </span>
  );
}

export function SkillLibraryStyleDialog({ value, onSelect, onClose }: {
  value: SkillLibraryStyle;
  onSelect: (style: SkillLibraryStyle) => void;
  onClose: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function close() {
    if (reducedMotion) { onClose(); return; }
    if (closeTimer.current !== undefined) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, 180);
  }

  return (
    <Dialog title="Оформление шкалы XP" description="На образцах заполнено 75%. Выбранный вариант применяется ко всем карточкам библиотеки."
      wide className={`library-style-dialog${closing ? ' library-style-dialog-leaving' : ''}`} onClose={close}>
      <div className="library-style-grid" role="group" aria-label="Варианты оформления">
        {skillLibraryStyles.map(({ id, name, detail }) => (
          <button type="button" className="library-style-option" key={id} aria-pressed={value === id} onClick={() => onSelect(id)}>
            <span className="library-style-name">{name}{id === 'forge' && <small>Рекомендуем</small>}</span>
            <SkillLibraryTrack variant={id} ratio={.75} />
            <span className="library-style-detail">{detail}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
