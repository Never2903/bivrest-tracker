import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, X } from 'lucide-react';
import { CROWN_BRANCH_LIMIT, CROWN_WORLDS, type CrownWorld } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import { Dialog } from '../ui/Dialog';

export function CrownWorldEditor({ world, onClose }: { world: CrownWorld; onClose: () => void }) {
  const save = useApexStore((state) => state.saveCrownWorld);
  const [title, setTitle] = useState(world.title);
  const [subtitle, setSubtitle] = useState(world.subtitle);
  const [branches, setBranches] = useState(() => world.branches.map((branch) => ({ id: branch.id, key: branch.id, title: branch.title })));
  const [error, setError] = useState('');
  const original = CROWN_WORLDS.find((item) => item.id === world.id);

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
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <Dialog title="Редактировать мир" eyebrow="Иггдрасиль" description="Назовите мир по-своему, добавьте ветви и расставьте их по порядку." onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="field">Название мира<input className="control" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={36} required data-initial-focus /></label>
        <label className="field">Подзаголовок<input className="control" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={90} required /></label>
        <fieldset>
          <legend className="section-title mb-2">Ветви</legend>
          <ol className="grid gap-2">
            {branches.map((branch, index) => {
              const builtIn = original?.branches.some((item) => item.id === branch.id);
              return <li key={branch.key} className="inset crown-branch-edit-row">
                <label className="field"><span className="sr-only">Название ветви {index + 1}</span><input className="control" placeholder="Название ветви" value={branch.title} maxLength={40} required onChange={(event) => setBranches((current) => current.map((item) => item.key === branch.key ? { ...item, title: event.target.value } : item))} /></label>
                <button type="button" className="action-icon action-quiet" aria-label={`Поднять ветвь ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
                <button type="button" className="action-icon action-quiet" aria-label={`Опустить ветвь ${index + 1}`} disabled={index === branches.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
                {!builtIn && <button type="button" className="action-icon action-quiet" aria-label={`Убрать ветвь ${index + 1}`} onClick={() => setBranches((current) => current.filter((item) => item.key !== branch.key))}><X size={16} aria-hidden="true" /></button>}
              </li>;
            })}
          </ol>
          <button type="button" className="action action-small mt-2" disabled={branches.length >= CROWN_BRANCH_LIMIT} onClick={() => setBranches((current) => [...current, { id: '', key: crypto.randomUUID(), title: '' }])}><Plus size={15} aria-hidden="true" /> Добавить ветвь</button>
          <p className="secondary mt-2 text-xs">Новые ветви можно убрать, если в них нет навыков. Исходные ветви остаются частью карты.</p>
        </fieldset>
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <button type="submit" className="action action-primary justify-self-end"><Save size={16} aria-hidden="true" /> Сохранить мир</button>
      </form>
    </Dialog>
  );
}
