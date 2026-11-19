import { useState } from 'react';
import { ArrowUpRight, GitBranch, Pencil, Plus, Swords, Zap } from 'lucide-react';
import { crownPrerequisite, findCrownNode, type CrownWorld } from '../../data/crownTree';
import { useApexStore } from '../../store/useApexStore';
import type { SkillTarget } from '../../types/apex';
import { getSkillTierLabel, getSkillTrend, numberRu, progressPercent } from '../../utils/progress';
import { useToday } from '../../utils/useToday';
import { DynamicIcon } from '../ui/DynamicIcon';
import { SkillDetailModal } from './SkillDetailModal';

export function SkillMatrix({ worlds, onCreate, onEdit }: { worlds: CrownWorld[]; onCreate: () => void; onEdit: (target: SkillTarget) => void }) {
  const today = useToday();
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const tasks = useApexStore((state) => state.tasks);
  const logPractice = useApexStore((state) => state.logSkillPractice);
  const [filter, setFilter] = useState('');
  const [selected, select] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [query, setQuery] = useState('');
  const active = skills.find((skill) => skill.id === selected);
  const displayed = skills.filter((skill) => Boolean(skill.archived) === archived && skill.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
  const archivedCount = skills.filter((skill) => skill.archived).length;
  const activeNode = findCrownNode(worlds, active?.id);
  const locked = Boolean(activeNode && crownPrerequisite(worlds, activeNode.leaf, skills));
  const groups = spheres.filter((sphere) => !filter || sphere.id === filter).map((sphere) => ({
    sphere, items: displayed.filter((skill) => skill.sphereId === sphere.id),
  })).filter(({ items }) => items.length);
  const trends = new Map(skills.map((skill) => [skill.id, getSkillTrend(skill, 7, today).total]));
  const totalLevels = skills.reduce((sum, skill) => sum + skill.level, 0);
  const totalRecent = [...trends.values()].reduce((sum, xp) => sum + xp, 0);

  return (
    <div className="space-y-5 pb-6">
      <header className="apex-card atlas-key-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between" data-realm="alfheim">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="brand-tile grid h-11 w-11 shrink-0 place-items-center rounded-2xl border"><Swords aria-hidden="true" size={21} /></div>
          <div>
            <h2 className="section-title">Личная библиотека</h2>
            <p className="secondary mt-1 text-xs">Сумма уровней: <strong className="tabular text-[var(--text)]">{totalLevels}</strong> · За 7 дней: <strong className="success-text tabular">+{numberRu.format(totalRecent)} XP</strong></p>
          </div>
        </div>
        <button type="button" className="action action-primary shrink-0 self-stretch sm:self-auto" onClick={onCreate}><Plus size={16} aria-hidden="true" /> Создать новый навык</button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="segmented" role="group" aria-label="Состояние навыков">
          <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setFilter(''); }}>В работе · {skills.length - archivedCount}</button>
          <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setFilter(''); }}>Архив · {archivedCount}</button>
        </div>
        <label className="field w-full sm:max-w-64"><span className="sr-only">Найти навык</span><input className="control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти по названию" /></label>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Фильтр навыков">
        {[{ id: '', name: `Все навыки (${displayed.length})`, color: '' }, ...spheres].map((sphere) => (
          <button type="button" key={sphere.id} className={`action action-small shrink-0 ${filter === sphere.id ? 'action-violet' : ''}`} aria-pressed={filter === sphere.id} onClick={() => setFilter(sphere.id)}>
            {sphere.color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: sphere.color }} />}
            {sphere.name}{sphere.id && <span className="subtle tabular">{displayed.filter((skill) => skill.sphereId === sphere.id).length}</span>}
          </button>
        ))}
      </div>
      {!groups.length && <section className="apex-card panel space-y-3"><h3 className="section-title">{query ? 'Ничего не найдено' : archived ? 'Архив пуст' : 'Здесь пока нет навыков'}</h3>{!archived && !query && <button type="button" className="action" onClick={onCreate}>Добавить навык</button>}</section>}
      <div className="space-y-6">
        {groups.map(({ sphere, items }) => (
          <section key={sphere.id} className="space-y-3" aria-label={sphere.name} style={{ '--branch-color': sphere.color } as React.CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inset grid h-8 w-8 shrink-0 place-items-center" style={{ color: `color-mix(in srgb, ${sphere.color} 65%, var(--text))` }}><DynamicIcon name={sphere.icon} aria-hidden="true" size={16} /></span>
                <h3 className="text-sm font-semibold sm:text-base">{sphere.name}</h3>
                <span className="badge"><GitBranch size={12} aria-hidden="true" />{items.length}</span>
              </div>
              <span className="secondary tabular shrink-0 text-[11px]">Уровней: {items.reduce((sum, skill) => sum + skill.level, 0)}</span>
            </div>
            <ul className="skill-branch grid gap-3 pl-4 lg:grid-cols-2 2xl:grid-cols-3">
              {items.map((skill, index) => {
                const related = tasks.filter((task) => task.skillId === skill.id);
                const percent = progressPercent(skill.currentXp, skill.xpToNextLevel);
                const recent = trends.get(skill.id) ?? 0;
                const node = findCrownNode(worlds, skill.id);
                const requirement = node && crownPrerequisite(worlds, node.leaf, skills);
                return (
                  <li className={`apex-card apex-card-hover relative min-w-0 ${index === 0 ? 'skill-branch-first' : ''}`} key={skill.id}>
                    <button type="button" className="group block w-full rounded-t-[var(--card-radius)] px-4 pt-4 text-left" onClick={() => select(skill.id)} aria-label={`Открыть статистику: ${skill.name}`}>
                      <div className="flex items-start gap-3">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border quiet-border" style={{ backgroundColor: `${sphere.color}16`, color: `color-mix(in srgb, ${sphere.color} 65%, var(--text))` }}>
                          <DynamicIcon name={skill.icon} aria-hidden="true" size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="row-title group-hover:text-[var(--brand)]">{skill.name}</h4>
                          <p className="secondary mt-0.5 text-[11px]">{getSkillTierLabel(skill.level)} · Задач: {related.length}</p>
                        </div>
                        <span className="badge badge-level shrink-0">Ур. {skill.level}</span>
                      </div>
                      <p className="secondary mt-3 line-clamp-2 text-xs leading-relaxed">{skill.description}</p>
                      <p className="subtle mt-1 text-[11px]">{node ? `${node.world.title} → ${node.branch.title}` : archived ? 'История в архиве' : 'Только в библиотеке'}</p>
                      <div className="mt-3 flex justify-between gap-2 font-mono text-[11px] tabular-nums">
                        <span className="secondary">{numberRu.format(skill.currentXp)} / {numberRu.format(skill.xpToNextLevel)} XP</span><span>{percent}%</span>
                      </div>
                      <div className="skill-track mt-1.5" aria-hidden="true"><span style={{ width: `${percent}%`, backgroundColor: sphere.color }} /></div>
                    </button>
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5 px-4 py-2.5">
                      <span className="secondary tabular text-[11px]">+{numberRu.format(recent)} XP за 7 дней</span>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="action action-small" aria-label={`Редактировать: ${skill.name}`} onClick={() => onEdit({ skillId: skill.id })}><Pencil size={14} aria-hidden="true" /> {archived ? 'Открыть' : 'Изменить'}</button>
                        {!archived && !requirement && <button type="button" className="action action-small" aria-label={`Быстрая практика +25 XP: ${skill.name}`} onClick={() => logPractice(skill.id, 25, 'Короткая практика')}>
                          <Zap size={13} className="identity-text" aria-hidden="true" /> +25 XP
                        </button>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {active && <SkillDetailModal key={active.id} skill={active} today={today} readOnly={archived || locked} onClose={() => select(null)} onEdit={() => { select(null); onEdit({ skillId: active.id }); }} />}
      <p className="secondary flex items-center gap-1.5 text-xs"><ArrowUpRight size={13} aria-hidden="true" /> Откройте карточку, чтобы посмотреть график, задачи и историю XP.</p>
    </div>
  );
}
