import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Flame,
  GitBranch,
  Shield,
  Sparkles,
  Timer,
  Wind,
  X,
} from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { ScreenId } from '../../types/apex';
import { GLEIPNIR_STRANDS, URGE_XP_REWARD } from '../../utils/fetters';
import { FimbulwinterSigil, MimirWellSigil, RatatoskrSigil } from '../ui/NorseSigils';
import './crownGuide.css';

export const CODEX_SEEN_KEY = 'crown-codex-seen';
export const FETTERS_LORE_DISMISSED_KEY = 'crown-fetters-lore-dismissed';
export const YGGDRASIL_LORE_DISMISSED_KEY = 'crown-yggdrasil-lore-dismissed';

export function readGuideFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeGuideFlag(key: string, value: boolean): void {
  try {
    if (value) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    /* Ignore storage errors in restricted contexts. */
  }
}

interface TourStep {
  id: string;
  sectionLabel: string;
  title: string;
  screen: ScreenId;
  hash?: string;
  selector: string;
  mobileSelector?: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'welcome',
    sectionLabel: 'Знакомство',
    title: 'Добро пожаловать в Crona',
    screen: 'dashboard',
    selector: '.today-hero',
  },
  {
    id: 'today',
    sectionLabel: 'Экран «Сегодня»',
    title: 'Большая тройка, Биврёст и вороны Одина',
    screen: 'dashboard',
    selector: '.today-work, .today-hero',
    mobileSelector: '.today-work > :first-child, .today-hero',
  },
  {
    id: 'yggdrasil',
    sectionLabel: 'Вкладка «Навыки»',
    title: 'Древо Иггдрасиль и 9 миров',
    screen: 'skills',
    selector: '.crown-map-overview, .crown-world-layout, .crown-main',
    mobileSelector: '.crown-map-overview, .crown-world-scene, .crown-main',
  },
  {
    id: 'gjallarhorn',
    sectionLabel: 'Привычки · Гьяллархорн',
    title: 'Рог Гьяллархорн и шаг на 2 минуты',
    screen: 'habits',
    hash: '#gjallarhorn',
    selector: '.gj-hero, .gj-dashboard',
    mobileSelector: '.gj-horn-stage, .gj-hero',
  },
  {
    id: 'fetters-myth',
    sectionLabel: 'Привычки · Оковы',
    title: 'Оковы Фенрира и 6 нитей Глейпнира',
    screen: 'habits',
    hash: '#fetters',
    selector: '.ft-stage',
    mobileSelector: '.ft-medallion-wrap, .ft-stage',
  },
  {
    id: 'sigyn-loki',
    sectionLabel: 'Привычки · Чаша Сигюн',
    title: 'Чаша Сигюн, дыхание 4-4-4 и Уловки Локи',
    screen: 'habits',
    hash: '#fetters',
    selector: '.ft-command-frame, .ft-stage',
    mobileSelector: '.ft-command, .ft-command-frame, .ft-stage',
  },
  {
    id: 'timeline',
    sectionLabel: 'Вкладка «План»',
    title: 'План дня, ритмы Помодоро и NSDR',
    screen: 'timeline',
    selector: '.atlas-plan-tools, .atlas-hero',
    mobileSelector: '.atlas-plan-tools, .atlas-hero',
  },
  {
    id: 'review-mimir',
    sectionLabel: 'Итоги и Источник Мимира',
    title: 'Летопись, Нить Норн и ИИ-советник',
    screen: 'review',
    selector: '.activity-chronicle, .atlas-header-actions',
    mobileSelector: '.chronicle-wheel, .activity-chronicle',
  },
];

interface BoxRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getStepSelector(step: TourStep, vw: number): string {
  return vw <= 760 && step.mobileSelector ? step.mobileSelector : step.selector;
}

function findTargetElement(selector: string): HTMLElement | null {
  for (const part of selector.split(',')) {
    const candidate = part.trim();
    if (!candidate) continue;
    const el = document.querySelector<HTMLElement>(candidate);
    if (el && (el.offsetWidth > 0 || el.offsetHeight > 0)) return el;
  }
  return null;
}

function clampSpotlight(raw: DOMRect, vw: number, vh: number, reservedBottom: number, stepIndex: number): BoxRect | null {
  const pad = vw <= 760 ? 6 : 8;
  const minTop = vw <= 760 && stepIndex > 0 ? 62 : 8;
  const maxBottom = vw <= 760 && stepIndex > 0
    ? Math.round(vh - reservedBottom - 10)
    : vh - 8;

  const left = Math.max(8, Math.round(raw.left - pad));
  const right = Math.min(vw - 8, Math.round(raw.right + pad));
  const top = Math.max(minTop, Math.round(raw.top - pad));
  const bottom = Math.min(maxBottom, Math.round(raw.bottom + pad));

  if (right - left < 36 || bottom - top < 36) return null;

  return {
    top,
    left,
    width: right - left,
    height: bottom - top,
  };
}

function computePopoverStyle(
  spot: BoxRect | null,
  popWidth: number,
  popHeight: number,
  stepIndex: number,
  isMinimized: boolean,
): CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (vw <= 760) {
    return {};
  }

  const safeWidth = Math.min(isMinimized ? 360 : stepIndex === 0 ? 500 : 440, vw - 24);
  const actualW = Math.min(safeWidth, popWidth || safeWidth);
  const actualH = Math.min(vh - 24, popHeight || (isMinimized ? 68 : 340));

  if (!spot || isMinimized) {
    return {
      width: `${safeWidth}px`,
      left: `${Math.max(12, Math.round((vw - actualW) / 2))}px`,
      ...(isMinimized
        ? { bottom: '16px' }
        : { top: `${Math.max(12, Math.round((vh - actualH) / 2))}px` }),
    };
  }

  const gap = 14;
  const clampLeft = (x: number) => Math.max(12, Math.min(vw - actualW - 12, Math.round(x)));
  const clampTop = (y: number) => Math.max(12, Math.min(vh - actualH - 12, Math.round(y)));
  const centerLeft = clampLeft(spot.left + (spot.width - actualW) / 2);

  if (spot.top + spot.height + gap + actualH <= vh - 12) {
    return {
      width: `${safeWidth}px`,
      left: `${centerLeft}px`,
      top: `${Math.round(spot.top + spot.height + gap)}px`,
    };
  }

  if (spot.top - gap - actualH >= 12) {
    return {
      width: `${safeWidth}px`,
      left: `${centerLeft}px`,
      top: `${Math.round(spot.top - gap - actualH)}px`,
    };
  }

  if (spot.left + spot.width + gap + actualW <= vw - 12) {
    return {
      width: `${safeWidth}px`,
      left: `${Math.round(spot.left + spot.width + gap)}px`,
      top: `${clampTop(spot.top)}px`,
    };
  }

  if (spot.left - gap - actualW >= 12) {
    return {
      width: `${safeWidth}px`,
      left: `${Math.round(spot.left - gap - actualW)}px`,
      top: `${clampTop(spot.top)}px`,
    };
  }

  return {
    width: `${safeWidth}px`,
    left: `${Math.max(12, vw - actualW - 18)}px`,
    top: `${Math.max(12, vh - actualH - 18)}px`,
  };
}

function getMobileReservedHeight(popoverEl: HTMLDivElement | null, vh: number, stepIndex: number, isMinimized: boolean): number {
  if (popoverEl?.offsetHeight) return popoverEl.offsetHeight + 10;
  if (isMinimized) return 76;
  return stepIndex === 0 ? Math.round(vh * 0.78) : Math.round(vh * 0.50);
}

export function CrownGuideModal() {
  const step = useApexStore((state) => state.guideStep) ?? 0;
  const openGuide = useApexStore((state) => state.openGuide);
  const closeGuide = useApexStore((state) => state.closeGuide);
  const setActiveScreen = useApexStore((state) => state.setActiveScreen);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const profileName = useApexStore((state) => state.profile.name);
  const renameProfile = useApexStore((state) => state.renameProfile);
  const isDemo = useApexStore((state) => state.isDemo);
  const hasOwnEntries = useApexStore(
    (state) => state.tasks.length > 0 || state.skills.length > 0 || state.habits.length > 0 || state.chains.length > 0,
  );
  const resetToDemoData = useApexStore((state) => state.resetToDemoData);
  const clearAllData = useApexStore((state) => state.clearAllData);

  const [nameInput, setNameInput] = useState(profileName);
  const [confirmMode, setConfirmMode] = useState<'demo' | 'clean' | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [spotRect, setSpotRect] = useState<BoxRect | null>(null);
  const [popoverBox, setPopoverBox] = useState({ width: 440, height: 320 });
  const [hasMoreBody, setHasMoreBody] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const scrolledForStep = useRef<number | null>(null);

  const activeStep = TOUR_STEPS[step] ?? TOUR_STEPS[0];
  const isMinimized = step > 0 && minimized;

  const finishTour = useCallback(() => {
    writeGuideFlag(CODEX_SEEN_KEY, true);
    closeGuide();
  }, [closeGuide]);

  const measureBodyOverflow = useCallback(() => {
    const el = bodyRef.current;
    if (!el) {
      setHasMoreBody(false);
      return;
    }
    const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
    setHasMoreBody(remaining > 12);
  }, []);

  const measureSpot = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selector = getStepSelector(activeStep, vw);
    const el = findTargetElement(selector);
    if (!el) {
      setSpotRect(null);
      return null;
    }
    const reservedBottom = vw <= 760 ? getMobileReservedHeight(popoverRef.current, vh, step, isMinimized) : 0;
    const rect = el.getBoundingClientRect();
    setSpotRect(clampSpotlight(rect, vw, vh, reservedBottom, step));
    return el;
  }, [activeStep, isMinimized, step]);

  useEffect(() => {
    scrolledForStep.current = null;
    if (useApexStore.getState().activeScreen !== activeStep.screen) {
      setActiveScreen(activeStep.screen);
    }
    if (activeStep.hash) {
      if (window.location.hash !== activeStep.hash) {
        window.history.replaceState(null, '', activeStep.hash);
      }
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else if (window.location.hash === '#fetters' || window.location.hash === '#gjallarhorn') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }

    let cancelled = false;
    let tries = 0;
    let retryTimer = 0;
    const settleTimers: number[] = [];

    function locate() {
      if (cancelled) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const el = findTargetElement(getStepSelector(activeStep, vw));
      if (!el) {
        tries += 1;
        if (tries <= 18) {
          retryTimer = window.setTimeout(locate, 70);
        } else {
          setSpotRect(null);
        }
        return;
      }

      if (scrolledForStep.current !== step) {
        scrolledForStep.current = step;
        const rect = el.getBoundingClientRect();
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';

        if (vw <= 760) {
          if (step > 0) {
            const topSafe = 66;
            const reservedBottom = getMobileReservedHeight(popoverRef.current, vh, step, isMinimized);
            const bottomSafe = vh - reservedBottom - 14;
            if (rect.top < topSafe || rect.top > topSafe + 28 || (rect.bottom > bottomSafe && rect.height <= bottomSafe - topSafe)) {
              const targetY = Math.max(0, Math.round(window.scrollY + rect.top - topSafe - 8));
              window.scrollTo({ top: targetY, behavior });
            }
          }
        } else {
          const needsScroll = rect.top < 74 || rect.bottom > vh - 60;
          if (needsScroll) {
            el.scrollIntoView({ behavior, block: 'center', inline: 'nearest' });
          }
        }
      }

      measureSpot();
      settleTimers.push(
        window.setTimeout(() => { if (!cancelled) measureSpot(); }, 180),
        window.setTimeout(() => { if (!cancelled) measureSpot(); }, 460),
      );
    }

    locate();
    const onViewportChange = () => measureSpot();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);

    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      for (const timer of settleTimers) window.clearTimeout(timer);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [activeStep, isMinimized, measureSpot, setActiveScreen, step]);

  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const updateSize = () => {
      const nextW = Math.round(el.offsetWidth);
      const nextH = Math.round(el.offsetHeight);
      setPopoverBox((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }));
      measureSpot();
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [step, confirmMode, isDemo, isMinimized, measureSpot]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [isMinimized, step]);

  useEffect(() => {
    if (isMinimized) {
      setHasMoreBody(false);
      return;
    }
    const rafId = window.requestAnimationFrame(measureBodyOverflow);
    const bodyEl = bodyRef.current;
    const observer = new ResizeObserver(measureBodyOverflow);
    if (bodyEl) {
      observer.observe(bodyEl);
      if (bodyEl.firstElementChild) observer.observe(bodyEl.firstElementChild);
    }
    window.addEventListener('resize', measureBodyOverflow);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', measureBodyOverflow);
    };
  }, [confirmMode, isDemo, isMinimized, measureBodyOverflow, step]);

  const goToStep = useCallback((nextStep: number) => {
    setConfirmMode(null);
    if (nextStep <= 0) setMinimized(false);
    openGuide(nextStep);
  }, [openGuide]);

  const handlePrimaryNext = useCallback(() => {
    const el = bodyRef.current;
    if (el) {
      const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
      if (remaining > 12) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const maxTop = el.scrollHeight - el.clientHeight;
        const targetTop = remaining <= el.clientHeight * 1.15
          ? maxTop
          : Math.min(maxTop, el.scrollTop + Math.max(120, Math.round(el.clientHeight * 0.85)));
        el.scrollTo({ top: targetTop, behavior: reduced ? 'auto' : 'smooth' });
        window.setTimeout(measureBodyOverflow, reduced ? 0 : 280);
        return;
      }
    }
    if (step === TOUR_STEPS.length - 1) finishTour();
    else goToStep(step + 1);
  }, [finishTour, goToStep, measureBodyOverflow, step]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        finishTour();
        return;
      }
      const targetTag = (event.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (isMinimized) {
          if (step < TOUR_STEPS.length - 1) goToStep(step + 1);
        } else {
          handlePrimaryNext();
        }
      } else if (event.key === 'ArrowLeft' && step > 0) {
        event.preventDefault();
        goToStep(step - 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishTour, goToStep, handlePrimaryNext, isMinimized, step]);

  function applyName(nextValue: string) {
    setNameInput(nextValue);
    if (nextValue.trim()) renameProfile(nextValue);
  }

  function pickStarter(target: 'demo' | 'clean') {
    if (target === 'demo') {
      if (isDemo) {
        setConfirmMode(null);
        return;
      }
      if (hasOwnEntries && confirmMode !== 'demo') {
        setConfirmMode('demo');
        return;
      }
      resetToDemoData();
      setNameInput(useApexStore.getState().profile.name);
      setConfirmMode(null);
      return;
    }

    if (!isDemo) {
      setConfirmMode(null);
      return;
    }
    clearAllData();
    if (nameInput.trim()) renameProfile(nameInput);
    setConfirmMode(null);
  }

  const popoverStyle = computePopoverStyle(spotRect, popoverBox.width, popoverBox.height, step, isMinimized);

  return createPortal(
    <div
      className="codex-tour-root"
      data-codex-tour="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-tour-title"
      aria-describedby={isMinimized ? undefined : 'codex-tour-desc'}
    >
      <div className="codex-backdrop" data-dim={!spotRect && !isMinimized} aria-hidden="true" />
      {spotRect && (
        <div
          className="codex-spotlight"
          aria-hidden="true"
          style={{
            top: `${spotRect.top}px`,
            left: `${spotRect.left}px`,
            width: `${spotRect.width}px`,
            height: `${spotRect.height}px`,
          }}
        />
      )}

      <div
        className="codex-popover"
        ref={popoverRef}
        style={popoverStyle}
        data-intro={step === 0}
        data-minimized={isMinimized}
      >
        <header className="codex-popover-head">
          <div className="codex-popover-title-wrap">
            <span className="codex-emblem" aria-hidden="true"><BookOpen size={18} /></span>
            <div className="min-w-0">
              <p className="codex-eyebrow">{activeStep.sectionLabel} · {step + 1}/{TOUR_STEPS.length}</p>
              <h2 id="codex-tour-title">{activeStep.title}</h2>
            </div>
          </div>
          <div className="codex-head-actions">
            {step > 0 && (
              <button
                type="button"
                className="action action-small action-quiet codex-minimize"
                aria-pressed={isMinimized}
                aria-label={isMinimized ? 'Развернуть текст подсказки' : 'Свернуть, чтобы осмотреть экран'}
                title={isMinimized ? 'Показать описание' : 'Свернуть, чтобы рассмотреть экран'}
                onClick={() => setMinimized((prev) => !prev)}
              >
                {isMinimized ? <ChevronUp size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                <span>{isMinimized ? 'Текст' : 'Обзор'}</span>
              </button>
            )}
            {isMinimized && (
              <button
                type="button"
                className="action action-small action-primary"
                onClick={() => (step === TOUR_STEPS.length - 1 ? finishTour() : goToStep(step + 1))}
              >
                {step === TOUR_STEPS.length - 1 ? <Check size={14} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
              </button>
            )}
            <button
              type="button"
              className="action-icon codex-close"
              aria-label="Пропустить тур"
              title="Пропустить тур (Esc)"
              onClick={finishTour}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        {!isMinimized && (
          <>
            <div className="codex-dots" role="tablist" aria-label="Шаги тура">
              {TOUR_STEPS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="codex-dot"
                  aria-label={`Шаг ${index + 1}: ${item.title}`}
                  aria-current={index === step ? 'step' : undefined}
                  data-done={index < step}
                  onClick={() => goToStep(index)}
                />
              ))}
            </div>

            <div className="codex-popover-body-wrap" data-has-more={hasMoreBody}>
              <div
                className="codex-popover-body"
                id="codex-tour-desc"
                ref={bodyRef}
                onScroll={measureBodyOverflow}
              >
              {step === 0 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    <strong>Crona</strong> объединяет карту навыков, привычки и план дня в спокойном ритме без гонки за идеальными цифрами. Сейчас проведём вас по всем живым экранам.
                  </p>

                  <label className="field">
                    <span>Как к вам обращаться в атласе</span>
                    <input
                      className="control"
                      value={nameInput}
                      maxLength={48}
                      placeholder="Например, Тимофей"
                      onChange={(event) => applyName(event.target.value)}
                    />
                  </label>

                  <div className="codex-choice-grid">
                    <button
                      type="button"
                      className="codex-choice-card"
                      data-active={isDemo}
                      onClick={() => pickStarter('demo')}
                    >
                      <div className="codex-choice-head">
                        <Compass size={16} aria-hidden="true" />
                        <strong>Демо-пример</strong>
                        {isDemo && <span className="badge badge-done"><Check size={11} aria-hidden="true" /> Активно</span>}
                      </div>
                      <p>Готовые миры, задачи, привычки и Оковы для наглядного тура по вкладкам.</p>
                    </button>

                    <button
                      type="button"
                      className="codex-choice-card"
                      data-active={!isDemo}
                      onClick={() => pickStarter('clean')}
                    >
                      <div className="codex-choice-head">
                        <Sparkles size={16} aria-hidden="true" />
                        <strong>Чистый атлас</strong>
                        {!isDemo && <span className="badge badge-done"><Check size={11} aria-hidden="true" /> Активно</span>}
                      </div>
                      <p>Пустой старт — сразу строите карту под себя без учебных примеров.</p>
                    </button>
                  </div>

                  {confirmMode === 'demo' && (
                    <div className="codex-confirm" role="alert">
                      <p>Переключение на демо заменит ваши текущие локальные записи.</p>
                      <div className="codex-confirm-actions">
                        <button type="button" className="action action-small action-quiet" onClick={() => setConfirmMode(null)}>Отмена</button>
                        <button type="button" className="action action-small action-primary" onClick={() => {
                          resetToDemoData();
                          setNameInput(useApexStore.getState().profile.name);
                          setConfirmMode(null);
                        }}>Загрузить демо</button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {step === 1 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    На главном экране собирается фокус дня: не больше трёх приоритетов в <strong>«Большой тройке»</strong>, ближайший шаг и вечерний ритуал.
                  </p>
                  <ul className="codex-points">
                    <li><strong>Биврёст и Прогресс:</strong> показывает баланс внимания между сферами жизни.</li>
                    <li><FimbulwinterSigil size={15} /> <strong>Вороны Хугин и Мунин:</strong> вечером помогают записать главный итог и наметить первый шаг на завтра.</li>
                    <li><strong>Фимбульвинтер:</strong> после 3 дней тишины мягко убирает просроченные дела в «На потом» без штрафов.</li>
                  </ul>
                </div>
              )}

              {step === 2 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    <strong>Иггдрасиль</strong> — Мировое Древо, чьи ветви объединяют <strong>9 миров</strong> (ваши ключевые сферы жизни).
                  </p>
                  <ul className="codex-points">
                    <li><GitBranch size={15} /> <strong>Миры, ветви и связи:</strong> нажимайте на любой мир на карте, чтобы увидеть ветви и листья навыков; нити показывают, какие шаги открывают следующие.</li>
                    <li><Sparkles size={15} /> <strong>Копьё Гунгнир и Библиотека:</strong> кнопка «+ Навык» добавляет свой навык, а все идеи хранятся в «Моих навыках».</li>
                    <li><Timer size={15} /> <strong>XP — мера внимания:</strong> опыт фиксирует реальную практику и позволяет в один клик отправить навык в План или Фокус.</li>
                  </ul>
                </div>
              )}

              {step === 3 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    <strong>Гьяллархорн</strong> отвечает за созидательные ритуалы, которые хочется встроить в жизнь (до 3 активных привычек за раз).
                  </p>
                  <ul className="codex-points">
                    <li><Wind size={15} /> <strong>Версия на 2 минуты:</strong> у каждой привычки есть короткий минимум на случай усталости — чтобы сохранить ритм, не выгорая.</li>
                    <li><Compass size={15} /> <strong>Дневник самочувствия:</strong> отмечайте энергию, фокус и стресс, чтобы видеть, как привычки влияют на состояние.</li>
                  </ul>
                </div>
              )}

              {step === 4 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    <strong>Легенда о волке Фенрире:</strong> боги не удержали его стальными цепями — сработала только тонкая волшебная лента <strong>Глейпнир</strong> из шести невозможных вещей.
                  </p>
                  <ol className="codex-strands-mini">
                    {GLEIPNIR_STRANDS.map((strand) => (
                      <li key={strand.days}>
                        <strong>{strand.days} дн.</strong>
                        <span>{strand.name}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="codex-note">
                    Каждый чистый день вплетает новую нить в золотой обруч медальона и подсчитывает сбережённое время и деньги.
                  </p>
                </div>
              )}

              {step === 5 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    <strong>Легенда о Сигюн:</strong> богиня держит чашу над каплями яда, не давая огню коснуться лица. Точно так же острая тяга держится на пике всего <strong>90–120 секунд</strong>.
                  </p>
                  <ul className="codex-points">
                    <li><Flame size={15} /> <strong>«Тянет · Чаша Сигюн»:</strong> запускает 2-минутный таймер дыхания <code>4-4-4</code> («Вдох — Пауза — Выдох») и подсказывает вашу «замену на 2 минуты» (<strong>+{URGE_XP_REWARD} XP</strong>).</li>
                    <li><RatatoskrSigil size={15} /> <strong>«Уловки Локи»:</strong> собирает ваши частые отговорки («один раз», «я устал») и показывает опасное время суток.</li>
                    <li><Shield size={15} /> <strong>«Фенрир рванулся»:</strong> честно начинает отсчёт заново, но <strong>ваш рекорд дней сохраняется</strong>.</li>
                  </ul>
                </div>
              )}

              {step === 6 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    Во вкладке <strong>«План»</strong> задачи распределяются по часам дня или лежат в спокойной очереди <strong>«На потом»</strong> — можно использовать готовые шаблоны дня.
                  </p>
                  <ul className="codex-points">
                    <li><CalendarDays size={15} /> <strong>4 ритма таймера фокуса:</strong> «По задаче», «Помодоро 25/5», «Глубокий блок 50/10» и «Ультрадианный 90/20».</li>
                    <li><Wind size={15} /> <strong>Отдых и NSDR:</strong> перерывы с дыхательным вздохом, взглядом вдаль, разминкой, NSDR, тишиной и Power Nap прямо из таймера или по <code>Ctrl K</code>.</li>
                  </ul>
                </div>
              )}

              {step === 7 && (
                <div className="codex-stack">
                  <p className="codex-lead">
                    В <strong>«Итогах»</strong> живёт 12-недельная <strong>Летопись активности</strong> — радиальный календарь задач, привычек и времени фокуса.
                  </p>
                  <ul className="codex-points">
                    <li><strong>Нить Норн:</strong> еженедельная рефлексия трёх Норн — <em>Урд</em> (что вышло), <em>Верданди</em> (причины сбоев) и <em>Скульд</em> (один шаг на следующую неделю).</li>
                    <li><MimirWellSigil size={15} /> <strong>Источник Мимира («ИИ» в шапке):</strong> советник видит открытый раздел, а блок галочек позволяет выбрать, какие данные ему показывать.</li>
                    <li><BookOpen size={15} /> <strong>Кнопка «Гайд» в шапке:</strong> этот интерактивный тур можно снова запустить в любой момент.</li>
                  </ul>
                </div>
              )}
              </div>
            </div>

            <footer className="codex-footer">
              <button
                type="button"
                className="action action-small action-quiet codex-skip-btn"
                onClick={finishTour}
              >
                Пропустить
              </button>

              <div className="codex-footer-nav">
                {step > 0 && (
                  <button
                    type="button"
                    className="action action-small"
                    onClick={() => goToStep(step - 1)}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> Назад
                  </button>
                )}

                {hasMoreBody ? (
                  <button
                    type="button"
                    className="action action-small action-primary"
                    onClick={handlePrimaryNext}
                  >
                    Далее <ChevronDown size={15} aria-hidden="true" />
                  </button>
                ) : step === TOUR_STEPS.length - 1 ? (
                  <>
                    <button
                      type="button"
                      className="action action-small action-violet"
                      onClick={() => {
                        finishTour();
                        openAssistant();
                      }}
                    >
                      <MimirWellSigil size={15} /> Мимир
                    </button>
                    <button type="button" className="action action-small action-primary" onClick={finishTour}>
                      <Check size={15} aria-hidden="true" /> Завершить тур
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="action action-small action-primary"
                    onClick={handlePrimaryNext}
                  >
                    {step === 0 ? 'Начать тур' : 'Далее'} <ChevronRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
