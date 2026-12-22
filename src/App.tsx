import { useCallback, useEffect, useMemo, useState } from 'react';
import { BOTS, botName, type BotId } from './bots/names';
import { CARDS } from './cards/effects';
import { DATA } from './cards/library';
import { newDuel, type DuelConfig } from './engine';
import { GlossaryList, GlossarySheet, LearnPage } from './learn/LearnPage';
import { LessonScreen } from './learn/LessonScreen';
import { lesson as findLesson } from './learn/lessons';
import { started, upNext } from './learn/progress';
import { Duel } from './table/Duel';
import { useSettings, type Settings } from './table/settings';
import { botPartner, forgetDuel, savedDuel, type Match } from './table/useDuel';
import { Glossary } from './ui/CardFace';

/** The hero everyone starts with. */
const FIRST = 'arielle-salt';
const isReady = (id: string): boolean => DATA.heroes.find((h) => h.id === id)!.memento.deck.every(([c]) => CARDS[c]);

function useRoute(): [string, (to: string) => void] {
  const read = () => location.hash.replace(/^#\/?/, '');
  const [route, set] = useState(read);
  useEffect(() => {
    const on = () => { set(read()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return [route, useCallback((to: string) => { location.hash = `#/${to}`; }, [])];
}

interface Going { cfg: DuelConfig; bot: BotId; resume: boolean }

function Match1({ going, settings, change, onLeave, onRematch }: { going: Going; settings: Settings; change: (s: Partial<Settings>) => void; onLeave: () => void; onRematch: () => void }) {
  const match = useMemo<Match>(() => ({ start: newDuel(going.cfg), foe: botPartner(going.bot, going.cfg.seed), save: going }), [going]);
  return <Duel match={match} foeName={botName(going.bot)} settings={settings} change={change} onLeave={onLeave} onRematch={onRematch} />;
}

export function App() {
  const [settings, change] = useSettings();
  const [route, go] = useRoute();
  const [duel, setDuel] = useState<Going | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const saved = savedDuel();

  const deal = (heroes: [string, string], bot: BotId, arena: boolean) => {
    forgetDuel();
    setDuel({ cfg: { seed: Math.floor(Math.random() * 2 ** 31), format: 'memento', heroes, arena }, bot, resume: false });
    go('duel');
  };
  const resume = () => {
    if (!saved) return;
    setDuel({ cfg: saved.cfg, bot: saved.bot, resume: true });
    go('duel');
  };

  const [page, arg] = route.split('/');
  const learning = page === 'learn' && arg ? findLesson(arg) : undefined;
  let body;
  if (page === 'duel' && duel) {
    body = <Match1 key={duel.cfg.seed} going={duel} settings={settings} change={change} onLeave={() => go('play')} onRematch={() => deal(duel.cfg.heroes, duel.bot, duel.cfg.arena ?? false)} />;
  } else if (learning) {
    body = <LessonScreen key={learning.id} lesson={learning} settings={settings} change={change} onLeave={() => go('learn')} onNext={(id) => go(id ? `learn/${id}` : 'play')} />;
  } else {
    body = (
      <>
        <nav className="site" aria-label="Site"><button className="brand" onClick={() => go('')}>Muscle Memories</button>{([['learn', 'Learn'], ['play', 'Play'], ['glossary', 'Glossary']] as const).map(([to, name]) => <button key={to} className={page === to ? 'on' : ''} aria-current={page === to ? 'page' : undefined} onClick={() => go(to)}>{name}</button>)}</nav>
        {page === 'learn' ? <LearnPage go={go} /> : page === 'glossary' ? <main className="page"><h1>Glossary</h1><GlossaryList /></main>
          : page === 'play' || page === 'duel' ? <PlaySetup saved={saved !== null} resume={resume} forget={() => { forgetDuel(); change({}); }} deal={deal} /> : <Home go={go} saved={saved !== null} resume={resume} />}
      </>
    );
  }
  return (
    <Glossary.Provider value={setWord}>
      {body}
      {word !== null && <GlossarySheet word={word} onClose={() => setWord(null)} />}
    </Glossary.Provider>
  );
}

function Home({ go, saved, resume }: { go: (to: string) => void; saved: boolean; resume: () => void }) {
  const next = upNext();
  return (
    <main className="page home">
      <h1>Muscle Memories</h1>
      <p className="lede">A card game that plays like a fighting game. Every card is a move, a resource and a block.</p>
      {!started() && !saved ? <p><button className="big-btn huge" onClick={() => go('learn/first-hit')}>Play your first duel</button></p> : (
        <div className="doors">
          {saved && <button className="door main" onClick={resume}><b>Continue</b><small>Your duel is where you left it.</small></button>}
          {next && <button className={`door${saved ? '' : ' main'}`} onClick={() => go(`learn/${next.id}`)}><b>Learn</b><small>Next up: {next.title}</small></button>}
          <button className="door" onClick={() => go('play')}><b>Play</b><small>Pick a hero and an opponent.</small></button>
        </div>
      )}
      {!started() && !saved && <p className="dim">Played before? <button className="link" onClick={() => go('play')}>Go straight to a duel</button></p>}
    </main>
  );
}

function PlaySetup({ saved, resume, forget, deal }: { saved: boolean; resume: () => void; forget: () => void; deal: (h: [string, string], bot: BotId, arena: boolean) => void }) {
  const [mine, setMine] = useState(FIRST);
  const [theirs, setTheirs] = useState('drew-blood');
  const [bot, setBot] = useState<BotId>('timmy');
  const [arena, setArena] = useState(false);
  // Everyone's starting hero comes first. The rest keep the data's order.
  const heroes = [...DATA.heroes].sort((a, b) => Number(b.id === FIRST) - Number(a.id === FIRST));
  const pick = (title: string, value: string, set: (id: string) => void, tag: boolean) => (
    <fieldset>
      <legend>{title}</legend>
      {heroes.map((h) => (
        <button key={h.id} className={`hero${value === h.id ? ' on' : ''}`} aria-pressed={value === h.id} disabled={!isReady(h.id)} onClick={() => set(h.id)}>
          <b>{h.name}</b>{h.elements.join(' and ')} · {h.archetype}{tag && h.id === FIRST && <span className="pill">Start here</span>}{!isReady(h.id) && <span className="pill">Coming soon</span>}
        </button>
      ))}
    </fieldset>
  );
  return (
    <main className="page start">
      <h1>Play</h1>
      {saved && <div className="row"><button className="big-btn" onClick={resume}>Continue your duel</button><button onClick={forget}>Forget it</button></div>}
      {pick('Your hero', mine, setMine, true)}
      <fieldset>
        <legend>Your opponent</legend>
        {BOTS.map((b) => <button key={b.id} className={`hero${bot === b.id ? ' on' : ''}`} aria-pressed={bot === b.id} onClick={() => setBot(b.id)}><b>{b.name}</b>{b.line}</button>)}
      </fieldset>
      {pick('Their hero', theirs, setTheirs, false)}
      <div className="row">
        <label><input type="checkbox" checked={arena} onChange={(e) => setArena(e.target.checked)} /> Play in an arena</label>
        <button className="big-btn" onClick={() => deal([mine, theirs], bot, arena)}>Start a duel</button>
      </div>
    </main>
  );
}
