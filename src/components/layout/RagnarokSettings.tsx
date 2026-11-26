import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, Check, Download, Flame, GitBranch, Sprout } from 'lucide-react';
import { getRagnarokCounts, RAGNAROK_SECTIONS, type RagnarokSection } from '../../store/ragnarok';
import { useApexStore } from '../../store/useApexStore';
import { useCloudStatus } from '../../sync/cloud';
import './ragnarok.css';

const art = `${import.meta.env.BASE_URL}crown/`;
const confirmationWord = 'РАГНАРЁК';
const burnDuration = 2550;
const options = {
  worlds: { label: 'Миры', description: 'Карта и ветви Иггдрасиля. Добавленные навыки останутся в библиотеке.', icon: GitBranch },
  schedule: { label: 'Расписание', description: 'Все задачи, включая «На потом», и время фокуса по ним.', icon: CalendarDays },
  skills: { label: 'Навыки', description: 'Библиотека, узлы дерева, архив и история XP навыков.', icon: Sprout },
};

type Stage = 'intro' | 'select' | 'confirm' | 'burning' | 'done';
type Selection = readonly RagnarokSection[];

export function RagnarokSettings({ scope, onBackup, backupStatus, onClose }: { scope: string; onBackup: () => void; backupStatus: string; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>('intro');
  const [selected, setSelected] = useState<Selection>([]);
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState<Selection>([]);
  const confirmedWorkspace = useRef<ReturnType<typeof useApexStore.getState> | null>(null);
  const focus = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const skills = useApexStore((state) => state.skills);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const tasks = useApexStore((state) => state.tasks);
  const counts = useMemo(() => getRagnarokCounts({ skills, crownLayout, tasks }), [skills, crownLayout, tasks]);
  const available = RAGNAROK_SECTIONS.filter((section) => counts[section] > 0);
  const checked = available.filter((section) => selected.includes(section));
  const ready = word.trim().toLocaleUpperCase('ru').replace('Е', 'Ё') === confirmationWord;

  useEffect(() => {
    if (stage !== 'intro') focus.current?.focus();
    if (stage !== 'burning') return;
    const timer = window.setTimeout(() => setStage('done'), burnDuration);
    return () => window.clearTimeout(timer);
  }, [stage]);

  function choose(section: RagnarokSection) {
    setSelected((previous) => previous.includes(section) ? previous.filter((item) => item !== section) : [...previous, section]);
    setError('');
  }

  function review() {
    confirmedWorkspace.current = useApexStore.getState();
    setSelected(checked);
    setWord('');
    setStage('confirm');
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || stage !== 'confirm' || !ready || !selected.length) return;
    const cloud = useCloudStatus.getState();
    const state = useApexStore.getState();
    const reviewed = confirmedWorkspace.current;
    if (!cloud.canEdit || cloud.scope !== scope || !reviewed
      || (selected.includes('schedule') && reviewed.tasks !== state.tasks)
      || (selected.some((section) => section !== 'schedule') && (reviewed.skills !== state.skills || reviewed.crownLayout !== state.crownLayout))) {
      setError('Данные изменились во время подтверждения. Проверьте разделы ещё раз.');
      setStage('select');
      return;
    }
    submitting.current = true;
    const result = state.applyRagnarok(selected);
    if (!result.ok) {
      submitting.current = false;
      setError(result.error);
      setStage('select');
      return;
    }
    setRemoved(selected);
    setStage(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'burning');
  }

  if (stage === 'intro') return (
    <section className="ragnarok-fjord" aria-labelledby="ragnarok-title">
      <div className="ragnarok-hero">
        <img className="ragnarok-hero-medal" src={`${art}ragnarok-medallion.webp`} alt="" />
        <div>
          <h3 id="ragnarok-title" className="ragnarok-title">Рагнарёк</h3>
          <p>Очистите миры, расписание и навыки после демонстрации или начните с чистого листа.</p>
          <button className="ragnarok-button ragnarok-primary" type="button" onClick={() => setStage('select')}>Открыть сброс <ArrowRight size={20} aria-hidden="true" /></button>
        </div>
      </div>
    </section>
  );

  if (stage === 'select') return (
    <section className="ragnarok-scene ragnarok-select" aria-labelledby="ragnarok-title">
      <header className="ragnarok-scene-heading">
        <div>
          <h3 id="ragnarok-title" className="ragnarok-title" tabIndex={-1} ref={(element) => { focus.current = element; }}>Рагнарёк</h3>
          <p>Выберите, какие данные удалить.</p>
        </div>
        <button type="button" className="ragnarok-button" onClick={onBackup}><Download size={17} aria-hidden="true" /> Сохранить копию</button>
      </header>
      {available.length ? (
        <fieldset className="ragnarok-picks">
          <legend className="sr-only">Разделы для сброса</legend>
          {RAGNAROK_SECTIONS.map((section) => (
            <label key={section} className="ragnarok-pick" data-selected={checked.includes(section)} data-empty={!counts[section]}>
              <RagnarokMedal section={section} />
              <span className="ragnarok-pick-name">
                <input type="checkbox" checked={checked.includes(section)} disabled={!counts[section]} onChange={() => choose(section)} />
                {options[section].label} <span className="ragnarok-count">{counts[section]}</span>
              </span>
              <span className="ragnarok-pick-description">{options[section].description}</span>
            </label>
          ))}
        </fieldset>
      ) : <p className="ragnarok-empty" role="status">Миры, расписание и навыки уже очищены.</p>}
      {(backupStatus || error) && <p className="ragnarok-feedback" role={error ? 'alert' : 'status'}>{error || backupStatus}</p>}
      <footer className="ragnarok-actions">
        <button type="button" className="ragnarok-button" onClick={() => setStage('intro')}>Назад</button>
        {available.length > 1 && <button type="button" className="ragnarok-button" onClick={() => setSelected(checked.length === available.length ? [] : available)}>
          {checked.length === available.length ? 'Снять выбор' : 'Выбрать всё'}
        </button>}
        <button type="button" className="ragnarok-button ragnarok-primary" onClick={review} disabled={!checked.length}>
          Продолжить <ArrowRight size={17} aria-hidden="true" />
        </button>
      </footer>
    </section>
  );

  if (stage === 'confirm') return (
    <section className="ragnarok-scene ragnarok-confirm" aria-labelledby="ragnarok-title">
      <img src={`${art}library-corner.webp`} className="ragnarok-corner" alt="" />
      <img src={`${art}library-corner.webp`} className="ragnarok-corner ragnarok-corner-right" alt="" />
      <form className="ragnarok-confirm-form" onSubmit={confirm}>
        <h3 id="ragnarok-title" className="ragnarok-title">Рагнарёк</h3>
        <h4>Подтвердите сброс</h4>
        <p className="ragnarok-selection">{selected.map((section) => `${options[section].label} (${counts[section]})`).join(' · ')}</p>
        <div className="ragnarok-divider" aria-hidden="true" />
        <p className="ragnarok-warning">Выбранные данные будут удалены. Восстановить их можно из резервной копии.{scope !== 'device' && ' Изменение синхронизируется на других устройствах этого аккаунта.'}</p>
        <label className="ragnarok-field">
          <span>Введите <strong>{confirmationWord}</strong> для подтверждения</span>
          <input ref={(element) => { focus.current = element; }} value={word} onChange={(event) => setWord(event.target.value)} autoComplete="off" spellCheck={false} autoCapitalize="characters" maxLength={24} />
        </label>
        <footer className="ragnarok-actions">
          <button type="button" className="ragnarok-button" onClick={() => setStage('select')}>Отмена</button>
          <button type="submit" className="ragnarok-button ragnarok-primary" disabled={!ready}><Flame size={18} aria-hidden="true" /> Сбросить данные</button>
        </footer>
      </form>
    </section>
  );

  return (
    <section className="ragnarok-scene ragnarok-finale" data-stage={stage} aria-labelledby="ragnarok-title">
      <div className="ragnarok-embers" aria-hidden="true">
        {stage === 'burning' && Array.from({ length: 28 }, (_, index) => <i key={index} style={{
          '--x': `${(index * 37) % 100}%`, '--delay': `${(index * 107) % 720}ms`, '--drift': `${((index * 23) % 130) - 65}px`, '--size': `${2 + (index * 11) % 4}px`,
        } as CSSProperties} />)}
      </div>
      <h3 id="ragnarok-title" className="ragnarok-title" tabIndex={-1} ref={(element) => { focus.current = element; }}>Рагнарёк</h3>
      <ul className="ragnarok-remnants" aria-label="Разделы, выбранные для сброса">
        {removed.map((section, index) => <li key={section} style={{ '--delay': `${index * 150}ms` } as CSSProperties}>
          <span className="ragnarok-burning-medal"><RagnarokMedal section={section} /></span>
          <span className="ragnarok-remnant-name">{stage === 'done' && <Check size={17} aria-hidden="true" />} {options[section].label}</span>
        </li>)}
      </ul>
      <div className="ragnarok-finale-status" role="status">{stage === 'burning' ? 'Пламя Суртура…' : 'Сброс завершён'}</div>
      <footer className="ragnarok-actions">
        {stage === 'done' && <>
          <button type="button" className="ragnarok-button" onClick={() => {
            setSelected([]);
            setRemoved([]);
            setWord('');
            confirmedWorkspace.current = null;
            submitting.current = false;
            setStage('select');
          }}>К разделам</button>
          <button type="button" className="ragnarok-button ragnarok-primary" onClick={onClose}>Готово <Check size={18} aria-hidden="true" /></button>
        </>}
      </footer>
    </section>
  );
}

function RagnarokMedal({ section }: { section: RagnarokSection }) {
  const Icon = options[section].icon;
  return <span className="ragnarok-medal" aria-hidden="true"><Icon strokeWidth={1.4} /><img src={`${art}chronicle-medallion.webp`} alt="" /></span>;
}
