import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BookOpen, Check, ChevronDown, Download, Flame, Monitor, Plus, SlidersHorizontal, Upload } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { useCloudStatus } from '../../sync/cloud';
import type { Theme } from '../../types/apex';
import { getTodayISO } from '../../utils/date';
import { Dialog } from '../ui/Dialog';
import { AVAILABLE_ICON_NAMES } from '../ui/DynamicIcon';
import { FimbulwinterSigil } from '../ui/NorseSigils';
import { CloudSettings } from './CloudSettings';
import { RagnarokSettings } from './RagnarokSettings';

const themes = [
  { value: 'dark', label: 'Звёздная ночь', mode: 'Тёмная тема', description: 'Чернильно-синее небо и тёплое золото' },
  { value: 'light', label: 'Северный пергамент', mode: 'Светлая тема', description: 'Слоновая кость, чернила и бронза' },
  { value: 'glass', label: 'Полярное сияние', mode: 'Тёмная тема', description: 'Бирюза и глубокое стекло' },
] satisfies { value: Theme; label: string; mode: string; description: string }[];

export function SettingsModal() {
  const open = useApexStore((state) => state.isSettingsOpen);
  const setOpen = useApexStore((state) => state.setSettingsOpen);
  return open ? <Settings onClose={() => setOpen(false)} /> : null;
}

function Settings({ onClose }: { onClose: () => void }) {
  const { scope, canEdit } = useCloudStatus();
  const inCloud = scope !== 'device';
  const theme = useApexStore((state) => state.theme);
  const profileName = useApexStore((state) => state.profile.name);
  const renameProfile = useApexStore((state) => state.renameProfile);
  const setTheme = useApexStore((state) => state.setTheme);
  const openGuide = useApexStore((state) => state.openGuide);
  const fimbulwinterPreview = useApexStore((state) => state.fimbulwinterPreview);
  const setFimbulwinterPreview = useApexStore((state) => state.setFimbulwinterPreview);
  const navigate = useApexStore((state) => state.setActiveScreen);
  const exportBackup = useApexStore((state) => state.exportBackupJson);
  const importBackup = useApexStore((state) => state.importBackupJson);
  const resetDemo = useApexStore((state) => state.resetToDemoData);
  const clear = useApexStore((state) => state.clearAllData);
  const tasks = useApexStore((state) => state.tasks);
  const habits = useApexStore((state) => state.habits);
  const checkIns = useApexStore((state) => state.checkIns);
  const reflections = useApexStore((state) => state.reflections);
  const skills = useApexStore((state) => state.skills);
  const crownLayout = useApexStore((state) => state.crownLayout);
  const weeklyReviews = useApexStore((state) => state.weeklyReviews);
  const [tab, setTab] = useState<'general' | 'ragnarok'>('general');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<'demo' | 'clear' | 'import' | null>(null);
  const [pending, setPending] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const ragnarok = canEdit && tab === 'ragnarok';
  const hasEntries = Boolean(tasks.length || habits.length || checkIns.length || Object.keys(reflections).length || Object.keys(weeklyReviews).length
    || Object.keys(crownLayout).length || skills.some((item) => item.history.length));

  function download() {
    const url = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `apex-os-${getTodayISO()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setError('');
    setStatus('Копия подготовлена');
  }

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setPending(await file.text());
      setConfirm('import');
      setError('');
    } catch {
      setError('Не удалось прочитать файл.');
    }
  }

  function apply() {
    if (confirm === 'import') {
      const result = importBackup(pending);
      if (!result.ok) { setError(result.error ?? 'Не удалось восстановить копию.'); return; }
      setStatus('Данные восстановлены');
    } else if (confirm === 'demo') {
      resetDemo();
      onClose();
    } else if (confirm === 'clear') {
      clear();
      onClose();
    }
    setPending('');
    setConfirm(null);
  }

  return (
    <Dialog title="Настройки" description="Синхронизация, оформление и данные." className={ragnarok ? 'ragnarok-dialog' : undefined} onClose={onClose}>
      {canEdit && <div className="ragnarok-tabs" role="tablist" aria-label="Разделы настроек" onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' || (event.key !== 'End' && ragnarok) ? 'general' : 'ragnarok';
        setTab(next);
        event.currentTarget.querySelector<HTMLButtonElement>(`#settings-tab-${next}`)?.focus();
      }}>
        <button type="button" className="action action-small" role="tab" id="settings-tab-general" aria-selected={!ragnarok} aria-controls="settings-tab-panel" tabIndex={ragnarok ? -1 : 0} onClick={() => setTab('general')}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Основные
        </button>
        <button type="button" className="action action-small ragnarok-tab" role="tab" id="settings-tab-ragnarok" aria-selected={ragnarok} aria-controls="settings-tab-panel" tabIndex={ragnarok ? 0 : -1} onClick={() => setTab('ragnarok')}>
          <Flame size={16} aria-hidden="true" /> Рагнарёк
        </button>
      </div>}
      {ragnarok ? <div id="settings-tab-panel" role="tabpanel" aria-labelledby="settings-tab-ragnarok">
        <RagnarokSettings key={scope} scope={scope} onBackup={download} backupStatus={status} onClose={onClose} />
      </div> : <div className="grid gap-4" id={canEdit ? 'settings-tab-panel' : undefined} role={canEdit ? 'tabpanel' : undefined} aria-labelledby={canEdit ? 'settings-tab-general' : undefined}>
        <CloudSettings />
        {canEdit && <div key={scope} className="grid gap-4">
        <details className="disclosure quiet-border border-b pb-2">
          <summary className="section-title"><span>Профиль</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <label className="field pb-2">Имя на главной<input className="control" key={profileName} defaultValue={profileName} maxLength={64} onBlur={(event) => {
            renameProfile(event.target.value);
            event.target.value = useApexStore.getState().profile.name;
          }} /><small>Имя сохраняется, когда вы выходите из поля.</small></label>
        </details>
        <section aria-labelledby="theme-title">
          <h3 className="section-title mb-2" id="theme-title">Оформление</h3>
          <p className="secondary mb-3 text-xs">Тема не меняет ваши записи. Иггдрасиль остаётся ночной картой в любом оформлении.</p>
          <div className="grid gap-2" role="group" aria-label="Тема интерфейса">
            {themes.map(({ value, label, mode, description }) => (
              <button type="button" key={value} aria-pressed={theme === value} onClick={() => setTheme(value)} className="theme-option flex items-center gap-3 p-2.5">
                <span className="theme-swatch shrink-0" data-preset={value} aria-hidden="true"><span /><span /><span /></span>
                <span className="min-w-0 flex-1">
                  <span className="eyebrow block">{mode}</span>
                  <span className="row-title block">{label}</span>
                  <span className="secondary mt-0.5 block text-[11px]">{description}</span>
                </span>
                {theme === value && <Check className="brand-text shrink-0" size={17} aria-hidden="true" />}
              </button>
            ))}
            <button type="button" className={`action action-small justify-self-start ${theme === 'system' ? 'action-violet' : 'action-quiet'}`} aria-pressed={theme === 'system'} onClick={() => setTheme('system')}>
              <Monitor size={15} aria-hidden="true" /> Как в системе
            </button>
          </div>
        </section>
        <div className="inset flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="row-title">Кодекс Кроны</p>
            <p className="secondary text-xs">Гайд по интерфейсу, Древу Иггдрасиль и легендам Оков Фенрира.</p>
          </div>
          <button
            type="button"
            className="action action-small"
            onClick={() => {
              openGuide(0);
              onClose();
            }}
          >
            <BookOpen size={15} aria-hidden="true" /> Открыть гайд и легенды
          </button>
        </div>
        <div className="inset flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="row-title">Фимбульвинтер</p>
            <p className="secondary text-xs">Мягкий возврат на экране «Сегодня» после 3 дней тишины.</p>
          </div>
          {fimbulwinterPreview ? (
            <button type="button" className="action action-small" onClick={() => setFimbulwinterPreview(false)}>
              Скрыть предпросмотр
            </button>
          ) : (
            <button
              type="button"
              className="action action-small"
              onClick={() => {
                setFimbulwinterPreview(true);
                navigate('dashboard');
                onClose();
              }}
            >
              <FimbulwinterSigil size={15} /> Предпросмотр
            </button>
          )}
        </div>
        <details className="disclosure quiet-border border-t">
          <summary className="section-title"><span>Сферы и цели</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <SphereSettings />
        </details>
        <details className="disclosure quiet-border border-t">
          <summary className="section-title"><span>Копии и демонстрация</span><ChevronDown className="subtle" size={16} aria-hidden="true" /></summary>
          <p className="secondary mb-3 text-xs">Копия включает личные заметки и историю. Храните её в доверенном месте.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="action action-small" onClick={download}><Download size={15} aria-hidden="true" /> Сохранить копию</button>
            <button type="button" className="action action-small" onClick={() => fileRef.current?.click()}><Upload size={15} aria-hidden="true" /> Восстановить</button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={(event) => { void load(event); }} hidden />
            {!inCloud && <button type="button" className="action action-small" onClick={() => { if (hasEntries) setConfirm('demo'); else { resetDemo(); onClose(); } }}>Открыть демо</button>}
            <button type="button" className="action action-small action-danger" onClick={() => setConfirm('clear')}>Очистить данные</button>
          </div>
          {confirm && <div className="inset mt-3 p-3 text-sm">
            <p>{confirm === 'clear' ? 'Записи и изменения Иггдрасиля будут удалены.' : 'Текущие данные будут заменены. Если они нужны, сначала сохраните копию.'} {inCloud && 'Изменение применяется ко всем устройствам этого аккаунта.'}</p>
            <div className="mt-2 flex flex-wrap justify-end gap-2"><button type="button" className="action action-small" onClick={() => { setPending(''); setConfirm(null); setError(''); }}>Отмена</button><button type="button" className="action action-small action-danger" onClick={apply}>Подтвердить</button></div>
          </div>}
          {error && <p className="form-error mt-2 text-sm" role="alert">{error}</p>}
          <p className="success-text mt-2 text-xs" role="status">{status}</p>
        </details>
        </div>}
      </div>}
    </Dialog>
  );
}

function SphereSettings() {
  const spheres = useApexStore((state) => state.spheres);
  const update = useApexStore((state) => state.updateSphere);
  const add = useApexStore((state) => state.addSphere);
  const remove = useApexStore((state) => state.deleteSphere);
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    add({ name: name.trim(), targetHoursPerWeek: 2, icon: 'Compass', color: '#7c8192' });
    setName('');
  }

  return (
    <>
      <ul className="grid gap-2">{spheres.map((sphere) => (
        <li key={sphere.id} className="inset grid gap-2 p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
            <label className="field">Сфера<input className="control" key={sphere.name} aria-label={`Название сферы: ${sphere.id}`} defaultValue={sphere.name} maxLength={55} onBlur={(event) => {
              const next = event.target.value.trim();
              if (next) update(sphere.id, { name: next });
              else event.target.value = sphere.name;
            }} /></label>
            <label className="field">Часов в неделю<input className="control tabular" aria-label={`Часов в неделю: ${sphere.name}`} type="number" min={0} max={80} value={sphere.targetHoursPerWeek} onChange={(event) => update(sphere.id, { targetHoursPerWeek: Math.min(80, Math.max(0, Number(event.target.value))) })} /></label>
          </div>
          <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
            <label className="field">Цвет<input className="control" type="color" aria-label={`Цвет: ${sphere.name}`} value={sphere.color} onChange={(event) => update(sphere.id, { color: event.target.value })} /></label>
            <label className="field">Значок<select className="control" value={sphere.icon} onChange={(event) => update(sphere.id, { icon: event.target.value })}>{Array.from(new Set([sphere.icon, ...AVAILABLE_ICON_NAMES])).map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
          </div>
          <label className="field">Описание сферы<input className="control" key={sphere.description} defaultValue={sphere.description ?? ''} maxLength={160} onBlur={(event) => update(sphere.id, { description: event.target.value.trim() })} /></label>
          {confirm === sphere.id ? <div className="flex flex-wrap gap-2 text-xs"><span className="secondary w-full">Записи останутся и перейдут в другую сферу.</span><button type="button" className="action action-small" onClick={() => setConfirm(null)}>Оставить</button><button type="button" className="action action-small action-danger" onClick={() => { remove(sphere.id); setConfirm(null); }}>Удалить сферу</button></div> :
            spheres.length > 1 && <button type="button" className="action action-small action-quiet justify-self-start" onClick={() => setConfirm(sphere.id)}>Удалить</button>}
        </li>
      ))}</ul>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="field min-w-[9rem] flex-1">Новая сфера<input className="control" value={name} onChange={(event) => setName(event.target.value)} placeholder="Название" required maxLength={55} /></label>
        <button type="submit" className="action"><Plus size={15} aria-hidden="true" /> Добавить</button>
      </form>
    </>
  );
}
