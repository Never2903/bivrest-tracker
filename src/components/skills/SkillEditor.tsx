import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, ChevronDown, Save, Trash2 } from 'lucide-react';
import { buildCrownWorlds, findCrownNode, findCrownTemplate } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { Skill, SkillTarget } from '../../types/apex';
import { Dialog } from '../ui/Dialog';
import { DynamicIcon } from '../ui/DynamicIcon';
import { GungnirControl, GungnirDialog } from '../ui/GungnirDialog';
import { useGungnirClose } from '../ui/useGungnirClose';
import { Star } from './CrownVisuals';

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
  onDeleted: () => void;
}

export function SkillEditor({ target, defaultBranchId, onClose, onSaved, onArchived, onDeleted }: SkillEditorProps) {
  const creating = !target;
  const EditorDialog = creating ? GungnirDialog : Dialog;
  const { closing, leaving, finish } = useGungnirClose(creating);
  const skills = useApexStore((state) => state.skills);
  const spheres = useApexStore((state) => state.spheres);
  const layout = useApexStore((state) => state.crownLayout);
  const save = useApexStore((state) => state.saveSkill);
  const setArchived = useApexStore((state) => state.setSkillArchived);
  const remove = useApexStore((state) => state.deleteSkill);
  const worlds = useMemo(() => buildCrownWorlds(skills, layout), [skills, layout]);
  const node = findCrownNode(worlds, target?.nodeId ?? target?.skillId);
  const record = skills.find((skill) => skill.id === (target?.skillId ?? node?.leaf.existingId ?? node?.leaf.id));
  const template = findCrownTemplate(record?.crownNodeId ?? node?.leaf.id ?? record?.id);
  const preferredBranchId = record?.crownBranchId === null
    ? undefined
    : record?.crownBranchId ?? node?.branch.id ?? template?.branch.id ?? defaultBranchId ?? (creating ? 'learning' : undefined);
  const initialWorld = worlds.find((world) => world.branches.some((branch) => branch.id === preferredBranchId));
  const [name, setName] = useState(node?.leaf.title ?? record?.name ?? '');
  const [description, setDescription] = useState(node?.leaf.description ?? record?.description ?? '');
  const [sphere, setSphere] = useState(() => {
    const id = record?.sphereId ?? node?.leaf.sphereId ?? node?.world.sphereId ?? initialWorld?.sphereId;
    return spheres.find((item) => item.id === id)?.id ?? spheres[0]?.id ?? '';
  });
  const [branchId, setBranchId] = useState(initialWorld ? preferredBranchId ?? '' : '');
  const selectedWorld = worlds.find((world) => world.branches.some((branch) => branch.id === branchId));
  const customSphere = useRef(!creating);
  const [minutes, setMinutes] = useState(String(record?.practiceMinutes ?? node?.leaf.minutes ?? template?.leaf.minutes ?? 25));
  const [icon, setIcon] = useState(record?.icon ?? 'Sparkles');
  const defaultRequirement = record?.requiresNodeId === null ? '' : record?.requiresNodeId ?? node?.leaf.requires ?? template?.leaf.requires ?? '';
  const [requirement, setRequirement] = useState(defaultRequirement && findCrownNode(worlds, defaultRequirement) ? defaultRequirement : '');
  const [error, setError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmingDelete) cancelDeleteButton.current?.focus();
  }, [confirmingDelete]);

  function close() {
    if (confirmingDelete) {
      setConfirmingDelete(false);
      setError('');
      requestAnimationFrame(() => deleteButton.current?.focus());
      return;
    }
    finish(onClose);
  }

  function chooseWorld(id: string) {
    const world = worlds.find((candidate) => candidate.id === id);
    const branch = world?.branches.find((candidate) => candidate.id === world.initialBranch) ?? world?.branches[0];
    setBranchId(branch?.id ?? '');
    if (!world) setRequirement('');
    if (!customSphere.current && world && spheres.some((item) => item.id === world.sphereId)) setSphere(world.sphereId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closing.current) return;
    const result = save({
      name, description, sphereId: sphere, crownBranchId: branchId || null,
      practiceMinutes: Number(minutes), icon, requiresNodeId: requirement || null,
    }, target);
    if (result.ok) finish(() => onSaved(result.skill));
    else setError(result.error);
  }

  function toggleArchive() {
    if (!target) return;
    const next = !record?.archived;
    const result = setArchived(target, next);
    if (result.ok) onArchived(next);
    else setError(result.error);
  }

  function confirmDelete() {
    if (!target) return;
    const result = remove(target);
    if (result.ok) onDeleted();
    else setError(result.error);
  }

  return (
    <EditorDialog title={confirmingDelete ? 'Удалить навык?' : creating ? 'Новый навык' : 'Редактировать навык'} eyebrow="Иггдрасиль"
      description={confirmingDelete
        ? `Уровень и история XP навыка «${node?.leaf.title ?? record?.name ?? name}» будут удалены. Связанные задачи и привычки останутся в приложении.`
        : creating ? 'Опишите, что хотите развить, и выберите место на карте.' : 'Измените карточку или перенесите навык. Уровень, XP и история останутся.'}
      leaving={leaving}
      onClose={close}>
      {confirmingDelete ? <>
        {error && <p className="form-error mb-3 text-sm" role="alert">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2">
          <button ref={cancelDeleteButton} type="button" className="action action-quiet" onClick={close}>Отмена</button>
          <button type="button" className="action action-danger" onClick={confirmDelete}><Trash2 size={16} aria-hidden="true" /> Удалить навсегда</button>
        </footer>
      </> : <form className={creating ? 'gungnir-form' : 'grid gap-4'} onSubmit={submit} onChange={() => { if (error) setError(''); }}>
        <div className="gungnir-fields grid gap-4">
          <label className="field">Название
            <GungnirControl><input className="control" value={name} onChange={(event) => setName(event.target.value)} maxLength={80}
              placeholder={creating ? 'Чтение на английском' : 'Например: чтение на английском'} required data-initial-focus /></GungnirControl>
          </label>
          <label className="field">Описание и цель
            <GungnirControl><textarea className="control" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={600}
              placeholder={creating ? 'Понимать книги в оригинале' : 'Что вы хотите уметь и как будете это практиковать?'} /></GungnirControl>
          </label>
          <div className="skill-editor-sphere-session grid gap-3 sm:grid-cols-2">
            <label className="field">Сфера
              <GungnirControl select><select className="control" value={sphere} onChange={(event) => { customSphere.current = true; setSphere(event.target.value); }} required>
                {spheres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></GungnirControl>
            </label>
            <label className="field">Обычная сессия, мин
              <GungnirControl><input className="control tabular" type="number" min={5} max={480} step={1} inputMode="numeric"
                value={minutes} onChange={(event) => setMinutes(event.target.value)} required /></GungnirControl>
            </label>
          </div>
          <div className="skill-editor-placement grid gap-3 sm:grid-cols-2">
            <label className="field">Мир
              <GungnirControl select><select className="control" value={selectedWorld?.id ?? ''} onChange={(event) => chooseWorld(event.target.value)}>
                <option value="">Только в «Мои навыки»</option>
                {worlds.map((world) => <option key={world.id} value={world.id} disabled={!world.branches.length}>
                  {world.title}{world.branches.length ? '' : ' · без ветвей'}
                </option>)}
              </select></GungnirControl>
            </label>
            {selectedWorld && <label className="field">Ветвь дерева
              <GungnirControl select><select className="control" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
                {selectedWorld.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.title}</option>)}
              </select></GungnirControl>
            </label>}
          </div>
          {creating && <div className="gungnir-rule" aria-hidden="true"><Star /></div>}
          <details className="gungnir-disclosure disclosure quiet-border border-y">
            <summary className="text-sm font-medium"><span>Значок и условие открытия</span><ChevronDown size={17} aria-hidden="true" /></summary>
            <div className="gungnir-disclosure-body grid gap-3 pb-4">
              <fieldset>
                <legend className="eyebrow mb-2">Значок</legend>
                <div className="flex flex-wrap gap-1.5">
                  {icons.map(([value, label]) => <button className="action-icon choice-token" type="button" key={value} title={label}
                    aria-label={label} aria-pressed={icon === value} onClick={() => setIcon(value)}><DynamicIcon name={value} size={17} aria-hidden="true" /></button>)}
                </div>
              </fieldset>
              {branchId && <label className="field">Открывается после
                <GungnirControl select><select className="control" value={requirement} onChange={(event) => setRequirement(event.target.value)}>
                  <option value="">Без условия</option>
                  {worlds.map((world) => <optgroup key={world.id} label={world.title}>
                    {world.branches.flatMap((branch) => branch.leaves)
                      .filter((leaf) => leaf.id !== node?.leaf.id && leaf.id !== template?.leaf.id && (!record || leaf.existingId !== record.id))
                      .map((leaf) => <option key={leaf.id} value={leaf.id}>{leaf.title}</option>)}
                  </optgroup>)}
                </select></GungnirControl>
                <small>Без записей практики этот узел ждёт первой отметки выбранного навыка.</small>
              </label>}
            </div>
          </details>
        </div>
        {error && <p className="form-error text-sm" role="alert">{error}</p>}
        {target && <div className="quiet-border flex flex-wrap items-center gap-2 border-t pt-3">
          <button type="button" className="action action-quiet" onClick={toggleArchive}>{record?.archived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}{record?.archived ? 'Восстановить' : 'В архив'}</button>
          <button ref={deleteButton} type="button" className="action action-danger" onClick={() => { setError(''); setConfirmingDelete(true); }}><Trash2 size={16} aria-hidden="true" /> Удалить навык</button>
        </div>}
        <footer className="gungnir-footer flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="action action-quiet" onClick={close}>Отмена</button>
          <button type="submit" className="action action-primary"><Save size={16} aria-hidden="true" /> Сохранить навык</button>
        </footer>
      </form>}
    </EditorDialog>
  );
}
