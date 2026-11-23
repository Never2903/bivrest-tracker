import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronDown, Pause, Play, RotateCcw } from 'lucide-react';
import type { HabitChain } from '../../types/apex';
import { LOKI_WHISPERS, URGE_XP_REWARD } from '../../utils/fetters';
import { Dialog } from '../ui/Dialog';
import { fettersArt, FettersCorners } from './FettersVisuals';
import './sigynBowl.css';

const BREATH_DURATION = 120_000;
const DROP_DURATION = 640;
const EXIT_DURATION = 210;
const BREATH_PHASES = ['Вдох', 'Пауза', 'Выдох'];

interface BreathTimer {
  elapsed: number;
  startedAt: number | null;
}

function elapsedAt(timer: BreathTimer, now: number) {
  const runningTime = timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt);
  return Math.min(BREATH_DURATION, timer.elapsed + runningTime);
}

export function SigynBowlDialog({ chain, onResist, onClose }: {
  chain: HabitChain;
  onResist: (excuse: string, usedTimer: boolean) => boolean;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [now, setNow] = useState(() => performance.now());
  const [timer, setTimer] = useState<BreathTimer>(() => ({ elapsed: 0, startedAt: now }));
  const [excuse, setExcuse] = useState('');
  const [catchState, setCatchState] = useState<'ready' | 'falling' | 'caught'>('ready');
  const saved = useRef(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState('');
  const closeTimer = useRef<number>();
  const elapsed = elapsedAt(timer, now);
  const remaining = Math.ceil((BREATH_DURATION - elapsed) / 1000);
  const canInteract = catchState === 'ready' && !closing;
  const running = canInteract && timer.startedAt !== null && remaining > 0;
  const breathPhase = Math.floor(elapsed / 4000) % BREATH_PHASES.length;
  const clock = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (!running) return;
    const refresh = () => setNow(performance.now());
    const interval = window.setInterval(refresh, 200);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [running]);

  useEffect(() => {
    if (catchState !== 'falling') return;
    const impact = window.setTimeout(() => setCatchState('caught'), DROP_DURATION);
    return () => window.clearTimeout(impact);
  }, [catchState]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function toggleTimer() {
    const timestamp = performance.now();
    const exactElapsed = elapsedAt(timer, timestamp);
    setNow(timestamp);
    setTimer(running
      ? { elapsed: exactElapsed, startedAt: null }
      : { elapsed: exactElapsed === BREATH_DURATION ? 0 : exactElapsed, startedAt: timestamp });
  }

  function close() {
    if (closeTimer.current !== undefined) return;
    if (reduced) {
      onClose();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, EXIT_DURATION);
  }

  function catchDrop() {
    if (closing || catchState === 'falling') return;
    if (catchState === 'caught') {
      close();
      return;
    }
    if (saved.current) return;
    saved.current = true;
    const exactElapsed = elapsedAt(timer, performance.now());
    if (!onResist(excuse, exactElapsed >= 1000)) {
      saved.current = false;
      setError('Эти оковы сейчас недоступны.');
      return;
    }
    setError('');
    setTimer({ elapsed: exactElapsed, startedAt: null });
    setCatchState(reduced ? 'caught' : 'falling');
  }

  function whisperButton({ label, text }: (typeof LOKI_WHISPERS)[number]) {
    return (
      <button key={text} type="button" className="ft-ornate-button ft-whisper"
        aria-pressed={excuse === text} disabled={!canInteract} onClick={() => setExcuse(excuse === text ? '' : text)}
        title={text}>
        <FettersCorners /> {label}
      </button>
    );
  }

  return (
    <Dialog title="Чаша Сигюн" emblem={false} onClose={close}
      className={closing ? 'ft-sigyn-dialog ft-sigyn-closing' : 'ft-sigyn-dialog'}
      style={{ '--ft-drop-duration': DROP_DURATION + 'ms', '--ft-close-duration': EXIT_DURATION + 'ms' } as CSSProperties}>
      <FettersCorners />
      <img className="ft-dialog-crest" src={fettersArt + 'crest.webp'} alt="" width="920" height="221" />
      <section className="ft-breath-dial" aria-label="Дыхание в ритме 4–4–4"
        data-breath={running ? breathPhase : undefined} data-catch={catchState}>
        <div className="ft-breath-aura" aria-hidden="true" />
        <div className="ft-breath-ring" aria-hidden="true" style={{
          '--ft-breath-sweep': 360 * (1 - elapsed / BREATH_DURATION) + 'deg',
        } as CSSProperties} />
        <p className="ft-breath-phase ft-line-label" role="status">
          {catchState === 'caught' ? 'Капля поймана' : catchState === 'falling' ? 'Капля падает' : running
            ? BREATH_PHASES[breathPhase] : remaining === 0 ? 'Две минуты прошли' : 'На паузе'}
        </p>
        <div className="ft-bowl-vessel" aria-hidden="true">
          <img className="ft-bowl-image" src={fettersArt + 'bowl.webp'} alt="" width="720" height="412" />
          <div className="ft-bowl-water">
            <img className="ft-drop" src={fettersArt + 'drop.webp'} alt="" width="66" height="142" />
            {catchState === 'caught' && <span className="ft-splash">
              <i className="ft-splash-light" />
              <i className="ft-ripple" /><i className="ft-ripple" /><i className="ft-ripple" />
              <i className="ft-splash-bead" /><i className="ft-splash-bead" /><i className="ft-splash-bead" />
            </span>}
          </div>
        </div>
        <div className="ft-breath-controls">
          <p className="ft-breath-clock" role="timer" aria-label="Оставшееся время">{clock}</p>
          <p className="ft-breath-rhythm ft-line-label">Ритм 4–4–4</p>
          {canInteract && <button className="ft-timer-toggle" type="button" onClick={toggleTimer}>
            {running ? <Pause size={14} aria-hidden="true" /> : remaining === 0 ? <RotateCcw size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {running ? 'Пауза' : remaining === 0 ? 'Начать заново' : 'Продолжить'}
          </button>}
        </div>
      </section>

      <section className="ft-sigyn-copy" aria-label={chain.title}>
        <div className="ft-sigyn-replacement">
          <h3 className="ft-line-label">Замена на 2 минуты</h3>
          <p>{chain.replacement}</p>
        </div>
        <div className="ft-whispers">
          <h3 className="ft-line-label">Шёпот Локи</h3>
          <div className="ft-whisper-row" role="group" aria-label="Выбрать причину порыва">
            {LOKI_WHISPERS.slice(0, 3).map(whisperButton)}
          </div>
          <details className="ft-extra-whispers">
            <summary>Другие причины <ChevronDown size={14} aria-hidden="true" /></summary>
            <div className="ft-whisper-row" role="group" aria-label="Другие причины порыва">
              {LOKI_WHISPERS.slice(3).map(whisperButton)}
            </div>
            <label className="field">
              Свой вариант
              <input className="control" maxLength={140} value={excuse} disabled={!canInteract}
                onChange={(event) => setExcuse(event.target.value)} />
            </label>
          </details>
        </div>
        <button type="button" className="ft-ornate-button ft-bowl-catch" onClick={catchDrop}
          aria-disabled={catchState === 'falling' || closing} data-catch={catchState}>
          <FettersCorners />
          <span>{catchState === 'caught' ? 'Вернуться к оковам' : 'Устоял · поймать каплю'}</span>
          <strong>+{URGE_XP_REWARD} XP</strong>
        </button>
        {catchState === 'caught' && <p className="sr-only" role="status">Порыв записан. Получено {URGE_XP_REWARD} XP.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </section>
    </Dialog>
  );
}
