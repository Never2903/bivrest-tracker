import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from 'lucide-react';
import { CROWN_BRANCH_LIMIT, CROWN_WORLD_TEMPLATES, type CrownWorld } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import { Dialog } from '../ui/Dialog';

interface CrownWorldEditorProps {
  world: CrownWorld;
  startBranch: boolean;
  onClose: () => void;
  onSaved: () => void;
  onRemoved: () => void;
}

export function CrownWorldEditor({ world, startBranch, onClose, onSaved, onRemoved }: CrownWorldEditorProps) {
  const save = useApexStore((state) => state.saveCrownWorld);
  const remove = useApexStore((state) => state.removeCrownWorld);
  const [title, setTitle] = useState(world.title);
  const [subtitle, setSubtitle] = useState(world.subtitle);
  const [branches, setBranches] = useState(() => startBranch
    ? [{ id: '', key: crypto.randomUUID(), title: '' }]
    : world.branches.map((branch) => ({ id: branch.id, key: branch.id, title: branch.title })));
  const [error, setError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);
  const original = CROWN_WORLD_TEMPLATES.find((item) => item.id === world.id);

  useEffect(() => {
    if (confirmingDelete) cancelDeleteButton.current?.focus();
  }, [confirmingDelete]);

  function close() {
    if (!confirmingDelete) {
      onClose();
      return;
    }

    setConfirmingDelete(false);
    setError('');
    window.requestAnimationFrame(() => deleteButton.current?.focus());
  }

  function confirmDelete() {
    if (remove(world.id)) onRemoved();
    else setError('Мир больше не найден.');
  }

  function move(index: number, delta: number) {
    setBranches((current) => {
      const next = [...current];
      const destination = index + delta;
      if (destination < 0 || destination >= next.length) return current;
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = save(world.id, { title, subtitle, branches: branches.map(({ id, title }) => ({ id, title })) });
    if (result.ok) onSaved();
    else setError(result.error);
  }

  return (
    <Dialog title={confirmingDelete ? 'Удалить мир?' : 'Редактировать мир'} eyebrow="Иггдрасиль"
      description={confirmingDelete
        ? `Мир «${world.title}» и его ветви будут удалены с карты. Навыки из этих ветвей останутся в «Моих навыках» вместе с опытом и историей.`
        : 'Назовите мир по-своему, добавьте ветви и расставьте их по порядку.'} onClose={close}>
      {confirmingDelete ? <>
        {error && <p className="form-error mb-3 text-sm" role="alert">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2">
          <button ref={cancelDeleteButton} type="button" className="action" onClick={close}>Отмена</button>
          <button type="button" className="action action-danger" onClick={confirmDelete}><Trash2 size={16} aria-hidden="true" /> Удалить мир</button>
        </footer>
      </> : <form className="grid gap-4" onSubmit={submit}>
        <label className="field">Название мира<input className="control" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={36} required data-initial-focus={startBranch ? undefined : true} /></label>
        <label className="field">Подзаголовок<input className="control" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={90} required /></label>
        <fieldset>
          <legend className="section-title mb-2">Ветви</legend>
          <ol className="grid gap-2">
            {branches.map((branch, index) => {
              const builtIn = original?.branches.some((item) => item.id === branch.id);
              return <li key={branch.key} className="inset crown-branch-edit-row">
                <label className="field"><span className="sr-only">Название ветви {index + 1}</span><input className="control" placeholder="Название ветви" value={branch.title} maxLength={40} required data-initial-focus={startBranch && index === 0 ? true : undefined} onChange={(event) => setBranches((current) => current.map((item) => item.key === branch.key ? { ...item, title: event.target.value } : item))} /></label>
                <button type="button" className="action-icon action-quiet" aria-label={`Поднять ветвь ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
                <button type="button" className="action-icon action-quiet" aria-label={`Опустить ветвь ${index + 1}`} disabled={index === branches.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
                {!builtIn && <button type="button" className="action-icon action-quiet" aria-label={`Убрать ветвь ${index + 1}`} onClick={() => setBranches((current) => current.filter((item) => item.key !== branch.key))}><X size={16} aria-hidden="true" /></button>}
              </li>;
            })}
          </ol>
          <button type="button" className="action action-small mt-2" disabled={branches.length >= CROWN_BRANCH_LIMIT} onClick={() => setBranches((current) => [...current, { id: '', key: crypto.randomUUID(), title: '' }])}><Plus size={15} aria-hidden="true" /> Добавить ветвь</button>
          <p className="secondary mt-2 text-xs">Добавленная ветвь удаляется, если в ней нет навыков.</p>
        </fieldset>
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <footer className="flex flex-wrap justify-between gap-2">
          <button ref={deleteButton} type="button" className="action action-quiet action-danger" onClick={() => { setError(''); setConfirmingDelete(true); }}>
            <Trash2 size={16} aria-hidden="true" /> Удалить мир
          </button>
          <button type="submit" className="action action-primary"><Save size={16} aria-hidden="true" /> Сохранить мир</button>
        </footer>
      </form>}
    </Dialog>
  );
}
