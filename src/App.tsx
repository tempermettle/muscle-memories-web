import { useState } from 'react';
import { BOTS, type BotId } from './bots/names';
import { DATA } from './cards/library';
import { CARDS } from './cards/effects';
import type { DuelConfig } from './engine';
import { Duel } from './table/Duel';
import { useSettings } from './table/settings';
import { forgetDuel, savedDuel } from './table/useDuel';

/** Heroes whose whole deck can be played. The rest arrive one release at a time. */
const ready = DATA.heroes.filter((h) => h.memento.deck.every(([id]) => CARDS[id]));

export function App() {
  const [settings, change] = useSettings();
  const [duel, setDuel] = useState<{ cfg: DuelConfig; bot: BotId; resume: boolean } | null>(null);
  const [saved, setSaved] = useState(savedDuel);
  const [mine, setMine] = useState('arielle-salt');
  const [theirs, setTheirs] = useState('drew-blood');
  const [bot, setBot] = useState<BotId>('timmy');
  const [arena, setArena] = useState(false);

  const deal = (heroes: [string, string], foe: BotId, arenaOn: boolean) => {
    forgetDuel();
    setDuel({ cfg: { seed: Math.floor(Math.random() * 2 ** 31), format: 'memento', heroes, arena: arenaOn }, bot: foe, resume: false });
  };

  if (duel) {
    return (
      <Duel
        key={duel.cfg.seed} cfg={duel.cfg} bot={duel.bot} resume={duel.resume} settings={settings} change={change}
        onLeave={() => { setSaved(savedDuel()); setDuel(null); }}
        onRematch={() => deal(duel.cfg.heroes, duel.bot, duel.cfg.arena ?? false)}
      />
    );
  }
  const pick = (title: string, value: string, set: (id: string) => void) => (
    <fieldset>
      <legend>{title}</legend>
      {ready.map((h) => (
        <button key={h.id} className={`hero${value === h.id ? ' on' : ''}`} aria-pressed={value === h.id} onClick={() => set(h.id)}>
          <b>{h.name}</b>{h.elements.join(' and ')} · {h.archetype}
        </button>
      ))}
    </fieldset>
  );
  return (
    <main className="start">
      <h1>Muscle Memories</h1>
      <p className="lede">A card game that plays like a fighting game. Every card is a move, a resource and a block.</p>
      {saved && (
        <div className="row" style={{ marginBottom: 24 }}>
          <button className="big-btn" onClick={() => setDuel({ cfg: saved.cfg, bot: saved.bot, resume: true })}>Continue your duel</button>
          <button onClick={() => { forgetDuel(); setSaved(null); }}>Forget it</button>
        </div>
      )}
      {pick('Your hero', mine, setMine)}
      <fieldset>
        <legend>Your opponent</legend>
        {BOTS.map((b) => (
          <button key={b.id} className={`hero${bot === b.id ? ' on' : ''}`} aria-pressed={bot === b.id} onClick={() => setBot(b.id)}><b>{b.name}</b>{b.line}</button>
        ))}
      </fieldset>
      {pick('Their hero', theirs, setTheirs)}
      <div className="row">
        <label><input type="checkbox" checked={arena} onChange={(e) => setArena(e.target.checked)} /> Play in an arena</label>
        <button className="big-btn" onClick={() => deal([mine, theirs], bot, arena)}>Start a duel</button>
      </div>
    </main>
  );
}
