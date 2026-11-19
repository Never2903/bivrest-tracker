import { useMemo, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, Save } from 'lucide-react';
import { buildCrownWorlds, findCrownNode, findCrownTemplate } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { Skill, SkillTarget } from '../../types/apex';
import { Dialog } from '../ui/Dialog';
import { DynamicIcon } from '../ui/DynamicIcon';

const icons = [
  ['Sparkles', 'Звезда'], ['BookOpen', 'Книга'], ['Languages', 'Языки'], ['MessageSquare', 'Речь'],
  ['Brain', 'Мышление'], ['Code2', 'Код'], ['Dumbbell', 'Тренировка'], ['Compass', 'Компас'],
  ['Target', 'Цель'], ['Lightbulb', 'Идея'], ['PenLine', 'Письмо'], ['Music2', 'Музыка'],
] as const;

interface SkillEditorProps {
  target?: SkillTarget;
  defaultBranchId?: string;
  onClose: () => void;
  onSaved: (skill: Skill) => void;
  onArchived: (archived: boolean) => void;
}

export function SkillEditor({ target, defaultBranchId, onClose, onSaved, onArchived }: SkillEditorProps) {
  const skills = useApexStore((state) => state.skills);
  const spheres = useApexStore((state) => state.spheres);
  const layout = useApexStore((state) => state.crownLayout);
  const save = useApexStore((state) => state.saveSkill);
  const setArchived = useApexStore((state) => state.setSkillArchived);
  const worlds = useMemo(() => buildCrownWorlds(skills, layout), [skills, layout]);
  const node = findCrownNode(worlds, target?.nodeId ?? target?.skillId);
  const record = skills.find((skill) => skill.id === (target?.skillId ?? node?.leaf.existingId ?? node?.leaf.id));
  const template = findCrownTemplate(record?.crownNodeId ?? node?.leaf.id);
  const initialBranchId = defaultBranchId ?? (target ? undefined : 'learning');
  const initialWorld = worlds.find((world) => world.branches.some((branch) => branch.id === initialBranchId));
  const [name, setName] = useState(node?.leaf.title ?? record?.name ?? '');
  const [description, setDescription] = useState(node?.leaf.description ?? record?.description ?? '');
  const [sphere, setSphere] = useState(() => {
    const id = record?.sphereId ?? node?.leaf.sphereId ?? node?.world.sphereId ?? initialWorld?.sphereId;
    return spheres.find((item) => item.id === id)?.id ?? spheres[0]?.id ?? '';
  });
  const [branchId, setBranchId] = useState(record?.crownBranchId === null ? '' : record?.crownBranchId ?? node?.branch.id ?? template?.branch.id ?? initialBranchId ?? '');
  const [minutes, setMinutes] = useState(String(record?.practiceMinutes ?? node?.leaf.minutes ?? template?.leaf.minutes ?? 25));
  const [icon, setIcon] = useState(record?.icon ?? 'Sparkles');
  const defaultRequirement = record?.requiresNodeId === null ? '' : record?.requiresNodeId ?? node?.leaf.requires ?? template?.leaf.requires ?? '';
  const [requirement, setRequirement] = useState(defaultRequirement && findCrownNode(worlds, defaultRequirement) ? defaultRequirement : '');
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = save({ name, description, sphereId: sphere, crownBranchId: branchId || null, practiceMinutes: Number(minutes), icon, requiresNodeId: requirement || null }, target);
    if (result.ok) onSaved(result.skill);
    else setError(result.error);
  }

  function toggleArchive() {
    if (!target) return;
    const next = !record?.archived;
    const result = setArchived(target, next);
    if (result.ok) onArchived(next);
    else setError(result.error);
  }

  return (
    <Dialog title={target ? 'Редактировать навык' : 'Новый навык'} eyebrow="Иггдрасиль"
      description={target ? 'Измените карточку или перенесите навык. Уровень, XP и история останутся.' : 'Опишите, что хотите развить, и выберите место на карте.'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="field">Название<input className="control" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Например: чтение на английском" required data-initial-focus /></label>
        <label className="field">Описание и цель<textarea className="control" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={600} placeholder="Что вы хотите уметь и как будете это практиковать?" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">Сфера<select className="control" value={sphere} onChange={(event) => setSphere(event.target.value)} required>{spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field">Обычная сессия, мин<input className="control tabular" type="number" min={5} max={480} step={1} value={minutes} onChange={(event) => setMinutes(event.target.value)} required /></label>
        </div>
        <label className="field">Ветвь дерева<select className="control" value={branchId} onChange={(event) => { setBranchId(event.target.value); if (!event.target.value) setRequirement(''); }}>
          <option value="">Только в списке «Мои навыки»</option>
          {worlds.map((world) => <optgroup key={world.id} label={world.title}>{world.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.title}</option>)}</optgroup>)}
        </select></label>
        <details className="disclosure quiet-border border-y">
          <summary className="text-sm font-medium"><span>Значок и условие открытия</span><span aria-hidden="true">⌄</span></summary>
          <div className="grid gap-3 pb-4">
            <fieldset>
              <legend className="eyebrow mb-2">Значок</legend>
              <div className="flex flex-wrap gap-1.5">{icons.map(([value, label]) => <button className="action-icon choice-token" type="button" key={value} title={label} aria-label={label} aria-pressed={icon === value} onClick={() => setIcon(value)}><DynamicIcon name={value} size={17} aria-hidden="true" /></button>)}</div>
            </fieldset>
            {branchId && <label className="field">Открывается после<select className="control" value={requirement} onChange={(event) => setRequirement(event.target.value)}>
              <option value="">Без условия</option>
              {worlds.map((world) => <optgroup key={world.id} label={world.title}>{world.branches.flatMap((branch) => branch.leaves).filter((leaf) => leaf.id !== node?.leaf.id && leaf.id !== template?.leaf.id && (!record || leaf.existingId !== record.id)).map((leaf) => <option key={leaf.id} value={leaf.id}>{leaf.title}</option>)}</optgroup>)}
            </select><small>Без записей практики этот узел ждёт первой отметки выбранного навыка.</small></label>}
          </div>
        </details>
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        <footer className="flex flex-wrap items-center justify-end gap-2">
          {target && <button type="button" className="action action-quiet mr-auto" onClick={toggleArchive}>{record?.archived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}{record?.archived ? 'Восстановить' : 'В архив'}</button>}
          <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
          <button type="submit" className="action action-primary"><Save size={16} aria-hidden="true" /> Сохранить навык</button>
        </footer>
      </form>
    </Dialog>
  );
}
