import { useState, type KeyboardEvent } from 'react';
import { ArrowUpRight, Plus, Search, Settings2, Sparkles } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import { CreateTaskModal } from '../timeline/CreateTaskModal';
import { Dialog } from '../ui/Dialog';
import { NAV_ITEMS } from './navigation';

export function CommandPalette() {
  const open = useApexStore((state) => state.isCommandPaletteOpen);
  const setOpen = useApexStore((state) => state.setCommandPaletteOpen);
  const [creating, setCreating] = useState(false);
  return (
    <>
      {open && <CommandSearch onClose={() => setOpen(false)} onCreate={() => { setOpen(false); setCreating(true); }} />}
      {creating && <CreateTaskModal onClose={() => setCreating(false)} />}
    </>
  );
}

function CommandSearch({ onClose, onCreate }: { onClose: () => void; onCreate: () => void }) {
  const navigate = useApexStore((state) => state.setActiveScreen);
  const openSettings = useApexStore((state) => state.setSettingsOpen);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const actions = [
    ...NAV_ITEMS.map(({ id, icon, title, label, shortcut }) => ({ key: id, icon, label, search: title, hint: shortcut, action: () => { onClose(); navigate(id); } })),
    { key: 'add', icon: Plus, label: 'Новая задача', hint: '', action: onCreate },
    { key: 'assistant', icon: Sparkles, label: 'Помощник GPT', hint: '', action: () => { onClose(); openAssistant(); } },
    { key: 'settings', icon: Settings2, label: 'Настройки', hint: '', action: () => { onClose(); openSettings(true); } },
  ].filter((item) => `${item.label} ${'search' in item ? item.search : ''}`.toLowerCase().includes(query.trim().toLowerCase()));

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') { event.preventDefault(); actions[selected]?.action(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (actions.length) setSelected((current) => (current + (event.key === 'ArrowDown' ? 1 : actions.length - 1)) % actions.length);
    }
  }

  return (
    <Dialog title="Поиск и команды" onClose={onClose}>
      <label className="field mb-3"><span className="sr-only">Найти раздел или действие</span><span className="relative block"><Search className="subtle absolute left-3 top-3.5" size={15} aria-hidden="true" /><input className="control pl-9" value={query} onChange={(event) => { setQuery(event.target.value); setSelected(0); }} onKeyDown={handleKey} placeholder="Раздел или действие" data-initial-focus /></span></label>
      <ul className="grid gap-1">
        {actions.map(({ key, icon: Icon, label, hint, action }, index) => <li key={key}><button type="button" className={`nav-item ${index === selected ? 'bg-[var(--hover)] text-[var(--text)]' : ''}`} onClick={action}><Icon size={16} aria-hidden="true" /><span className="flex-1">{label}</span>{hint ? <kbd className="subtle">{hint}</kbd> : <ArrowUpRight size={14} aria-hidden="true" />}</button></li>)}
      </ul>
      {!actions.length && <p role="status" className="secondary text-sm">Ничего не найдено.</p>}
    </Dialog>
  );
}
