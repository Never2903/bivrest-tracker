import { useState, type FormEvent } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { ForgeResource, ForgeResourceLink } from '../../types/apex';
import { Dialog } from '../ui/Dialog';

interface ForgeResourceModalProps {
  planId: string;
  resource?: ForgeResource;
  onClose: () => void;
}

export function ForgeResourceModal({ planId, resource, onClose }: ForgeResourceModalProps) {
  const skills = useApexStore((state) => state.skills).filter((s) => !s.archived);
  const saveForgeResource = useApexStore((state) => state.saveForgeResource);
  const deleteForgeResource = useApexStore((state) => state.deleteForgeResource);
  const showNotice = useApexStore((state) => state.showNotice);

  const [direction, setDirection] = useState(resource?.direction ?? '');
  const [title, setTitle] = useState(resource?.title ?? '');
  const [focus, setFocus] = useState(resource?.focus ?? '');
  const [skillId, setSkillId] = useState(resource?.skillId ?? '');
  const [links, setLinks] = useState<ForgeResourceLink[]>(
    resource?.links.length ? resource.links : [{ label: '', url: '' }],
  );
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const res = saveForgeResource(
      planId,
      {
        direction,
        title,
        focus,
        skillId: skillId || undefined,
        links,
      },
      resource?.id,
    );
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showNotice(resource ? 'Ресурс обновлён' : 'Ресурс добавлен');
    onClose();
  }

  return (
    <Dialog
      title={resource ? 'Редактировать ресурс' : 'Новый ресурс'}
      eyebrow="Нидавеллир · База знаний"
      onClose={onClose}
    >
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">
            Направление
            <input
              className="control"
              required
              maxLength={80}
              value={direction}
              onChange={(event) => setDirection(event.target.value)}
              placeholder="Например: TypeScript"
              data-initial-focus
            />
          </label>
          <label className="field">
            Связанный навык
            <select className="control" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
              <option value="">Без привязки</option>
              {skills.map((skill) => (
                <option key={skill.id} value={skill.id}>{skill.name}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          Название источника
          <input
            className="control"
            required
            maxLength={140}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Курс, документация или тренажёр"
          />
        </label>

        <label className="field">
          Что именно пройти (строго по делу)
          <textarea
            className="control"
            maxLength={600}
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            placeholder="Какие разделы или модули забрать в проект"
          />
        </label>

        <fieldset className="inset grid gap-2.5 p-3">
          <legend className="px-1 text-xs font-semibold">Ссылки</legend>
          {links.map((link, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
              <input
                className="control"
                placeholder="Подпись"
                maxLength={80}
                value={link.label}
                onChange={(event) =>
                  setLinks((prev) => prev.map((item, i) => (i === idx ? { ...item, label: event.target.value } : item)))
                }
              />
              <input
                className="control"
                type="url"
                placeholder="https://..."
                value={link.url}
                onChange={(event) =>
                  setLinks((prev) => prev.map((item, i) => (i === idx ? { ...item, url: event.target.value } : item)))
                }
              />
              {links.length > 1 && (
                <button
                  type="button"
                  className="action-icon action-quiet"
                  aria-label="Удалить ссылку"
                  onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {links.length < 6 && (
            <button
              type="button"
              className="action action-small justify-self-start"
              onClick={() => setLinks((prev) => [...prev, { label: '', url: '' }])}
            >
              <Plus size={14} aria-hidden="true" /> Добавить ссылку
            </button>
          )}
        </fieldset>

        {error && <p className="form-error text-sm" role="alert">{error}</p>}

        <div className="flex flex-wrap justify-between gap-2">
          {resource ? (
            <button
              type="button"
              className="action action-small action-danger"
              onClick={() => {
                deleteForgeResource(planId, resource.id);
                showNotice('Ресурс удалён');
                onClose();
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> Удалить
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="action action-quiet" onClick={onClose}>Отмена</button>
            <button type="submit" className="action action-primary">
              <Save size={15} aria-hidden="true" /> Сохранить
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
