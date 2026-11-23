import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Coins, Flame, Hourglass, Link2, PauseCircle, Pencil, Plus, Shield, Trophy } from 'lucide-react';
import { useApexStore } from '../../store/useApexStore';
import type { HabitChain, HabitChainDraft } from '../../types/apex';
import { formatFocus } from '../../utils/behavior';
import { formatLocalISO, formatShortRuDate } from '../../utils/date';
import { getChainElapsed, getChainSavings, getLokiInsights, hasChainSpace, MAX_ACTIVE_CHAINS, URGE_XP_REWARD } from '../../utils/fetters';
import { numberRu } from '../../utils/progress';
import { ChainFormDialog, FenrirMedallion, fettersArt, FettersCorners, FettersEmpty, GleipnirMilestones, SlipDialog } from './FettersVisuals';
import { SigynBowlDialog } from './SigynBowlDialog';

const countForm = new Intl.PluralRules('ru');
const FETTERS_LORE_KEY = 'crown-fetters-lore-dismissed';

function isFettersLoreDismissed(): boolean {
  try {
    return window.localStorage.getItem(FETTERS_LORE_KEY) === '1';
  } catch {
    return false;
  }
}

export function FettersDashboard() {
  const chains = useApexStore((state) => state.chains);
  const spheres = useApexStore((state) => state.spheres);
  const skills = useApexStore((state) => state.skills);
  const saveChain = useApexStore((state) => state.saveChain);
  const deleteChain = useApexStore((state) => state.deleteChain);
  const recordUrge = useApexStore((state) => state.recordUrgeResisted);
  const recordSlip = useApexStore((state) => state.recordChainSlip);
  const openGuide = useApexStore((state) => state.openGuide);

  const [selectedId, setSelectedId] = useState<string>();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [bowlId, setBowlId] = useState<string>();
  const [slipId, setSlipId] = useState<string>();
  const [editing, setEditing] = useState<HabitChain | 'new' | null>(null);
  const [showLore, setShowLore] = useState(() => !isFettersLoreDismissed());

  useEffect(() => {
    const refresh = () => setNowMs(Date.now());
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const activeChains = chains.filter((chain) => chain.active);
  const pausedChains = chains.filter((chain) => !chain.active);
  const current = chains.find((chain) => chain.id === selectedId) ?? activeChains[0] ?? pausedChains[0];
  const elapsed = current && getChainElapsed(current, nowMs);
  const savings = current && getChainSavings(current, nowMs);
  const savedTime = savings?.minutesSaved ? formatFocus(savings.minutesSaved * 60) : '0 мин';
  const sphere = current && spheres.find((item) => item.id === current.sphereId);
  const linkedSkill = skills.find((item) => item.id === current?.skillId);
  const bowlChain = chains.find((chain) => chain.id === bowlId);
  const slipChain = chains.find((chain) => chain.id === slipId);
  const hasSpace = hasChainSpace(chains);
  const showChainChoices = activeChains.length > 1 || (activeChains.length > 0 && !current?.active);

  function save(draft: HabitChainDraft, id?: string) {
    const result = saveChain(draft, id);
    if (result.chainId) setSelectedId(result.chainId);
    return result;
  }

  function showPausedChain(id: string) {
    setSelectedId(id);
    window.requestAnimationFrame(() => {
      document.getElementById('fetters')?.scrollIntoView({ block: 'start' });
      document.getElementById('fetters-title')?.focus({ preventScroll: true });
    });
  }

  function dismissLore() {
    try {
      window.localStorage.setItem(FETTERS_LORE_KEY, '1');
    } catch { /* Ignore storage errors in private mode. */ }
    setShowLore(false);
  }

  return (
    <div className="ft-dashboard" id="fetters">
      {showLore && (
        <aside className="ft-card ft-lore-scroll" aria-labelledby="fetters-lore-title">
          <div className="ft-lore-head">
            <h2 className="ft-lore-title" id="fetters-lore-title">
              <BookOpen size={18} aria-hidden="true" /> Легенда об Оковах Фенрира, Глейпнире и Чаше Сигюн
            </h2>
            <div className="ft-lore-actions">
              <button type="button" className="ft-tool-button" onClick={() => openGuide(4)}>
                Открыть Кодекс
              </button>
              <button type="button" className="ft-tool-button" onClick={dismissLore}>
                Понятно, скрыть
              </button>
            </div>
          </div>
          <div className="ft-lore-grid">
            <div className="ft-lore-item">
              <strong>Волк Фенрир и 6 нитей Глейпнира (1–90 дней)</strong>
              <p>Железные цепи не удержали Фенрира — сработала лишь тонкая нить Глейпнир из шести редких вещей (от «Шума кошачьих шагов» на 1-й день до «Птичьей слюны» на 90-й). Каждый чистый день оплетает золотой круг на медальоне.</p>
            </div>
            <div className="ft-lore-item">
              <strong>Чаша Сигюн и дыхание 4-4-4 на 2 минуты</strong>
              <p>Сигюн держит чашу над ядом, не давая ему обжечь Локи. Пик дофаминового импульса длится 90–120 секунд — таймер «Тянет · Чаша Сигюн» помогает переждать волну дыханием и выполнить замену (+{URGE_XP_REWARD} XP).</p>
            </div>
            <div className="ft-lore-item">
              <strong>Шёпот и уловки Локи</strong>
              <p>Выбирая отговорку («один раз ничего не решит», «я устал»), вы фиксируете реальные триггеры. Журнал внизу показывает частые оправдания и самое уязвимое время суток.</p>
            </div>
            <div className="ft-lore-item">
              <strong>Если Фенрир рванулся</strong>
              <p>Кнопка фиксирует срыв честно и без стыда: текущий отсчёт обнулится, но ваш рекорд дней и весь накопленный опыт останутся с вами.</p>
            </div>
          </div>
        </aside>
      )}
      {!current || !elapsed || !savings ? <FettersEmpty onAdd={() => setEditing('new')} showLore={showLore} onToggleLore={() => setShowLore((prev) => !prev)} /> : (
        <>
          <section className="ft-stage" aria-labelledby="fetters-title">
            <div className="ft-tool-row">
              {showChainChoices && <div className="ft-chain-tabs" role="group" aria-label="Сдерживаемые привычки">
                {activeChains.map((chain) => (
                  <button type="button" className="ft-chain-tab" key={chain.id}
                    aria-pressed={current.id === chain.id} onClick={() => setSelectedId(chain.id)}>
                    <Shield size={14} aria-hidden="true" /> {chain.title}
                  </button>
                ))}
              </div>}
              <div className="ft-tools">
                <button type="button" className="ft-tool-button" aria-pressed={showLore} onClick={() => setShowLore((prev) => !prev)}>
                  <BookOpen size={14} aria-hidden="true" /> Легенда
                </button>
                <button type="button" className="ft-tool-button" onClick={() => setEditing(current)}
                  aria-label={'Настроить оковы · ' + current.title}>
                  <Pencil size={14} aria-hidden="true" /> Настроить
                </button>
                <button type="button" className="ft-tool-button" onClick={() => setEditing('new')}
                  title={hasSpace ? undefined : 'До ' + MAX_ACTIVE_CHAINS + ' активных оков. Новые сохранятся на паузе.'}>
                  <Plus size={16} aria-hidden="true" /> Новые оковы
                </button>
              </div>
            </div>

            <FenrirMedallion forgedCount={elapsed.forgedCount} nextProgress={elapsed.nextProgress} days={elapsed.days} hours={elapsed.hours} />
            <div className="ft-stage-copy">
              <h1 id="fetters-title" data-gj-heading tabIndex={-1}>{current.title}</h1>
              <p className="ft-sphere">{sphere?.name ?? 'Самоконтроль'}{current.active ? '' : ' · На паузе'}</p>

              <dl className="ft-metrics">
                <div>
                  <Trophy aria-hidden="true" />
                  <dt>Рекорд</dt>
                  <dd>{elapsed.currentBestDays} дн.</dd>
                </div>
                <div>
                  <img src={import.meta.env.BASE_URL + 'crown/chronicle-knot.webp'} alt="" width="44" height="44" />
                  <dt>Устоял</dt>
                  <dd>{current.urges.length} {countForm.select(current.urges.length) === 'few' ? 'раза' : 'раз'}</dd>
                </div>
                <div>
                  {current.minutesPerDay || !current.moneyPerDay ? <Hourglass aria-hidden="true" /> : <Coins aria-hidden="true" />}
                  <dt>Сбережено</dt>
                  <dd>
                    {current.minutesPerDay ? savedTime : current.moneyPerDay ? numberRu.format(savings.moneySaved) + ' ₽' : '—'}
                    {Boolean(current.minutesPerDay && current.moneyPerDay) && <small>{numberRu.format(savings.moneySaved)} ₽</small>}
                  </dd>
                </div>
              </dl>
              {linkedSkill && <p className="ft-linked-skill"><Link2 size={14} aria-hidden="true" /> {linkedSkill.name}</p>}
            </div>
          </section>

          <div className="ft-command-frame">
            <FettersCorners />
            <GleipnirMilestones key={current.id} forgedCount={elapsed.forgedCount} nextProgress={elapsed.nextProgress} totalDays={elapsed.totalDaysFloat} />

            <section className="ft-command" aria-labelledby="fetters-replacement-title">
              <div className="ft-replacement">
                <img src={fettersArt + 'sigyn.webp'} alt="" width="320" height="289" />
                <div>
                  <h2 id="fetters-replacement-title">Замена на 2 минуты</h2>
                  <p>{current.replacement}</p>
                </div>
              </div>
              <div className="ft-actions">
                <button type="button" className="ft-ornate-button ft-button-gold" onClick={() => setBowlId(current.id)}>
                  <FettersCorners /> Тянет · Чаша Сигюн
                </button>
                <button type="button" className="ft-ornate-button" onClick={() => setSlipId(current.id)}>
                  <FettersCorners /> Фенрир рванулся
                </button>
              </div>
            </section>
          </div>

          <ChainJournal chain={current} />
        </>
      )}

      {pausedChains.length > 0 && (
        <details className="disclosure ft-card">
          <summary className="text-sm font-medium">
            <span className="flex items-center gap-2"><PauseCircle size={15} aria-hidden="true" /> Оковы на паузе · {pausedChains.length}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {pausedChains.map((chain) => (
              <li key={chain.id} className="ft-log-entry flex items-center justify-between gap-2 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium break-words">{chain.title}</p>
                  <p className="ft-muted text-xs">Рекорд {chain.bestStreakDays} дн. · Удержано {chain.urges.length}</p>
                </div>
                <button type="button" className="ft-tool-button" aria-pressed={current?.id === chain.id}
                  onClick={() => showPausedChain(chain.id)}>Показать</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {bowlChain && (
        <SigynBowlDialog key={bowlChain.id} chain={bowlChain}
          onResist={(excuse, usedTimer) => recordUrge(bowlChain.id, excuse, usedTimer)} onClose={() => setBowlId(undefined)} />
      )}

      {slipChain && (
        <SlipDialog key={slipChain.id} chain={slipChain} currentDays={getChainElapsed(slipChain, nowMs).days}
          onSlip={(trigger, nextStep) => {
            recordSlip(slipChain.id, trigger, nextStep);
            setNowMs(Date.now());
          }}
          onClose={() => setSlipId(undefined)} />
      )}

      {editing && (
        <ChainFormDialog chain={editing === 'new' ? undefined : editing} chains={chains} spheres={spheres} skills={skills}
          onSave={save} onDelete={(id) => { deleteChain(id); if (selectedId === id) setSelectedId(undefined); }}
          onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function ChainJournal({ chain }: { chain: HabitChain }) {
  const { topExcuses, peakWindow, totalResisted } = getLokiInsights(chain);
  const entries = [
    ...chain.urges.map((item) => ({ kind: 'urge', at: item.at, id: item.id, title: item.excuse, detail: item.usedTimer ? 'С таймером дыхания' : 'Быстрая отметка' })),
    ...chain.slips.map((item) => ({ kind: 'slip', at: item.at, id: item.id, title: item.trigger, detail: ['Срыв после ' + item.previousDays + ' дн.', item.nextStep].filter(Boolean).join(' · ') })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <details className="disclosure ft-card ft-journal">
      <summary>
        <span><Flame size={16} aria-hidden="true" /> Уловки Локи <small>{entries.length}</small></span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      {entries.length === 0 ? (
        <p className="ft-muted text-sm">Здесь появятся причины порывов и записи о новых отсчётах.</p>
      ) : (
        <div className="ft-history">
          {totalResisted > 0 && peakWindow && <p className="ft-muted text-sm">Чаще всего · {peakWindow.toLowerCase()}</p>}
          {topExcuses.length > 0 && <ul className="ft-top-excuses" aria-label="Частые причины">
            {topExcuses.map(({ text, count }) => <li key={text}>{text} <strong>{count}×</strong></li>)}
          </ul>}
          <ul className="ft-journal-entries" aria-label="Летопись порывов и срывов">
            {entries.slice(0, 12).map((entry) => (
              <li key={entry.id} className="ft-log-entry">
                <div>
                  <p data-kind={entry.kind}><strong>{entry.kind === 'urge' ? 'Устоял' : 'Новый отсчёт'}</strong> · {entry.title}</p>
                  <small>{entry.detail}</small>
                </div>
                <time dateTime={entry.at}>{formatShortRuDate(formatLocalISO(new Date(entry.at)))}</time>
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}
