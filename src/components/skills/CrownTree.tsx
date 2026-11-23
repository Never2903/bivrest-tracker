import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Grid2X2, Pencil, Plus } from 'lucide-react';
import {
  buildCrownWorlds, countCrownLeaves, CROWN_BRANCHES_PER_PAGE, CROWN_SKILLS_PER_PAGE, CROWN_WORLD_TEMPLATES, CROWN_XP, crownPrerequisite, findCrownNode, findCrownSkill, getCrownSkillSphere, skillCountLabel,
  type CrownBranch, type CrownLeaf, type CrownWorld, type WorldId,
} from '../../data/crownTree';
import { summarizeSkill } from '../../data/assistant';
import { createSkillRecord, useApexStore } from '../../store/useApexStore';
import type { Skill, SkillDraft, SkillTarget } from '../../types/apex';
import { useToday } from '../../utils/useToday';
import { CreateTaskModal } from '../timeline/CreateTaskModal';
import { MimirWellSigil } from '../ui/NorseSigils';
import { SkillMatrix } from './SkillMatrix';
import { SkillDetailModal } from './SkillDetailModal';
import { CrownOverview, CrownWorldMap } from './CrownMaps';
import { CrownInsightCard, CrownSkillDetail } from './CrownDetail';
import { CrownWorldEditor } from './CrownWorldEditor';
import { CrownWorldPicker } from './CrownWorldPicker';
import { CrownWorldSigil } from './CrownWorldSigil';
import { SkillEditor } from './SkillEditor';
import { crownTone, Star } from './CrownVisuals';
import { useSkillLevelUp } from './SkillLevelUp';
import './crown.css';

const YGGDRASIL_LORE_KEY = 'crown-yggdrasil-lore-dismissed';

function isYggdrasilLoreDismissed(): boolean {
  try {
    return window.localStorage.getItem(YGGDRASIL_LORE_KEY) === '1';
  } catch {
    return false;
  }
}

function getResponsiveLayout(width: number, height: number) {
  const narrow = width < 850;
  return { narrow, compactOverview: narrow && (width < 560 || height >= width) };
}

export function CrownTree() {
  const host = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();
  const [{ narrow, compactOverview }, setResponsiveLayout] = useState(() => getResponsiveLayout(window.innerWidth, window.innerHeight));
  const [worldId, setWorldId] = useState<WorldId | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [branchOnEntrance, setBranchOnEntrance] = useState(true);
  const [leafId, setLeafId] = useState<string | null>(null);
  const [branchPage, setBranchPage] = useState(0);
  const [leafPage, setLeafPage] = useState(0);
  const [isDetail, setDetail] = useState(false);
  const [library, setLibrary] = useState(false);
  const [dialog, setDialog] = useState<'plan' | 'stats' | null>(null);
  const [editor, setEditor] = useState<{ target?: SkillTarget; branchId?: string } | null>(null);
  const [worldEditor, setWorldEditor] = useState<'edit' | 'branch' | null>(null);
  const [worldPicker, setWorldPicker] = useState(false);
  const [worldStatus, setWorldStatus] = useState('');
  const [feedback, setFeedback] = useState({ id: 0, text: '' });
  const [energyBurst, setEnergyBurst] = useState(0);
  const [showLore, setShowLore] = useState(() => !isYggdrasilLoreDismissed());
  const shouldFocus = useRef(false);
  const today = useToday();

  const skills = useApexStore((state) => state.skills);
  const levelUps = useApexStore((state) => state.skillLevelUps);
  const layout = useApexStore((state) => state.crownLayout);
  const spheres = useApexStore((state) => state.spheres);
  const habits = useApexStore((state) => state.habits);
  const addSkill = useApexStore((state) => state.addSkill);
  const addCrownWorld = useApexStore((state) => state.addCrownWorld);
  const logPractice = useApexStore((state) => state.logSkillPractice);
  const openAssistant = useApexStore((state) => state.openAssistant);
  const openGuide = useApexStore((state) => state.openGuide);
  const notify = useApexStore((state) => state.showNotice);
  const pendingCrownFocus = useApexStore((state) => state.pendingCrownFocus);
  const focusCrownNode = useApexStore((state) => state.focusCrownNode);

  const worlds = useMemo(() => buildCrownWorlds(skills, layout), [skills, layout]);
  const availableWorlds = CROWN_WORLD_TEMPLATES.filter((option) => !worlds.some((item) => item.id === option.id));
  const world = worlds.find((item) => item.id === worldId);
  const branch = world?.branches.find((item) => item.id === branchId);
  const leaf = branch?.leaves.find((item) => item.id === leafId);
  const skill = leaf ? findCrownSkill(leaf, skills) : undefined;
  const requirement = leaf ? crownPrerequisite(worlds, leaf, skills) : undefined;
  const branchPages = Math.max(1, Math.ceil((world?.branches.length ?? 0) / CROWN_BRANCHES_PER_PAGE));
  const leafPages = Math.max(1, Math.ceil((branch?.leaves.length ?? 0) / CROWN_SKILLS_PER_PAGE));
  const currentBranchPage = branch && world ? Math.floor(world.branches.indexOf(branch) / CROWN_BRANCHES_PER_PAGE) : Math.min(branchPage, branchPages - 1);
  const currentLeafPage = branch && leaf ? Math.floor(branch.leaves.indexOf(leaf) / CROWN_SKILLS_PER_PAGE) : Math.min(leafPage, leafPages - 1);
  const shownBranches = world?.branches.slice(currentBranchPage * CROWN_BRANCHES_PER_PAGE, (currentBranchPage + 1) * CROWN_BRANCHES_PER_PAGE) ?? [];
  const shownLeaves = branch?.leaves.slice(currentLeafPage * CROWN_SKILLS_PER_PAGE, (currentLeafPage + 1) * CROWN_SKILLS_PER_PAGE) ?? [];
  const habit = skill ? habits.find((item) => item.skillId === skill.id) : undefined;
  const view = library ? 'library' : isDetail && leaf ? 'detail' : world ? 'world' : 'overview';
  const headingKey = view === 'world' ? world?.id : view === 'detail' ? leaf?.id : view;
  const animationsVisible = !dialog && !editor && !worldEditor && !worldPicker;
  const overviewLevelUp = useSkillLevelUp('overview', animationsVisible && view === 'overview' ? levelUps[0] : undefined);
  const worldLevelUp = useSkillLevelUp('world', animationsVisible && view === 'world'
    ? levelUps.find((event) => findCrownNode(worlds, event.skillId)?.world.id === world?.id) : undefined);
  const detailLevelUp = useSkillLevelUp('detail', animationsVisible && view === 'detail'
    ? levelUps.find((event) => event.skillId === skill?.id) : undefined);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => {
      const next = getResponsiveLayout(element.clientWidth, window.innerHeight);
      setResponsiveLayout((current) => current.narrow === next.narrow && current.compactOverview === next.compactOverview ? current : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useLayoutEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    window.scrollTo(0, 0);
    const heading = view === 'overview' ? host.current?.querySelector<HTMLElement>('.crown-overview h1') : titleRef.current;
    heading?.focus({ preventScroll: true });
  }, [view, headingKey]);

  useEffect(() => {
    if (!pendingCrownFocus) return;
    const targetWorld = worlds.find((item) => item.id === pendingCrownFocus.worldId);
    const targetBranch = targetWorld?.branches.find((item) => item.id === pendingCrownFocus.branchId)
      ?? targetWorld?.branches.find((item) => item.leaves.some((itemLeaf) => itemLeaf.id === pendingCrownFocus.leafId));
    const targetLeaf = targetBranch?.leaves.find((item) => item.id === pendingCrownFocus.leafId);
    if (targetWorld) {
      shouldFocus.current = true;
      setBranchOnEntrance(true);
      setWorldId(targetWorld.id);
      setBranchPage(0);
      setLeafPage(0);
      setBranchId(targetBranch?.id ?? targetWorld.initialBranch ?? targetWorld.branches[0]?.id ?? null);
      setLeafId(targetLeaf?.id ?? targetBranch?.leaves[0]?.id ?? null);
      setDetail(false);
      setLibrary(false);
    }
    focusCrownNode(null);
  }, [focusCrownNode, pendingCrownFocus, worlds]);

  function jumpToPrerequisite() {
    if (!requirement) return;
    const location = findCrownNode(worlds, requirement.id);
    if (location) revealWorld(location.world.id, location.branch, location.leaf);
  }

  function revealWorld(id: WorldId, selectedBranch?: CrownBranch, selectedLeaf?: CrownLeaf) {
    const chosen = worlds.find((item) => item.id === id);
    if (!chosen) return;
    const initial = selectedBranch ?? chosen.branches.find((item) => item.id === chosen.initialBranch) ?? chosen.branches[0];
    const node = selectedLeaf ?? initial?.leaves.find((item) => item.id === chosen.initialLeaf) ?? initial?.leaves[0];
    shouldFocus.current = view !== 'world' || worldId !== id;
    setBranchOnEntrance(view !== 'world' || worldId !== id);
    setWorldId(id);
    setBranchPage(0);
    setLeafPage(0);
    setBranchId(initial?.id ?? null);
    setLeafId(node?.id ?? null);
    setDetail(false);
    setLibrary(false);
  }

  function revealOverview() {
    shouldFocus.current = view !== 'overview';
    setWorldId(null);
    setDetail(false);
    setLibrary(false);
  }

  function closeWorldPicker(addedId?: WorldId) {
    setWorldPicker(false);
    window.requestAnimationFrame(() => {
      const trigger = host.current?.querySelector<HTMLButtonElement>('.crown-add-world');
      const addedWorld = addedId && host.current?.querySelector<HTMLButtonElement>(`.crown-node-world[data-world="${addedId}"]`);
      (trigger ?? addedWorld)?.focus({ preventScroll: true });
    });
  }

  function growWorld(option: CrownWorld) {
    if (!addCrownWorld(option.id)) return false;
    closeWorldPicker(option.id);
    setWorldStatus(`Мир «${option.title}» добавлен`);
    return true;
  }

  function afterRemoveWorld(removed: CrownWorld) {
    setWorldEditor(null);
    revealOverview();
    setWorldStatus(`Мир «${removed.title}» удалён с карты`);
  }

  function toggleBranch(next: CrownBranch) {
    const open = branchId === next.id;
    setBranchOnEntrance(false);
    setBranchPage(currentBranchPage);
    setLeafPage(0);
    setBranchId(open ? null : next.id);
    setLeafId(open ? null : next.leaves[0]?.id ?? null);
  }

  function pageBranches(page: number) {
    if (page === currentBranchPage || page < 0 || page >= branchPages) return;
    setBranchPage(page);
    setBranchOnEntrance(false);
    setBranchId(null);
    setLeafPage(0);
    setLeafId(null);
  }

  function afterWorldSave(previous: CrownWorld) {
    setWorldEditor(null);
    const current = useApexStore.getState();
    const updated = buildCrownWorlds(current.skills, current.crownLayout).find((item) => item.id === previous.id);
    if (!updated) return;
    const existing = new Set(previous.branches.map(({ id }) => id));
    const index = updated.branches.findIndex(({ id }) => !existing.has(id));
    if (index === -1) return;
    revealWorld(previous.id, updated.branches[index]);
    setBranchPage(Math.floor(index / CROWN_BRANCHES_PER_PAGE));
  }

  function pageLeaves(page: number) {
    setBranchOnEntrance(false);
    setLeafPage(page);
    setLeafId(branch?.leaves[page * CROWN_SKILLS_PER_PAGE]?.id ?? null);
  }

  function selectLeaf(next: CrownLeaf, pointer: boolean) {
    setLeafId(next.id);
    if (!narrow || !pointer) return;
    window.requestAnimationFrame(() => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      host.current?.querySelector('.crown-insight')?.scrollIntoView({ block: 'nearest', behavior });
    });
  }

  function revealDetail() {
    if (!leaf) return;
    shouldFocus.current = true;
    setFeedback({ id: 0, text: '' });
    setEnergyBurst(0);
    setDetail(true);
  }

  function revealLibrary() {
    shouldFocus.current = true;
    setLibrary(true);
  }

  function leaveDetail() {
    shouldFocus.current = true;
    setBranchOnEntrance(true);
    setDetail(false);
  }

  function practice(worldToUse: CrownWorld, node: CrownLeaf) {
    if (crownPrerequisite(worlds, node, skills)) return;
    const sphereId = getCrownSkillSphere(worldToUse, node, spheres);
    const target = findCrownSkill(node, skills) ?? (sphereId ? addSkill({
      id: node.existingId ?? node.id, name: node.title, sphereId, description: node.description, icon: 'Sparkles',
    }) : undefined);
    if (!target) return;
    logPractice(target.id, CROWN_XP, `Сессия: ${node.title}`, today);
    const current = useApexStore.getState().skills.find((item) => item.id === target.id);
    const leveled = current && current.level > target.level;
    setFeedback((previous) => leveled ? { id: 0, text: '' } : { id: previous.id + 1, text: `+${CROWN_XP} XP · Сессия записана` });
    setEnergyBurst((previous) => leveled ? 0 : previous + 1);
  }

  function editSelected() {
    if (leaf) setEditor({ target: { nodeId: leaf.id, skillId: skill?.id } });
  }

  function analyzeSelected() {
    if (leaf) openAssistant(summarizeSkill(leaf.title, leaf.description, leaf.minutes, today, skill));
  }

  function afterSave(saved: Skill) {
    const current = useApexStore.getState();
    const location = findCrownNode(buildCrownWorlds(current.skills, current.crownLayout), saved.id);
    setEditor(null);
    notify('Навык сохранён');
    if (!location) {
      revealLibrary();
      return;
    }
    shouldFocus.current = true;
    setLibrary(false);
    setWorldId(location.world.id);
    setBranchId(location.branch.id);
    setLeafId(location.leaf.id);
    setBranchOnEntrance(view !== 'world' || world?.id !== location.world.id);
    setDetail(view === 'detail');
  }

  function afterDelete() {
    setEditor(null);
    if (world && !library) {
      const current = useApexStore.getState();
      const updatedWorld = buildCrownWorlds(current.skills, current.crownLayout).find((item) => item.id === world.id);
      revealWorld(world.id, updatedWorld?.branches.find((item) => item.id === branch?.id));
      setFeedback({ id: 0, text: '' });
      setEnergyBurst(0);
    }
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    notify('Навык удалён');
  }

  function dismissLore() {
    try {
      window.localStorage.setItem(YGGDRASIL_LORE_KEY, '1');
    } catch { /* Ignore storage errors in private mode. */ }
    setShowLore(false);
  }

  const skillSphere = world && leaf ? skill?.sphereId ?? getCrownSkillSphere(world, leaf, spheres) : undefined;
  const draft: SkillDraft | undefined = leaf && skillSphere ? {
    id: skill?.id ?? leaf.existingId ?? leaf.id, sphereId: skillSphere, name: skill?.name ?? leaf.title, description: leaf.description, icon: skill?.icon ?? 'Sparkles',
  } : undefined;
  const statsSkill = dialog === 'stats' ? skill ?? (draft && createSkillRecord(draft)) : undefined;
  const tone = world ? crownTone(world.color, world.light) : crownTone('#ffc675', '#fff3dd');
  return (
    <section ref={host} className="crown" data-view={view} data-narrow={narrow} style={tone} aria-label="Крона — дерево навыков">
      <p className="sr-only" role="status">{worldStatus}</p>
      <main className="crown-main" id="workspace-content" tabIndex={-1}>
        {(view === 'overview' || view === 'world') && <div className="crown-library-shortcut crown-workspace-actions">
          <button type="button" className="action action-small" aria-pressed={showLore} onClick={() => setShowLore((prev) => !prev)} aria-label="Легенда и устройство Иггдрасиля"><BookOpen size={15} aria-hidden="true" /><span>Легенда</span></button>
          <button type="button" className="action action-small" onClick={revealLibrary} aria-label="Мои навыки"><Grid2X2 size={15} aria-hidden="true" /><span>Мои навыки</span></button>
          {!branch && (!world || world.branches.length > 0) && <button type="button" className="action action-small action-violet" onClick={() => setEditor({ branchId: shownBranches[0]?.id })} aria-label="Добавить навык"><Plus size={16} aria-hidden="true" /><span>Навык</span></button>}
        </div>}
        {showLore && (view === 'overview' || view === 'world') && (
          <aside className="crown-lore-banner" aria-labelledby="yggdrasil-lore-title">
            <div className="crown-lore-head">
              <h2 id="yggdrasil-lore-title"><BookOpen size={16} aria-hidden="true" /> Древо Иггдрасиль · Как устроена крона навыков</h2>
              <div className="crown-lore-actions">
                <button type="button" className="action action-small" onClick={() => openGuide(2)}>Весь Кодекс</button>
                <button type="button" className="action action-small action-quiet" onClick={dismissLore}>Понятно, скрыть</button>
              </div>
            </div>
            <div className="crown-lore-grid">
              <p><strong>9 миров Иггдрасиля:</strong> крупные сферы жизни. Выберите мир на карте, чтобы раскрыть его ветви, или добавьте новые миры через «+ Добавить мир».</p>
              <p><strong>Ветви и листья:</strong> направления и отдельные навыки. Линия зависимости означает, что навык открывается после освоения предыдущей ступени.</p>
              <p><strong>Гунгнир и опыт (XP):</strong> кнопка «+ Навык» создаёт свой узел на кроне; XP считает регулярное внимание, а любой навык можно отправить в «План» или Фокус.</p>
            </div>
          </aside>
        )}
        {view === 'overview' && <CrownOverview compact={compactOverview} worlds={worlds} levelUp={overviewLevelUp} onWorld={revealWorld} onLibrary={revealLibrary}
          onAddWorld={availableWorlds.length ? () => setWorldPicker(true) : undefined} />}
        <AnimatePresence initial={false} mode="popLayout">
          {view === 'library' && (
            <m.section key="library" className="crown-library"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reducedMotion ? 0 : 8, pointerEvents: 'none' }}
              transition={{ duration: reducedMotion ? 0 : .24, ease: [.16, 1, .3, 1] }}>
              <Star className="library-heading-star" />
              <button type="button" className="crown-back" onClick={revealOverview}><ArrowLeft size={18} aria-hidden="true" /> Иггдрасиль</button>
              <h1 tabIndex={-1} ref={titleRef}>Мои навыки</h1>
              <SkillMatrix worlds={worlds} animationsVisible={animationsVisible} onCreate={() => setEditor({})} onEdit={(target) => setEditor({ target })} />
            </m.section>
          )}
        </AnimatePresence>
        {view === 'world' && world && (
          <section className="crown-world-layout" data-world={world.id} data-sigil={world.sigil}>
            <div className="crown-world-scene">
              <header className="crown-world-title">
                <button type="button" className="crown-back" onClick={revealOverview}><ArrowLeft aria-hidden="true" /> Иггдрасиль</button>
                <h1 ref={titleRef} tabIndex={-1}>{world.title}</h1>
                <p className="crown-world-subtitle">{world.subtitle}</p>
                <p className="crown-world-count">
                  <CrownWorldSigil sigil={world.sigil} />
                  {skillCountLabel(countCrownLeaves(world))}
                </p>
                <div className="crown-world-tools">
                  {branch && <button type="button" className="action action-small action-violet" onClick={() => setEditor({ branchId: branch.id })}
                    aria-label={`Добавить навык в ветвь «${branch.title}»`} title={branch.title}><Plus size={16} aria-hidden="true" /> Добавить в ветвь</button>}
                  {!world.branches.length && <button type="button" className="action action-small action-violet" onClick={() => setWorldEditor('branch')}>
                    <Plus size={16} aria-hidden="true" /> Добавить ветвь
                  </button>}
                  <button type="button" className="crown-world-edit action action-quiet action-small" onClick={() => setWorldEditor('edit')}><Pencil size={14} aria-hidden="true" /> Редактировать мир</button>
                </div>
              </header>
              {branchPages > 1 && <BranchPages page={currentBranchPage} count={world.branches.length} onChange={pageBranches} />}
              <CrownWorldMap key={world.id} narrow={narrow} world={world} worlds={worlds} branches={shownBranches} visibleLeaves={shownLeaves} expanded={branch} selected={leaf} entrance={branchOnEntrance} branchPage={currentBranchPage}
                onBranchStep={branchPages > 1 ? (step) => pageBranches(currentBranchPage + step) : undefined} skills={skills} levelUp={worldLevelUp}
                onBranch={toggleBranch} onLeaf={selectLeaf} onRoot={() => revealWorld(world.id)} />
              {leafPages > 1 && <div className="crown-directory-pages">
                <MapPages name="Навыки ветви" page={currentLeafPage} count={leafPages} onChange={pageLeaves} />
              </div>}
            </div>
            <div className="crown-world-side">
              <CrownInsightCard key={leaf?.id ?? 'empty'} world={world} branch={branch} leaf={leaf} skill={skill} prerequisite={requirement}
                levelUp={worldLevelUp?.skillId === skill?.id ? worldLevelUp : undefined} onOpen={revealDetail}
                onSelectPrerequisite={requirement ? jumpToPrerequisite : undefined} />
              {leaf && <div className="crown-item-actions"><button type="button" className="action action-small" onClick={editSelected}><Pencil size={15} aria-hidden="true" /> Редактировать</button><button type="button" className="action action-small action-violet" onClick={analyzeSelected}><MimirWellSigil size={15} /> ИИ</button></div>}
            </div>
          </section>
        )}
        {view === 'detail' && world && leaf && (
          <section className="crown-detail" data-world={world.id}>
            <header className="crown-detail-heading">
              <nav className="crown-crumbs" aria-label="Путь навыка">
                <button type="button" onClick={revealOverview}>Иггдрасиль</button><span aria-hidden="true">/</span>
                <button type="button" onClick={leaveDetail}>{world.title}</button><span aria-hidden="true">/</span>
                <button type="button" onClick={leaveDetail}>{branch?.title}</button>
              </nav>
              <Star className="crown-detail-title-star" /><h1 ref={titleRef} tabIndex={-1}>{leaf.title}</h1><p>{leaf.description || 'Формат практики пока не задан.'}</p>
              <div className="crown-item-actions"><button type="button" className="action action-small" onClick={editSelected}><Pencil size={15} aria-hidden="true" /> Редактировать навык</button><button type="button" className="action action-small action-violet" onClick={analyzeSelected}><MimirWellSigil size={15} /> Разобрать с ИИ</button></div>
            </header>
            <CrownSkillDetail key={leaf.id} narrow={narrow} leaf={leaf} skill={skill} habit={habit} prerequisite={requirement} canOpenStats={Boolean(skill || draft)} levelUp={detailLevelUp}
              burst={feedback.id} message={feedback.text} onPlan={() => { if (!requirement && draft) setDialog('plan'); }}
              onComplete={() => practice(world, leaf)} onStats={() => setDialog('stats')}
              onSelectPrerequisite={requirement ? jumpToPrerequisite : undefined} />
            {energyBurst > 0 && <div key={energyBurst} className="crown-practice-light" aria-hidden="true" />}
          </section>
        )}
      </main>
      {dialog === 'plan' && leaf && !requirement && draft && (
        <CreateTaskModal heading="Запланировать сессию" defaultTitle={leaf.title} defaultSphereId={draft.sphereId} linkedSkill={draft}
          defaultDurationMinutes={leaf.minutes} defaultDate={today} onClose={() => setDialog(null)}
          onCreated={(task) => setFeedback((previous) => ({ id: previous.id + 1, text: task.placement === 'backlog' ? 'Сессия добавлена на потом' : 'Сессия добавлена в расписание' }))} />
      )}
      {statsSkill && <SkillDetailModal today={today} skill={statsSkill} readOnly={!skill || Boolean(requirement)} onClose={() => setDialog(null)}
        onEdit={() => { setDialog(null); editSelected(); }} />}
      {editor && <SkillEditor target={editor.target} defaultBranchId={editor.branchId} onClose={() => setEditor(null)} onSaved={afterSave}
        onDeleted={afterDelete}
        onArchived={(archived) => { setEditor(null); revealLibrary(); notify(archived ? 'Навык в архиве. История сохранена.' : 'Навык восстановлен'); }} />}
      {worldEditor && world && <CrownWorldEditor world={world} startBranch={worldEditor === 'branch'} onClose={() => setWorldEditor(null)} onSaved={() => afterWorldSave(world)} onRemoved={() => afterRemoveWorld(world)} />}
      {worldPicker && <CrownWorldPicker worlds={availableWorlds} onAdd={growWorld} onClose={() => closeWorldPicker()} />}
    </section>
  );
}

function BranchPages({ page, count, onChange }: { page: number; count: number; onChange: (page: number) => void }) {
  const first = page * CROWN_BRANCHES_PER_PAGE + 1;
  const last = Math.min(count, first + CROWN_BRANCHES_PER_PAGE - 1);
  return (
    <nav className="crown-branch-pages" aria-label="Перелистывание ветвей">
      <button type="button" aria-label="Предыдущие ветви" aria-disabled={first === 1} onClick={() => onChange(page - 1)}><BranchArrow /></button>
      <span className="tabular" aria-live="polite">Ветви <strong>{first === last ? first : `${first}–${last}`} из {count}</strong></span>
      <button type="button" aria-label="Следующие ветви" aria-disabled={last === count} onClick={() => onChange(page + 1)}><BranchArrow next /></button>
    </nav>
  );
}

function BranchArrow({ next = false }: { next?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" data-next={next} aria-hidden="true">
      <path d="M19 12H5m0 0 7-6m-7 6 7 6m5-9 3 3-3 3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function MapPages({ name, page, count, onChange }: { name: string; page: number; count: number; onChange: (page: number) => void }) {
  return <div className="crown-page-control" role="group" aria-label={name}>
    <button type="button" className="action-icon action-quiet" aria-label={`${name}: предыдущая страница`} onClick={() => onChange(page - 1)} disabled={page <= 0}><ChevronLeft size={16} aria-hidden="true" /></button>
    <span className="tabular" aria-live="polite">{name} · {page + 1}/{count}</span>
    <button type="button" className="action-icon action-quiet" aria-label={`${name}: следующая страница`} onClick={() => onChange(page + 1)} disabled={page >= count - 1}><ChevronRight size={16} aria-hidden="true" /></button>
  </div>;
}
