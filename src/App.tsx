import { useCallback, useEffect, useMemo, useState } from 'react';
import { BOTS, botName, type BotId } from './bots/names';
import { isReady } from './cards/effects';
import { DATA, deckList, heroData } from './cards/library';
import { DecksPage } from './decks/DecksPage';
import { check, flat } from './decks/rules';
import { savedDecks } from './decks/store';
import { newDuel, type DuelConfig, type FormatId } from './engine';
import { GlossaryList, GlossarySheet, LearnPage } from './learn/LearnPage';
import { LessonScreen } from './learn/LessonScreen';
import { lesson as findLesson } from './learn/lessons';
import { started, upNext } from './learn/progress';
import { Duel } from './table/Duel';
import { useSettings, type Settings } from './table/settings';
import { botPartner, forgetDuel, savedDuel, type Match } from './table/useDuel';
import { Glossary } from './ui/CardFace';
import { heroArt } from './ui/art';

/** Inside another page (`?embed=1`), the site header gives way to one small link. */
const EMBED = new URLSearchParams(location.search).get('embed') === '1';

/** The hero everyone starts with. */
const FIRST = 'arielle-salt';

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

/** `near` is the bot on your side of the table, when you're only watching. */
interface Going { cfg: DuelConfig; bot: BotId; near?: BotId; resume: boolean }

/** Two of the same bot need telling apart. */
const names = (near: BotId, far: BotId): [string, string] => (near === far ? [`${botName(near)} A`, `${botName(far)} B`] : [botName(near), botName(far)]);

function Match1({ going, settings, change, onLeave, onRematch }: { going: Going; settings: Settings; change: (s: Partial<Settings>) => void; onLeave: () => void; onRematch: () => void }) {
  const { cfg, bot, near } = going;
  const match = useMemo<Match>(() => ({
    start: newDuel(cfg), foe: botPartner(bot, cfg.seed), ...(near ? { near: botPartner(near, cfg.seed + 7919, 0), save: null } : { save: going }),
  }), [going, cfg, bot, near]);
  const [nearName, foeName] = near ? names(near, bot) : [undefined, botName(bot)];
  return <Duel match={match} foeName={foeName} nearName={nearName} settings={settings} change={change} onLeave={onLeave} onRematch={onRematch} />;
}

export function App() {
  const [settings, change] = useSettings();
  const [route, go] = useRoute();
  const [duel, setDuel] = useState<Going | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const saved = savedDuel();

  const deal = ({ cfg, bot, near }: Setup) => {
    if (!near) forgetDuel(); // Watching leaves your own duel where it was.
    setDuel({ cfg: { ...cfg, seed: Math.floor(Math.random() * 2 ** 31) }, bot, near, resume: false });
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
    body = <Match1 key={duel.cfg.seed} going={duel} settings={settings} change={change} onLeave={() => go('play')} onRematch={() => deal(duel)} />;
  } else if (learning) {
    body = <LessonScreen key={learning.id} lesson={learning} settings={settings} change={change} onLeave={() => go('learn')} onNext={(id) => go(id ? `learn/${id}` : 'play')} />;
  } else {
    body = (
      <>
        {EMBED ? page && <nav className="home-link" aria-label="Site"><button onClick={() => go('')}>Home</button></nav> : <nav className="site" aria-label="Site"><button className="brand" onClick={() => go('')}>Muscle Memories</button>{([['learn', 'Learn'], ['play', 'Play'], ['decks', 'Decks'], ['glossary', 'Glossary']] as const).map(([to, name]) => <button key={to} className={page === to ? 'on' : ''} aria-current={page === to ? 'page' : undefined} onClick={() => go(to)}>{name}</button>)}</nav>}
        {page === 'learn' ? <LearnPage go={go} /> : page === 'glossary' ? <main className="page"><h1>Glossary</h1><GlossaryList /></main>
          : page === 'decks' ? <DecksPage at={route.slice('decks/'.length)} go={go} />
          : page === 'play' || page === 'duel' ? <PlaySetup key={arg} chosen={arg} go={go} saved={saved !== null} resume={resume} forget={() => { forgetDuel(); change({}); }} deal={deal} /> : <Home go={go} saved={saved !== null} resume={resume} />}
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
          <button className="door" onClick={() => go('play')}><b>Play</b><small>Pick a hero and an opponent, or watch two bots.</small></button>
          <button className="door" onClick={() => go('decks')}><b>Decks</b><small>Build your own, or look through ours.</small></button>
        </div>
      )}
      {!started() && !saved && <p className="dim">Played before? <button className="link" onClick={() => go('play')}>Go straight to a duel</button></p>}
    </main>
  );
}

interface Setup { cfg: Omit<DuelConfig, 'seed'>; bot: BotId; near?: BotId }

/** Heroes the ready-made Memento decks were matched for. Either hero may name the other. */
const paired = (a: string, b: string) => heroData(a).memento.balancedAgainst === b || heroData(b).memento.balancedAgainst === a;
/** Ready-made decks that haven't had enough play yet. */
const UNTESTED = ['paul-ariety/nostalgia'];
/** Formats whose Mettle hasn't been settled at a real table yet. */
const NEW: FormatId[] = ['instinct'];

function PlaySetup({ chosen, saved, resume, forget, deal, go }: { chosen?: string; saved: boolean; resume: () => void; forget: () => void; deal: (s: Setup) => void; go: (to: string) => void }) {
  const decks = useMemo(savedDecks, []);
  const from = decks.find((d) => d.id === chosen);
  const [format, setFormat] = useState<FormatId>(from?.format ?? 'memento');
  const [heroes, setHeroes] = useState<[string, string]>([from?.hero ?? FIRST, from?.hero === 'drew-blood' ? FIRST : 'drew-blood']);
  const [picked, setPicked] = useState<[string, string]>([from?.id ?? '', '']);
  const [bot, setBot] = useState<BotId>('timmy');
  const [watching, setWatching] = useState(chosen === 'watch');
  const [near, setNear] = useState<BotId>('spike');
  const [arena, setArena] = useState(false);
  const [first, setFirst] = useState<'' | '0' | '1'>('');
  // Everyone's starting hero comes first. The rest keep the data's order.
  const list = [...DATA.heroes].sort((a, b) => Number(b.id === FIRST) - Number(a.id === FIRST));
  const both = (p: 0 | 1, x: string) => (was: [string, string]): [string, string] => (p ? [was[0], x] : [x, was[1]]);
  const options = (p: 0 | 1) => decks.filter((d) => d.hero === heroes[p] && d.format === format);
  const deckOf = (p: 0 | 1) => options(p).find((d) => d.id === picked[p] && !check(d).length);
  const pick = (p: 0 | 1, title: string) => (
    <fieldset>
      <legend>{title}</legend>
      {list.map((h) => (
        <button key={h.id} className={`hero${heroes[p] === h.id ? ' on' : ''}`} aria-pressed={heroes[p] === h.id} disabled={!isReady(h.id)} onClick={() => setHeroes(both(p, h.id))}>
          <img className="crest" src={heroArt(h.id)} alt="" /><b>{h.name}</b>{h.elements.join(' and ')} · {h.archetype}
          {!p && !watching && h.id === FIRST && <span className="pill">Start here</span>}{!isReady(h.id) && <span className="pill">Coming soon</span>}
          {p === 1 && format === 'memento' && !deckOf(0) && paired(heroes[0], h.id) && <span className="pill">Even match</span>}
          {UNTESTED.includes(`${h.id}/${format}`) && <span className="pill warn">Untested deck</span>}
        </button>
      ))}
      {options(p).length > 0 && (
        <label className="deck-pick">Deck <select value={deckOf(p)?.id ?? ''} onChange={(e) => setPicked(both(p, e.target.value))}>
          <option value="">Ready-made</option>
          {options(p).map((d) => { const bad = check(d).length > 0; return <option key={d.id} value={d.id} disabled={bad}>{d.name}{bad ? ' (not finished)' : ''}</option>; })}
        </select></label>
      )}
    </fieldset>
  );
  const pilot = (title: string, value: BotId, set: (b: BotId) => void) => (
    <fieldset>
      <legend>{title}</legend>
      {BOTS.map((b) => <button key={b.id} className={`hero${value === b.id ? ' on' : ''}`} aria-pressed={value === b.id} onClick={() => set(b.id)}><b>{b.name}</b>{b.line}</button>)}
    </fieldset>
  );
  const start = () => {
    const cards = (p: 0 | 1) => { const d = deckOf(p); return d ? flat(d) : deckList(heroes[p], format); };
    deal({ cfg: { format, heroes, arena, ...((deckOf(0) || deckOf(1)) && { decks: [cards(0), cards(1)] }), ...(first && { first: Number(first) as 0 | 1 }) }, bot, near: watching ? near : undefined });
  };
  return (
    <main className="page start">
      <h1>Play</h1>
      {saved && <div className="row"><button className="big-btn" onClick={resume}>Continue your duel</button><button onClick={forget}>Forget it</button></div>}
      <fieldset>
        <legend>Who's playing</legend>
        {([[false, 'You', 'Take on a bot.'], [true, 'Two bots', 'Sit back and watch, with both hands face up.']] as const).map(([w, name, line]) => <button key={name} className={`hero${watching === w ? ' on' : ''}`} aria-pressed={watching === w} onClick={() => setWatching(w)}><b>{name}</b>{line}</button>)}
      </fieldset>
      <fieldset>
        <legend>Format</legend>
        {([['memento', 'A quick duel with small decks, one of each card.'], ['instinct', 'The middle length: 40 cards, two of each.'], ['nostalgia', 'The full-length duel, with the most Mettle and the biggest decks.']] as const).map(([f, line]) => <button key={f} className={`hero${format === f ? ' on' : ''}`} aria-pressed={format === f} onClick={() => setFormat(f)}><b>{DATA.formats[f].name}</b>{line}{NEW.includes(f) && <span className="pill warn">New, numbers may change</span>}</button>)}
      </fieldset>
      {watching && pilot('First bot', near, setNear)}
      {pick(0, watching ? "First bot's hero" : 'Your hero')}
      <p><button onClick={() => go('decks')}>Build a deck</button></p>
      {pilot(watching ? 'Second bot' : 'Your opponent', bot, setBot)}
      {pick(1, watching ? "Second bot's hero" : 'Their hero')}
      <div className="row">
        <label>First turn <select value={first} onChange={(e) => setFirst(e.target.value as typeof first)}><option value="">Coin flip</option><option value="0">{watching ? 'First bot' : 'You'}</option><option value="1">{watching ? 'Second bot' : 'Them'}</option></select></label>
        <label><input type="checkbox" checked={arena} onChange={(e) => setArena(e.target.checked)} /> Play in an arena</label>
        <button className="big-btn" onClick={start}>{watching ? 'Watch the duel' : 'Start a duel'}</button>
      </div>
    </main>
  );
}
