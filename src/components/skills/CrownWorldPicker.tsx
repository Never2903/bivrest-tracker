import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { CrownWorld, WorldId } from '../../data/crownTree';
import { Dialog } from '../ui/Dialog';
import { crownTone, Medallion } from './CrownVisuals';
import './crownWorldPicker.css';

interface CrownWorldPickerProps {
  worlds: CrownWorld[];
  onAdd: (world: CrownWorld) => boolean;
  onClose: () => void;
}

export function CrownWorldPicker({ worlds, onAdd, onClose }: CrownWorldPickerProps) {
  const [worldId, setWorldId] = useState<WorldId>();
  const [alreadyAdded, setAlreadyAdded] = useState(false);
  const selected = worlds.find((world) => world.id === worldId);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && !onAdd(selected)) setAlreadyAdded(true);
  }

  return (
    <Dialog title="Добавить мир" eyebrow="Иггдрасиль" className="crown-world-picker" onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <fieldset className="crown-world-options">
          <legend className="sr-only">Доступные миры</legend>
          {worlds.map((world, index) => (
            <label key={world.id} className="crown-world-option" style={crownTone(world.color, world.light)}>
              <span className="crown-world-option-emblem"><Medallion sigil={world.sigil} /></span>
              <span className="crown-world-option-text"><strong>{world.title}</strong><small>{world.subtitle}</small></span>
              <input type="radio" name="crown-world" value={world.id} checked={world.id === worldId} required data-initial-focus={index === 0 || undefined}
                onChange={() => { setWorldId(world.id); setAlreadyAdded(false); }} />
            </label>
          ))}
        </fieldset>
        {alreadyAdded && <p className="form-error text-sm" role="alert">Этот мир уже есть на карте.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="action" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary" disabled={!selected}><Plus size={16} aria-hidden="true" /> Добавить мир</button>
        </div>
      </form>
    </Dialog>
  );
}
