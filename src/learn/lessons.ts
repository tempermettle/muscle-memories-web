import type { Lesson } from './types';

/**
 * Every lesson, as data. Numbers in {braces} are read from the rules and cards
 * when the lesson is shown, and `needs` says which ones it was built around.
 * `solve` is a worked answer that a test plays on the real engine.
 */
export const LESSONS: Lesson[] = [
  /* ------------------------------------------------------------ quick guide */
  {
    id: 'first-hit', section: 'quick', title: 'Land a hit', why: 'This is a fighting game played with cards. Start with the good part.',
    recap: 'That is the whole game in one move: play an attack, and whatever they fail to block comes off their Mettle.',
    needs: { 'gale-strike.atk': 7, 'gale-strike.startup': 2 },
    scenes: [{
      you: { hand: ['gale-strike', 'slip-wind', 'tailspin'], deck: ['swoop'] },
      them: { mettle: 7, deck: ['swoop'] },
      steps: [{ ask: 'They are one good hit from losing. Tap Gale Strike, then press Attack.', until: { when: 'win' }, point: 'card:gale-strike', fail: [{ on: { when: 'endTurn' }, text: 'You ended your turn without swinging. Give it another go.' }] }],
      solve: [{ play: 'gale-strike' }],
    }],
  },
  {
    id: 'mettle', section: 'quick', title: 'How you win', why: 'Everything comes down to one number.',
    recap: 'Get their Mettle to zero before they get yours there. That is a knockout.',
    needs: { mettle: 18, 'hilt-bash.atk': 5 },
    scenes: [{
      turn: 'them',
      you: { hand: ['iron-strike', 'twin-edge', 'dead-weight'], deck: ['swoop'] },
      them: { hand: ['hilt-bash', 'whetstone'], deck: ['swoop'] },
      script: { main: [{ play: 'hilt-bash' }] },
      steps: [
        { say: 'This is your Mettle: your health. You start on {mettle}, and at zero you are knocked out.', point: 'yourMettle' },
        { say: 'Hardly anything gives Mettle back, so every point counts.', point: 'yourMettle' },
        { ask: 'Here comes an attack for {hilt-bash.atk}. Block with cards from your hand, or take it and watch your Mettle drop.', until: { when: 'attackDone', by: 'them' }, point: 'bar' },
      ],
      solve: [{ block: [] }],
    }],
  },
  {
    id: 'three-jobs', section: 'quick', title: 'One card, three jobs', why: 'No card is ever dead weight.',
    recap: 'A move, a resource or a block. Which one each card should be is the decision you make all game.',
    needs: { 'iron-strike.startup': 2, 'hilt-bash.atk': 5 },
    scenes: [{
      you: { hand: ['iron-strike', 'whetstone', 'dead-weight', 'twin-edge'], deck: ['anvil-guard', 'gale-strike', 'swoop', 'flyby', 'plunge'] },
      them: { hand: ['hilt-bash', 'anvil-guard'], deck: ['swoop', 'flyby'] },
      script: { main: [{ play: 'hilt-bash' }] },
      steps: [
        { ask: 'Job one: a move. Attack with Iron Strike. Watch what pays for it.', until: { when: 'attackDone', by: 'you' }, point: 'card:iron-strike', only: true },
        { say: 'Job two: a resource. The cards you pitched to pay for it went to your Memory, not the bin. You will spend them again.', point: 'yourMemory' },
        { ask: 'Now end your turn.', until: { when: 'endTurn' }, point: 'bar', only: true },
        { ask: 'Job three: a block. Tap cards in your hand to stop this attack. The blue number is what each one stops.', until: { when: 'attackDone', by: 'them' }, point: 'hand' },
      ],
      solve: [{ play: 'iron-strike', pitch: ['whetstone', 'dead-weight'] }, { end: true }, { block: ['twin-edge', 'anvil-guard'] }],
    }],
  },
  {
    id: 'one-turn', section: 'quick', title: 'One turn, start to finish', why: 'Every turn has the same shape.',
    recap: 'Stand up, play your cards, draw back up to {grasp}. That is a turn.',
    needs: { grasp: 6 },
    scenes: [{
      you: { hand: ['twin-edge', 'whetstone', 'anvil-guard', 'iron-strike'], deck: ['gale-strike', 'swoop', 'flyby', 'plunge', 'tailspin', 'slip-wind'] },
      them: { deck: ['swoop', 'flyby'] },
      steps: [
        { say: 'Start, Main, End. At the start your fighter stands up. In Main you play cards. At the end you draw.', point: 'phases' },
        { ask: 'You are in Main. Attack with anything you like.', until: { when: 'attackDone', by: 'you' }, point: 'hand' },
        { ask: 'Attacking tires your fighter out for the turn. End it, and watch your hand fill back up to {grasp}.', until: { when: 'yourTurn' }, point: 'bar' },
      ],
      solve: [{ play: 'twin-edge' }, { end: true }],
    }],
  },

  /* ----------------------------------------------------------------- basics */
  {
    id: 'block', section: 'basics', title: 'Block with your hand', why: 'Your hand is your health bar’s best friend.',
    recap: 'Add up the DEF of your blockers. Meet the attack’s ATK and nothing gets through. Two ordinary cards stop an ordinary attack.',
    needs: { 'gale-strike.atk': 7, 'dead-weight.def': 4, 'iron-strike.def': 3, 'twin-edge.def': 3 },
    scenes: [{
      turn: 'them',
      you: { hand: ['iron-strike', 'dead-weight', 'twin-edge', 'hilt-bash'], deck: ['swoop'] },
      them: { hand: ['gale-strike', 'slip-wind', 'tailspin'], deck: ['swoop'] },
      script: { main: [{ play: 'gale-strike' }] },
      steps: [
        { say: 'An attack is coming. Any card in your hand can block, whatever else it does. Its DEF is the blue number.', point: 'hand' },
        { say: 'Blockers go to your graveyard, so use as few as you can.', point: 'hand' },
        {
          ask: 'Stop all {gale-strike.atk}. The button tells you what will happen before you commit.', until: { when: 'attackDone', by: 'them', full: true }, point: 'hand',
          fail: [{ on: { when: 'attackDone', by: 'them', full: false }, text: 'Some of it got through. Look for blue numbers that add up to {gale-strike.atk} or more.' }],
        },
      ],
      solve: [{ block: ['iron-strike', 'dead-weight'] }],
    }],
  },
  {
    id: 'read-a-card', section: 'basics', title: 'Reading a card', why: 'Five spots on a card tell you everything.',
    recap: 'Red hits, blue blocks, round pips are what you pitch, square pips go back under your deck.',
    needs: { 'flyby.atk': 7, 'flyby.def': 3, 'flyby.startup': 2, 'flyby.recovery': 1 },
    scenes: [{
      you: { hand: ['flyby'] }, them: {}, solve: [],
      steps: [
        { tap: 'atk', card: 'flyby', ask: 'How hard does it hit? Tap its ATK.', right: 'ATK, in red. This one swings for {flyby.atk}.' },
        { tap: 'def', card: 'flyby', ask: 'How much does it stop when you block with it? Tap its DEF.', right: 'DEF, in blue. It stops {flyby.def}.' },
        { tap: 'cost', card: 'flyby', ask: 'What does it cost to play? Tap its Startup, the round pips.', right: 'Startup. Pitch one card of that element for each pip.' },
        { tap: 'recovery', card: 'flyby', ask: 'It also has a square grey pip. Tap it.', right: 'Recovery. That many Memory cards go back under your deck.' },
        { tap: 'text', card: 'flyby', ask: 'Last one. Tap what it does when it lands.', right: '“On connect” means it was hit or blocked. “On hit” means damage got through.' },
      ],
    }],
  },
  {
    id: 'paying', section: 'basics', title: 'Paying for a card', why: 'Big moves cost cards, but the cards come back.',
    recap: 'Startup: pitch cards into Memory. Recovery: send Memory cards back under your deck, and the ones you just pitched count.',
    needs: { 'gale-strike.startup': 2, 'plunge.startup': 2, 'plunge.recovery': 1 },
    scenes: [
      {
        you: { hand: ['gale-strike', 'slip-wind', 'tailspin', 'iron-strike', 'twin-edge'], deck: ['swoop'] },
        them: { deck: ['swoop'] },
        steps: [
          { say: 'Gale Strike costs {gale-strike.startup} Air. You pay by pitching that many Air cards from your hand.', point: 'card:gale-strike' },
          { ask: 'Tap it. The cheapest payment is picked for you, in gold. Tap other cards to change it, then attack.', until: { when: 'attackDone', by: 'you' }, point: 'card:gale-strike', only: true },
          { say: 'The pitched cards are in your Memory now, face up where everyone can see. Memory pays for your strongest tricks later.', point: 'yourMemory' },
        ],
        solve: [{ play: 'gale-strike' }],
      },
      {
        you: { hand: ['plunge', 'whetstone', 'dead-weight', 'anvil-guard'], deck: ['swoop'] },
        them: { deck: ['swoop'] },
        steps: [
          { say: 'Plunge has a square R pip as well: Recovery. After you pitch, {plunge.recovery} card goes from Memory back under your deck.', point: 'card:plunge' },
          { ask: 'Play it. The card marked with an R is the one that goes back.', until: { when: 'attackDone', by: 'you' }, point: 'card:plunge', only: true },
        ],
        solve: [{ play: 'plunge' }],
      },
    ],
  },
  {
    id: 'your-turn', section: 'basics', title: 'Your turn', why: 'One attack a turn, unless you find a way to stand up again.',
    recap: 'A stood fighter can play one attack or Action. That rests them until your next turn, or until something stands them up.',
    needs: { 'hilt-bash.startup': 1 },
    scenes: [{
      you: { hand: ['iron-strike', 'whetstone', 'dead-weight', 'twin-edge', 'anvil-guard'], deck: ['gale-strike', 'swoop', 'flyby', 'plunge', 'tailspin', 'slip-wind'] },
      them: { deck: ['swoop', 'flyby'] },
      steps: [
        { say: 'A green light means your fighter is standing and ready.', point: 'stand' },
        { ask: 'Attack with anything, and watch the light.', until: { when: 'attackDone', by: 'you' }, point: 'hand' },
        { say: 'Rested. Try another attack now and the table will tell you why not. It always will.', point: 'stand' },
        { ask: 'End your turn. You stand again when it comes back round.', until: { when: 'yourTurn' }, point: 'bar', only: false },
      ],
      solve: [{ play: 'iron-strike' }, { end: true }],
    }],
  },
  {
    id: 'on-hit', section: 'basics', title: 'Half a block', why: 'Some attacks only need to touch you.',
    recap: 'Blocking part of an attack only saves damage. To stop an “on hit” effect, block every last point.',
    needs: { 'swoop.atk': 5, 'gale-strike.def': 3, 'hilt-bash.def': 3, 'swoop.def': 2 },
    scenes: [{
      turn: 'them',
      you: { hand: ['hilt-bash', 'gale-strike', 'swoop'], deck: ['flyby'] },
      them: { hand: ['swoop', 'tailspin'], deck: ['flyby'] },
      script: { main: [{ play: 'swoop' }] },
      steps: [
        { say: 'Swoop is only {swoop.atk} ATK, but look at its text: on hit, their next attack hits harder.', point: 'theirSide' },
        { say: '“On hit” means any damage at all. One point through is enough.' },
        {
          ask: 'Shut it down completely.', until: { when: 'attackDone', by: 'them', full: true }, point: 'hand',
          fail: [{ on: { when: 'attackDone', by: 'them', full: false }, text: 'A little damage got in, so the effect went off too. Block the whole {swoop.atk}.' }],
        },
      ],
      solve: [{ block: ['hilt-bash', 'gale-strike'] }],
    }],
  },
  {
    id: 'the-wall', section: 'basics', title: 'Set a card in your wall', why: 'A free extra card, every single turn.',
    recap: 'Your wall holds up to {wall} cards, face down. They play like hand cards, but they can’t block or be pitched. Set one every turn you can.',
    needs: { wall: 4, 'iron-strike.startup': 2 }, teachesSet: true,
    scenes: [{
      you: { hand: ['iron-strike', 'whetstone', 'dead-weight'], deck: ['twin-edge', 'anvil-guard', 'hilt-bash', 'scabbard-draw', 'gale-strike', 'swoop', 'flyby'] },
      them: { deck: ['swoop', 'flyby'] },
      steps: [
        { say: 'You draw back up at the end of your turn anyway. So a card you tuck away first is a card you gain.', point: 'yourWall' },
        { ask: 'End your turn.', until: { when: 'endTurn' }, point: 'bar', only: true },
        { ask: 'Before you draw, you may set one card face down. Set Iron Strike.', until: { when: 'set' }, point: 'card:iron-strike', only: true },
        { ask: 'They have no idea what it is. When your turn comes back, attack with it straight from your wall.', until: { when: 'play', card: 'iron-strike', from: 'wall' }, point: 'yourWall', only: true },
      ],
      solve: [{ end: true }, { set: 'iron-strike' }, { play: 'iron-strike', from: 'wall' }],
    }],
  },
  {
    id: 'draw-up', section: 'basics', title: 'Spend your hand', why: 'Holding back on your own turn is usually a mistake.',
    recap: 'On your turn, spend freely: you draw back up to {grasp}. On theirs, every card you block with is one you won’t have next turn.',
    needs: { grasp: 6 },
    scenes: [{
      you: { hand: ['gale-strike', 'iron-strike', 'slip-wind', 'tailspin', 'whetstone', 'dead-weight'], deck: ['swoop', 'flyby', 'plunge', 'twin-edge', 'hilt-bash', 'anvil-guard'] },
      them: { deck: ['swoop', 'flyby'] },
      steps: [
        { ask: 'You have a full hand of {grasp}. Attack, and spend cards to do it.', until: { when: 'attackDone', by: 'you' }, point: 'hand' },
        { ask: 'Half your hand is gone. Now end your turn.', until: { when: 'yourTurn' }, point: 'bar' },
        { say: 'Back to {grasp}. Those cards cost you nothing, so a turn without an attack is a turn wasted.', point: 'hand' },
      ],
      solve: [{ play: 'gale-strike', pitch: ['slip-wind', 'tailspin'] }, { end: true }],
    }],
  },
  {
    id: 'graduation-1', section: 'basics', title: 'Graduation: the dummy', why: 'Your first whole duel. The dummy never swings and never blocks.',
    recap: 'You can play a full duel. Next: strings, traps and Arielle’s real toys.',
    needs: { mettle: 18, wall: 4 }, teachesSet: true,
    duel: { hero: 'arielle-salt', foe: 'passive', gear: false, undo: true, coach: true },
  },

  /* --------------------------------------------------------------- advanced */
  {
    id: 'chain-link', section: 'advanced', title: 'Chain Links', why: 'One attack is a poke. Two is a combo.',
    recap: 'After an attack connects, pay {chainLink} Memory to stand and go again. It is dear, so make the next hit count.',
    needs: { chainLink: 3, 'swoop.atk': 5, 'gale-strike.atk': 7 }, windows: 'never',
    scenes: [{
      you: { hand: ['swoop', 'gale-strike', 'slip-wind', 'tailspin', 'lift-off'], memory: ['flyby', 'whirl-cut', 'freefall'], deck: ['plunge', 'hilt-bash'] },
      them: { mettle: 17, deck: ['swoop'] },
      steps: [
        { ask: 'Open with Swoop. It is small, but it makes your next attack stronger.', until: { when: 'attackDone', by: 'you' }, point: 'card:swoop', only: true },
        { say: 'You are rested, but Swoop connected. That opens a Chain Link: {chainLink} Memory to stand up again.', point: 'yourMemory' },
        { ask: 'Press Chain Link.', until: { when: 'chainLink' }, point: 'bar', only: true },
        { ask: 'Now Gale Strike. Swoop powered it up, and landing a hit this turn powers it up again.', until: { when: 'win' }, point: 'card:gale-strike', only: true },
      ],
      solve: [{ play: 'swoop', pitch: ['lift-off'] }, { chain: true }, { play: 'gale-strike' }],
    }],
  },
  {
    id: 'the-stack', section: 'advanced', title: 'Instants and Reactions', why: 'The fight goes on after the attack is declared.',
    recap: 'Instants work any time and can’t be answered. Reactions answer something, and the last one played resolves first. Slip Wind and Dead Weight only stop Actions, so for now they are blockers.',
    needs: { 'whetstone.startup': 0, 'swoop.atk': 5, 'plunge.atk': 6, 'ground-brace.def': 4, 'hilt-bash.def': 3, 'swoop.def': 2 }, windows: 'smart',
    scenes: [
      {
        you: { hand: ['whetstone', 'swoop', 'slip-wind'], deck: ['flyby'] },
        them: { mettle: 7, deck: ['swoop'] },
        steps: [
          { ask: 'Swoop alone won’t finish this. Whetstone is an Instant: play it first and it takes effect at once.', until: { when: 'play', card: 'whetstone' }, point: 'card:whetstone', only: true },
          { ask: 'Now swing.', until: { when: 'win' }, point: 'card:swoop', fail: [{ on: { when: 'endTurn' }, text: 'You had them. Play Whetstone, then attack.' }] },
        ],
        solve: [{ play: 'whetstone' }, { play: 'swoop' }],
      },
      {
        you: { hand: ['slip-wind', 'swoop', 'thermal', 'tailspin'], deck: ['flyby'] },
        them: { hand: ['hilt-bash', 'swoop'], deck: ['flyby'] },
        script: { block: [{ block: ['hilt-bash', 'swoop'] }] },
        steps: [
          { ask: 'Attack with Swoop. They are going to block all of it.', until: { when: 'play', card: 'swoop' }, point: 'card:swoop', only: true },
          { ask: 'Blocked, but not over. Thermal is an Attack Reaction: only the attacker can play it. Answer their block.', until: { when: 'answer', card: 'thermal' }, point: 'card:thermal', only: true },
          { ask: 'It is on the stack. Pass, and everything resolves from the top down.', until: { when: 'attackDone', by: 'you', full: false }, point: 'exchange' },
        ],
        solve: [{ play: 'swoop', pitch: ['slip-wind'] }, { play: 'thermal', pitch: ['tailspin'] }],
      },
      {
        turn: 'them',
        you: { hand: ['ground-brace', 'hilt-bash', 'whetstone'], deck: ['flyby'] },
        them: { hand: ['plunge', 'anvil-guard', 'dead-weight'], deck: ['flyby'] },
        script: { main: [{ play: 'plunge' }] },
        steps: [
          { say: 'Your turn to defend. Plunge has Guard Crush: only one card can block it.', point: 'theirSide' },
          { say: 'But a Defence Reaction isn’t a blocker. You play it after blocks, for its Startup, and its DEF is added on.', point: 'card:ground-brace' },
          {
            ask: 'Block with one card, then answer with Ground Brace, and stop all {plunge.atk}.', until: { when: 'attackDone', by: 'them', full: true }, point: 'hand',
            fail: [{ on: { when: 'attackDone', by: 'them', full: false }, text: 'Close. Keep Ground Brace and an Earth card to pitch for it, and block with Hilt Bash.' }],
          },
        ],
        solve: [{ block: ['hilt-bash'] }, { play: 'ground-brace', pitch: ['whetstone'] }],
      },
    ],
  },
  {
    id: 'memory-abilities', section: 'advanced', title: 'Cards that wait in Memory', why: 'Some cards are worth pitching on purpose.',
    recap: 'A ◆ ability works from Memory. Pay the pips shown, use it, and the card is gone. Everyone can see it coming.',
    needs: { 'swoop.atk': 5, 'hilt-bash.def': 3, 'swoop.def': 2 }, windows: 'smart',
    scenes: [{
      you: { hand: ['slip-wind', 'swoop', 'tailspin'], memory: ['spiral-rend'], deck: ['flyby'] },
      them: { hand: ['hilt-bash', 'swoop'], deck: ['flyby'] },
      script: { block: [{ block: ['hilt-bash', 'swoop'] }] },
      steps: [
        { say: 'Spiral Rend is in your Memory, marked ◆. While you are attacking, it can add to your attack from there.', point: 'card:spiral-rend' },
        { ask: 'Attack with Swoop and let them block it.', until: { when: 'play', card: 'swoop' }, point: 'card:swoop', only: true },
        { ask: 'Now use Spiral Rend from your Memory.', until: { when: 'answer', card: 'spiral-rend' }, point: 'card:spiral-rend', only: true },
        { ask: 'Pass to let it resolve.', until: { when: 'attackDone', by: 'you', full: false }, point: 'exchange' },
      ],
      solve: [{ play: 'swoop', pitch: ['slip-wind'] }, { memory: 'spiral-rend', pitch: ['tailspin'] }],
    }],
  },
  {
    id: 'read-the-table', section: 'advanced', title: 'Read their side', why: 'They can’t hide how many cards they have left.',
    recap: 'Their hand count is how much they can block. Their Memory is what they can pay for. Their wall is what they might be hiding.',
    needs: { 'full-weight.atk': 8, 'hilt-bash.atk': 5, 'anvil-guard.def': 6 }, windows: 'never',
    scenes: [{
      you: { hand: ['hilt-bash', 'full-weight', 'whetstone', 'dead-weight', 'anvil-guard'], deck: ['flyby'] },
      them: { hand: ['anvil-guard'], mettle: 2, deck: ['flyby'] },
      script: { block: [{ block: ['anvil-guard'] }] },
      steps: [
        { say: 'One card in hand and nothing in the wall. So one blocker, at most.', point: 'theirSide' },
        { say: 'The best blocker in this deck is Anvil Guard, with {anvil-guard.def} DEF. Plan for that.', point: 'theirSide' },
        {
          ask: 'They are nearly out. You get one attack: pick the one that wins whatever they are holding.', until: { when: 'win' }, point: 'hand',
          fail: [
            { on: { when: 'attackDone', by: 'you', full: true }, text: 'They had the big block. Which attack beats {anvil-guard.def}?' },
            { on: { when: 'endTurn' }, text: 'They were one hit away. Look at how little they can block with.' },
          ],
        },
      ],
      solve: [{ play: 'full-weight', pitch: ['whetstone', 'dead-weight', 'anvil-guard'] }],
    }],
  },
  {
    id: 'arielle', section: 'advanced', title: 'Arielle’s gear', why: 'Time to take the training weights off.',
    recap: 'Attack, Anchor, attack again. Refuel when the tank is empty, keep your blades, and save {super} Memory for a super.',
    needs: { super: 3, 'gale-strike.atk': 7 }, windows: 'never',
    scenes: [
      {
        gear: true,
        you: { hand: ['gale-strike', 'iron-strike', 'slip-wind', 'tailspin', 'whetstone', 'dead-weight'], wall: ['flyby', 'swoop'], blade: true, deck: ['plunge', 'hilt-bash'] },
        them: { deck: ['swoop'] },
        steps: [
          { say: 'Arielle’s wall is her gas tank. Anchor vents one card from it, under your deck, and stands her up. No Memory needed.', point: 'abilities' },
          { ask: 'Her simple line is Strike, Anchor, Strike. Start with Gale Strike.', until: { when: 'attackDone', by: 'you' }, point: 'card:gale-strike', only: true },
          { ask: 'Anchor!', until: { when: 'ability', id: 'anchor' }, point: 'abilities', only: true },
          { ask: 'And Iron Strike.', until: { when: 'attackDone', by: 'you' }, point: 'card:iron-strike', only: true },
        ],
        solve: [{ play: 'gale-strike', pitch: ['slip-wind', 'tailspin'] }, { ability: 'anchor', wall: ['flyby'] }, { play: 'iron-strike' }],
      },
      {
        gear: true,
        you: { hand: ['gale-strike', 'slip-wind', 'tailspin'], wall: ['flyby', 'swoop'], blade: true, deck: ['plunge', 'hilt-bash'] },
        them: { hand: ['iron-strike', 'twin-edge', 'hilt-bash'], deck: ['swoop'] },
        script: { block: [{ block: ['iron-strike', 'twin-edge', 'hilt-bash'] }] },
        steps: [
          { say: 'Her blades add one to every attack. A full block knocks them away.', point: 'blade' },
          { ask: 'Attack, and see it happen.', until: { when: 'attackDone', by: 'you' }, point: 'card:gale-strike', only: true },
          { ask: 'Swap Blades vents one card to get them back.', until: { when: 'ability', id: 'swap-blades' }, point: 'abilities', only: true },
          { say: 'Refuel is her other button: an Action that sets up to two cards in your wall and fixes your blades. Use it when the tank runs dry.', point: 'abilities' },
        ],
        solve: [{ play: 'gale-strike' }, { ability: 'swap-blades', wall: ['flyby'] }],
      },
      {
        gear: true,
        you: { hand: ['tailspin'], memory: ['iron-strike', 'plunge', 'hilt-bash'], wall: ['flyby', 'swoop'], blade: true, deck: ['whetstone'] },
        them: { mettle: 11, deck: ['swoop'] },
        steps: [
          { say: 'Supers cost {super} Memory. Cyclone Cut hits harder for every wall card you vent into it.', point: 'abilities' },
          {
            ask: 'Finish it. Pick Cyclone Cut, tap both wall cards, and let go.', until: { when: 'win' }, point: 'abilities',
            fail: [{ on: { when: 'attackDone', by: 'you' }, text: 'Not quite enough. Vent both wall cards into it.' }, { on: { when: 'endTurn' }, text: 'Your super was ready. Try Cyclone Cut.' }],
          },
        ],
        solve: [{ super: 'cyclone-cut', wall: ['flyby', 'swoop'] }],
      },
    ],
  },
  {
    id: 'graduation-2', section: 'advanced', title: 'Graduation: Timmy', why: 'A real opponent. He plays Drew Blood, and he swings big.',
    recap: 'You beat a real opponent. Timmy wants a rematch, and he always will.',
    needs: {}, windows: 'smart', teachesSet: true,
    duel: { hero: 'drew-blood', foe: 'timmy', gear: true, undo: true, coach: true },
  },
  {
    id: 'graduation-3', section: 'advanced', title: 'Graduation: Johnny', why: 'No undo this time. Johnny has a plan, so have a better one.',
    recap: 'That is everything we can teach you here. Go and find your own strings.',
    needs: {}, windows: 'smart', teachesSet: true,
    duel: { hero: 'drew-blood', foe: 'johnny', gear: true, undo: false, coach: false },
  },

  /* ----------------------------------------------------------------- heroes */
  {
    id: 'drew', section: 'heroes', hero: 'drew-blood', title: 'Drew Blood', why: 'Fill your Memory, then cash it in with a very large sword.',
    recap: 'Attack with a card that has no Recovery, Shadowstep, then swing a sword. The more Memory he holds, the harder it lands.',
    needs: { 'fade-strike.atk': 7, 'heavy-slash.atk': 8, 'heavy-slash.recovery': 2, 'swoop.atk': 5, super: 3, 'fade-strike.recovery': 0, 'hunger.recovery': 0 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['drew-blood', 'arielle-salt'],
        you: { hand: ['fade-strike', 'fade-out', 'hollow-guard', 'heavy-slash', 'scorch-cut', 'clotting-guard'], deck: ['low-slash', 'spark-strike'] },
        them: { mettle: 17, hand: ['swoop'], deck: ['flyby'] },
        steps: [
          { say: 'You are Drew. Every card in your Memory is Blood, and Blood makes attacks with Recovery hit harder. Those are your swords.', point: 'yourMemory' },
          { ask: 'Start small. Attack with Fade Strike, and pitch Fade Out and Hollow Guard.', until: { when: 'attackDone', by: 'you' }, point: 'card:fade-strike', only: true },
          { say: 'On hit, it Rattles: a random card is knocked from their hand into their wall. That’s one less to block with.', point: 'theirSide' },
          { ask: 'Fade Strike has no Recovery, so you can Shadowstep. Your top card goes into your Memory, and you stand.', until: { when: 'ability', id: 'shadowstep' }, point: 'abilities', only: true },
          {
            ask: 'Now swing a sword. Heavy Slash spends some Memory on its Recovery, and what’s left is your Blood.', until: { when: 'win' }, point: 'card:heavy-slash',
            fail: [{ on: { when: 'endTurn' }, text: 'You were standing with a sword in hand. Try Heavy Slash.' }],
          },
        ],
        solve: [{ play: 'fade-strike', pitch: ['fade-out', 'hollow-guard'] }, { ability: 'shadowstep' }, { play: 'heavy-slash', pitch: ['scorch-cut', 'clotting-guard'] }],
      },
      {
        gear: true, heroes: ['drew-blood', 'arielle-salt'],
        you: { hand: ['hunger', 'fade-out', 'hollow-guard', 'nightfall-guard'], memory: ['spark-strike', 'scorch-cut', 'low-slash'], deck: ['rushing-fang', 'phantom-clone'] },
        them: { mettle: 12, deck: ['flyby'] },
        steps: [
          { ask: 'His big turn starts with a full Memory. Play Hunger, and pitch Fade Out for it.', until: { when: 'play', card: 'hunger' }, point: 'card:hunger', only: true },
          { ask: 'Feed it. Put two more cards from your hand into your Memory.', until: { when: 'choose' }, only: true },
          { say: 'You’re in Blood Rage. Your swords are at their strongest, but you can’t Shadowstep or play cards without Recovery, and it costs you Mettle at the start of each turn.', point: 'yourMemory' },
          { say: 'At the end of your turn you may put up to two Memory cards under your deck to calm down. Or you can spend them all at once.', point: 'yourMemory' },
          {
            ask: 'Only Blood Rage unlocks Remnant Edge. Swing it.', until: { when: 'win' }, point: 'abilities',
            fail: [{ on: { when: 'attackDone', by: 'you' }, text: 'So close. Put two cards into your Memory with Hunger, so there’s more Blood behind it.' }, { on: { when: 'endTurn' }, text: 'You had the Memory for it. Try Remnant Edge.' }],
          },
        ],
        solve: [{ play: 'hunger', pitch: ['fade-out'] }, { choose: ['hollow-guard', 'nightfall-guard'] }, { super: 'remnant-edge' }],
      },
      {
        gear: true, heroes: ['drew-blood', 'arielle-salt'],
        you: { hand: ['phantom-clone', 'fade-out', 'long-slash'], deck: ['low-slash', 'rushing-fang'] },
        them: { memory: ['whetstone', 'spiral-rend'], deck: ['flyby'] },
        steps: [
          { ask: 'He picks at their Memory too. Attack with Phantom Clone, and pitch Fade Out.', until: { when: 'attackDone', by: 'you' }, point: 'card:phantom-clone', only: true },
          { ask: 'It hit, so it Nulls: destroy a card in their Memory. Spiral Rend has a ◆ ability waiting there, so pick that one.', until: { when: 'choose' }, only: true },
          { say: 'Two more words on his cards. Follow-up is a bonus if you already attacked this turn. Adapt lets you pick one of two effects as you play it.', point: 'hand' },
        ],
        solve: [{ play: 'phantom-clone', pitch: ['fade-out'] }, { choose: ['spiral-rend'] }],
      },
      {
        gear: true, heroes: ['arielle-salt', 'drew-blood'],
        you: { hand: ['swoop', 'slip-wind', 'tailspin'], deck: ['plunge', 'hilt-bash', 'flyby', 'gale-strike', 'whetstone', 'dead-weight'] },
        them: { mettle: 7, hand: ['clotting-guard', 'fade-out'], memory: ['spark-strike', 'scorch-cut', 'low-slash', 'heavy-slash'], deck: ['hunger', 'umbral-rend'] },
        steps: [
          { say: 'Now you’re facing him, and he’s in Blood Rage. His swords are frightening, but his Reactions have no Recovery, so he can’t play them. This is when to hit him.', point: 'theirMemory' },
          { ask: 'Attack with Swoop. Pitch Slip Wind.', until: { when: 'attackDone', by: 'you' }, point: 'card:swoop', only: true },
          { ask: 'He’s barely standing, and Blood Rage takes Mettle at the start of his turn. End yours.', until: { when: 'win' }, point: 'bar' },
          { say: 'One more. Blocking his first attack won’t stop a Shadowstep, only a counter does. So keep blockers back for the sword behind it.' },
        ],
        solve: [{ play: 'swoop', pitch: ['slip-wind'] }, { end: true }],
      },
    ],
  },
  {
    id: 'anne', section: 'heroes', hero: 'anne-kerr', title: 'Anne Kerr', why: 'Hook them, reel them in, and let go of a very big arrow.',
    recap: 'Hook first, attack, then Chain Link for less. Save Full Draw for a tethered fighter, and keep a Tatami card standing in your wall.',
    needs: { chainLink: 3, 'full-draw.atk': 8, 'sleeve-blade.atk': 6, 'gale-strike.atk': 7, 'swoop.atk': 5 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['anne-kerr', 'arielle-salt'],
        you: { hand: ['sidestep', 'sleeve-blade', 'tatami-screen', 'hidden-blade', 'gust-strike', 'door-kick'], wall: ['full-draw'], deck: ['current-palm', 'long-sweep'] },
        them: { deck: ['swoop'] },
        steps: [
          { say: 'You are Anne. Hook Throw pitches one Air or Water card and puts your tether on them. It costs no turn, so throw it first.', point: 'abilities' },
          { ask: 'Tap Hook Throw. Pitch Sidestep for it.', until: { when: 'ability', id: 'hook-throw' }, point: 'abilities', only: true },
          { say: 'Hooked. Until your next turn, Chain Links cost one Memory less. That goes for both of you.', point: 'theirSide' },
          { ask: 'Attack with Sleeve Blade. Pitch Tatami Screen.', until: { when: 'attackDone', by: 'you' }, point: 'card:sleeve-blade', only: true },
          { ask: 'Now Chain Link. It would usually cost {chainLink} Memory.', until: { when: 'chainLink' }, point: 'bar', only: true },
          {
            ask: 'Full Draw is waiting in your wall, and it hits far harder on a tethered fighter. Let go.', until: { when: 'win' }, point: 'card:full-draw',
            fail: [{ on: { when: 'endTurn' }, text: 'Your arrow was drawn. Try Full Draw from your wall.' }, { on: { when: 'attackDone', by: 'you' }, text: 'Good hit, but Full Draw would have finished it.' }],
          },
        ],
        solve: [
          { ability: 'hook-throw', pitch: ['sidestep'] }, { play: 'sleeve-blade', pitch: ['tatami-screen'] }, { chain: true }, { play: 'full-draw', from: 'wall' },
        ],
      },
      {
        gear: true, heroes: ['anne-kerr', 'arielle-salt'],
        you: { hand: ['sleeve-blade', 'sidestep', 'iron-fan', 'hidden-blade', 'tether-hook'], memory: ['gust-strike'], deck: ['current-palm', 'long-sweep'] },
        them: { deck: ['swoop'] },
        steps: [
          { say: 'Two of her words shape a string. After a Poke, you can only Chain Link if it hit. A Chain Link into a Skim card costs one less.', point: 'hand' },
          { ask: 'Poke with Sleeve Blade. Pitch Sidestep.', until: { when: 'attackDone', by: 'you' }, point: 'card:sleeve-blade', only: true },
          { ask: 'You can’t afford a plain Chain Link, but Iron Fan has Skim. Chain Link into it.', until: { when: 'chainLink' }, point: 'bar', only: true },
          { ask: 'Now play Iron Fan.', until: { when: 'attackDone', by: 'you' }, point: 'card:iron-fan', only: true },
          { say: 'Iron Fan has Undertow: on hit, your top card goes into your Memory. If they block all of it, they get one instead.', point: 'yourMemory' },
          { say: 'Two more to know. Claw lets you pick on hit: tether them, or give your next attack Undertow. Swap trades cards between your hand and your Memory.' },
        ],
        solve: [{ play: 'sleeve-blade', pitch: ['sidestep'] }, { chain: true, into: 'iron-fan' }, { play: 'iron-fan' }],
      },
      {
        gear: true, heroes: ['anne-kerr', 'arielle-salt'], turn: 'them',
        you: { hand: ['thorn-catch', 'pull-taut'], wall: [{ id: 'tatami-flip', faceUp: true, guard: true }], memory: ['gust-strike'], tether: true, deck: ['current-palm', 'long-sweep'] },
        them: { mettle: 3, hand: ['gale-strike', 'slip-wind', 'tailspin'], deck: ['swoop'] },
        script: { main: [{ play: 'gale-strike' }] },
        steps: [
          { say: 'She fights on their turn too. After a Tatami card resolves, it stands face up in your wall, and it can block once from there.', point: 'yourWall' },
          { ask: 'Here comes an attack. Block with Tatami Flip from your wall.', until: { when: 'block' }, point: 'yourWall', only: true },
          {
            ask: 'Now answer with Thorn Catch. It counters attacks played from the hand, and it bites a tethered fighter.', until: { when: 'win' }, point: 'card:thorn-catch',
            fail: [{ on: { when: 'attackDone', by: 'them' }, text: 'It got through. Answer with Thorn Catch before it lands.' }],
          },
        ],
        solve: [{ block: ['tatami-flip'] }, { play: 'thorn-catch' }],
      },
      {
        gear: true, heroes: ['arielle-salt', 'anne-kerr'],
        you: { hand: ['swoop', 'slip-wind', 'gale-strike', 'tailspin', 'flyby'], memory: ['whetstone'], deck: ['plunge', 'hilt-bash'] },
        them: { mettle: 12, tether: true, deck: ['door-kick'] },
        steps: [
          { say: 'Now you’re facing her, and you’re the one on the hook. Her tether makes your Chain Links cheaper too, so use it.', point: 'yourMettle' },
          { ask: 'Attack with Swoop. Pitch Slip Wind.', until: { when: 'attackDone', by: 'you' }, point: 'card:swoop', only: true },
          { ask: 'Chain Link on her line.', until: { when: 'chainLink' }, point: 'bar', only: true },
          { ask: 'Finish it with Gale Strike.', until: { when: 'win' }, point: 'card:gale-strike', fail: [{ on: { when: 'endTurn' }, text: 'You had one more attack in you. Try Gale Strike.' }] },
          { say: 'Two more ways to beat her. Fully block a Poke and her string stops there. And Thorn Catch can’t counter an attack that comes from your wall.' },
        ],
        solve: [{ play: 'swoop', pitch: ['slip-wind'] }, { chain: true }, { play: 'gale-strike' }],
      },
    ],
  },
  {
    id: 'art', section: 'heroes', hero: 'art-tillery', title: 'Art Tillery', why: 'Bombs do the fighting. You just make sure they’re busy when one goes off.',
    recap: 'Set a bomb at the end of your turn, attack on the next one, and plant it when you connect. Save your Memory for a Firestorm.',
    needs: { 'squall-strike.atk': 7, 'firecracker.atk': 5, 'powder-keg.atk': 11, 'pinwheel.atk': 5, 'smoke-bomb.atk': 5, 'cinder-toss.atk': 5, 'swoop.atk': 5, super: 3 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['art-tillery', 'arielle-salt'],
        you: { hand: ['squall-strike', 'slip-wind', 'updraft'], wall: ['firecracker'], deck: ['flare-strike', 'downdraft', 'cinder-toss'] },
        them: { mettle: 12, wall: ['whetstone'], deck: ['swoop'] },
        steps: [
          { say: 'You are Art. A bomb in your own wall is armed and waiting, and its fuse isn’t burning yet. Set one there at the end of a turn whenever you can.', point: 'yourWall' },
          { ask: 'Attack with Squall Strike, and pitch the other two cards.', until: { when: 'attackDone', by: 'you' }, point: 'card:squall-strike', only: true },
          {
            ask: 'Your attack connected, so you may plant a bomb, even if they block it all. Pick Firecracker.', until: { when: 'bomb', how: 'plant' },
            fail: [{ on: { when: 'endTurn' }, text: 'Your bomb is still in your own wall. Attack again, and plant it when you’re asked.' }],
          },
          { say: 'Now it’s stuck to their wall and its fuse is lit. It loses one counter at the start of each of your turns, and at zero it attacks on its own.', point: 'theirWall' },
          { ask: 'Or don’t wait. Short Fuse burns off one counter, once a turn, for one Memory.', until: { when: 'win' }, point: 'abilities', fail: [{ on: { when: 'endTurn' }, text: 'That works too, but they’d get a turn to send it back. Try Short Fuse.' }] },
        ],
        solve: [{ play: 'squall-strike', pitch: ['slip-wind', 'updraft'] }, { choose: ['firecracker'] }, { ability: 'short-fuse' }],
      },
      {
        gear: true, heroes: ['art-tillery', 'arielle-salt'],
        you: { hand: ['pinwheel', 'smoke-bomb', 'updraft'], memory: ['flash-step', 'slip-wind', 'flare-strike'], bombs: [{ id: 'powder-keg', fuse: 2 }], deck: ['downdraft', 'cinder-toss', 'squall-strike'] },
        them: { wall: ['whetstone'], deck: ['swoop'] },
        steps: [
          { say: 'His big turn. Firestorm costs {super} Memory. Throw up to two bombs from your hand for nothing, then every bomb of yours in their wall goes off.', point: 'theirWall' },
          {
            ask: 'You have a Powder Keg in place and two more in hand. Light them all.', until: { when: 'win' }, point: 'abilities',
            fail: [{ on: { when: 'endTurn' }, text: 'They’re still standing. Throw both bombs from your hand with Firestorm.' }],
          },
        ],
        solve: [{ super: 'firestorm' }, { choose: ['pinwheel', 'smoke-bomb'] }, { choose: ['pinwheel'] }, { choose: ['smoke-bomb'] }],
      },
      {
        gear: true, heroes: ['art-tillery', 'arielle-salt'],
        you: { hand: ['cinder-toss', 'flash-step', 'pinwheel'], memory: ['updraft'], deck: ['downdraft', 'flare-strike'] },
        them: { mettle: 7, wall: ['whetstone'], deck: ['swoop'] },
        steps: [
          { say: 'Two words on his attacks. Burn: you may destroy a card in your Memory for a bonus. Teleport: you stand up again for free.', point: 'hand' },
          { ask: 'Attack with Cinder Toss, and pitch Flash Step.', until: { when: 'play', card: 'cinder-toss' }, point: 'card:cinder-toss', only: true },
          { ask: 'They have a little too much Mettle for that. Burn a Memory card to finish it.', until: { when: 'win' }, fail: [{ on: { when: 'attackDone', by: 'you' }, text: 'Just short. Pick a card to Burn when you’re asked.' }] },
          { say: 'You can also throw a bomb straight from your hand. But that’s an Action: it’s your move for the turn, and it never opens a Chain Link.' },
        ],
        solve: [{ play: 'cinder-toss', pitch: ['flash-step'] }, { choose: ['updraft'] }],
      },
      {
        gear: true, heroes: ['arielle-salt', 'art-tillery'],
        you: { hand: ['swoop', 'slip-wind', 'tailspin'], wall: ['whetstone'], deck: ['plunge', 'hilt-bash', 'flyby', 'gale-strike', 'iron-strike', 'dead-weight'] },
        them: { mettle: 16, wall: ['updraft'], bombs: [{ id: 'powder-keg', fuse: 1 }], deck: ['flare-strike', 'downdraft'] },
        steps: [
          { say: 'Now you’re facing him, and that Powder Keg in your wall goes off at the start of his next turn. You can send it home.', point: 'yourWall' },
          { ask: 'Attack with Swoop. If any of it gets through, you may pass a bomb back.', until: { when: 'attackDone', by: 'you' }, point: 'card:swoop', only: true },
          { ask: 'It hit. Pick Powder Keg.', until: { when: 'bomb', how: 'pass' }, fail: [{ on: { when: 'endTurn' }, text: 'That bomb is still in your wall. When your attack hits, pick it to send it back.' }] },
          { ask: 'Now it’s in his wall, and his own turn will set it off. End yours.', until: { when: 'win' }, point: 'bar' },
          { say: 'If he blocks all of it, the bomb stays put. So hit him while he’s short of cards, and keep a few back for the bombs you can’t return.' },
        ],
        solve: [{ play: 'swoop', pitch: ['slip-wind'] }, { choose: ['powder-keg'] }, { end: true }],
      },
    ],
  },
  {
    id: 'paul', section: 'heroes', hero: 'paul-ariety', title: 'Paul Ariety', why: 'They can block a punch. They can’t block being picked up.',
    recap: 'Attack to empty their hand, Magnetize in your End step, then Grab. A Reaction is the only thing that stops a Grab, so bring one of your own.',
    needs: { 'shock-strike.atk': 7, 'shock-strike.startup': 2, 'coil-slam.startup': 2, 'magnetar-drop.recovery': 2, super: 3 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['paul-ariety', 'arielle-salt'],
        you: { hand: ['shock-strike', 'faraday-guard', 'charge-cycle', 'coil-slam'], deck: ['polar-palm', 'breaker-lariat', 'static-cling', 'tidewall', 'low-tide', 'breakwater'] },
        them: { mettle: 17, deck: ['swoop', 'flyby', 'plunge', 'hilt-bash', 'gale-strike', 'iron-strike'] },
        steps: [
          { say: 'You are Paul. Coil Slam is a Grab: an Action that deals its damage straight to them. It can’t be blocked, and only a Reaction can stop it.', point: 'card:coil-slam' },
          { ask: 'Set it up first. Attack with Shock Strike, and pitch Faraday Guard and Charge Cycle.', until: { when: 'attackDone', by: 'you' }, point: 'card:shock-strike', only: true },
          { ask: 'Now end your turn.', until: { when: 'endTurn' }, point: 'bar', only: true },
          {
            ask: 'This is Magnetize. Put a Memory card under your deck to hurt them a little and stick a magnet on them.', until: { when: 'ability', id: 'magnetize' },
            fail: [{ on: { when: 'choose' }, text: 'You kept your Memory, so they aren’t magnetized. Pick a card when you’re asked.' }],
          },
          { ask: 'Your next Grab will hit far harder. They end their turn without hitting you, so the magnet stays. Finish it with Coil Slam.', until: { when: 'win' }, point: 'theirMettle', fail: [{ on: { when: 'endTurn' }, text: 'They were right there. Play Coil Slam while they’re magnetized.' }] },
        ],
        solve: [{ play: 'shock-strike', pitch: ['faraday-guard', 'charge-cycle'] }, { end: true }, { choose: ['faraday-guard'] }, { play: 'coil-slam' }],
      },
      {
        gear: true, heroes: ['paul-ariety', 'arielle-salt'],
        you: { hand: ['charge-field'], memory: ['tidewall', 'low-tide', 'breakwater'], magnet: true, deck: ['polar-palm', 'static-cling'] },
        them: { mettle: 14, deck: ['swoop'] },
        steps: [
          { say: 'His big turn. Tidal Breaker costs {super} Memory, and it’s a Grab too, so the magnet makes it bigger.', point: 'abilities' },
          {
            ask: 'It’s just short of enough. Charge Field is an Instant that adds to your next Grab, so play it first. Then use Tidal Breaker.', until: { when: 'win' }, point: 'card:charge-field',
            fail: [{ on: { when: 'endTurn' }, text: 'So close. Play Charge Field before Tidal Breaker, not after.' }],
          },
        ],
        solve: [{ play: 'charge-field' }, { super: 'tidal-breaker' }],
      },
      {
        gear: true, heroes: ['paul-ariety', 'arielle-salt'],
        you: { hand: ['coil-slam', 'surge-breaker', 'faraday-guard', 'charge-cycle', 'static-cling'], magnet: true, deck: ['tidewall', 'low-tide'] },
        them: { mettle: 9, hand: ['slip-wind', 'swoop'], deck: ['flyby'] },
        script: { respond: [{ play: 'slip-wind' }] },
        steps: [
          { say: 'They have cards in hand this time, and one of them could be a Reaction. You have Surge Breaker. It has Arc: it counters an Action or another Reaction.', point: 'card:surge-breaker' },
          { ask: 'Play Coil Slam, but don’t pitch Surge Breaker.', until: { when: 'play', card: 'coil-slam' }, point: 'card:coil-slam', only: true },
          {
            ask: 'If they try to counter your Grab, answer with Surge Breaker.', until: { when: 'win' }, point: 'exchange',
            fail: [{ on: { when: 'endTurn' }, text: 'They stopped it, and the magnet came off with it. Answer their Reaction with Surge Breaker.' }],
          },
        ],
        solve: [{ play: 'coil-slam', pitch: ['faraday-guard', 'charge-cycle'] }, { play: 'surge-breaker', pitch: ['static-cling'] }],
      },
      {
        gear: true, turn: 'them', heroes: ['arielle-salt', 'paul-ariety'],
        you: { mettle: 10, hand: ['slip-wind', 'swoop', 'tailspin'], wall: ['whetstone'], deck: ['plunge', 'hilt-bash', 'flyby'] },
        them: { hand: ['magnetar-drop', 'faraday-guard', 'charge-cycle', 'coil-slam'], magnet: true, deck: ['tidewall', 'low-tide', 'breakwater', 'shock-strike', 'static-cling'] },
        script: { main: [{ play: 'magnetar-drop' }] },
        steps: [
          { say: 'Now you’re facing him, and you’re magnetized. A big Grab is coming, and no block will help.', point: 'yourMettle' },
          {
            ask: 'Slip Wind counters an Action, and a Grab is an Action. This is what it was waiting for. Pitch a card and answer.', until: { when: 'answer', card: 'slip-wind' }, point: 'card:slip-wind',
            fail: [{ on: { when: 'lose' }, text: 'That Grab was too big to take. Answer it with Slip Wind.' }],
          },
          { ask: 'The Grab is gone, and it took the magnet with it. It’s about to be your turn.', until: { when: 'yourTurn' }, point: 'yourMettle' },
          { say: 'Hitting Paul with an attack shakes the magnet off too. Until then, keep a Reaction back, and don’t block with your last one.' },
        ],
        solve: [{ play: 'slip-wind' }],
      },
    ],
  },
  {
    id: 'brie', section: 'heroes', hero: 'brie-auche', title: 'Brie Auche', why: 'Why throw every punch yourself when you can bake some help?',
    recap: 'Get minions into your graveyard, then Rise one every turn. Every minion attack adds to your Memory, and that pays for the big turn.',
    needs: { 'mother-dough.atk': 3, 'mother-dough.recovery': 0, 'hearth-strike.atk': 6, 'hearth-strike.startup': 2, 'crown-loaf.def': 3, 'crown-loaf.atk': 3, 'swoop.atk': 5, super: 3 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['brie-auche', 'arielle-salt'],
        you: { hand: ['hearth-strike', 'preheat', 'oven-mitt'], memory: ['yeast'], grave: ['mother-dough'], deck: ['sift', 'knead', 'rolling-pin', 'batch-prep', 'hard-crust'] },
        them: { mettle: 11, deck: ['swoop', 'flyby', 'plunge'] },
        steps: [
          { say: 'You are Brie. Minions live in your wall and attack for you. There’s one in your graveyard, and that’s right where you want it.', point: 'abilities' },
          { ask: 'This is Rise. Put a Memory card under your deck to bring Mother Dough back. It attacks at once.', until: { when: 'ability', id: 'rise' }, point: 'abilities', only: true },
          { say: 'It’s attacking, and that put a card into your Memory. That’s Leaven, and it just paid for the Rise. You’re still standing too, because the minion did the work.', point: 'yourMemory' },
          { ask: 'So attack as well. Finish it with Hearth Strike.', until: { when: 'win' }, point: 'card:hearth-strike', fail: [{ on: { when: 'endTurn' }, text: 'You still had an attack of your own. After Rise, play Hearth Strike.' }] },
        ],
        solve: [{ ability: 'rise' }, { play: 'hearth-strike' }],
      },
      {
        gear: true, turn: 'them', heroes: ['brie-auche', 'arielle-salt'],
        you: { mettle: 12, hand: ['crown-loaf', 'dead-weight'], memory: ['yeast'], deck: ['sift', 'knead', 'rolling-pin', 'batch-prep', 'hard-crust', 'preheat'] },
        them: { hand: ['swoop', 'slip-wind'], deck: ['flyby', 'plunge', 'hilt-bash', 'gale-strike', 'iron-strike', 'tailspin'] },
        script: { main: [{ play: 'swoop' }] },
        steps: [
          { ask: 'How do minions get into your graveyard? Block with one. Pick Crown Loaf.', until: { when: 'block' }, point: 'card:crown-loaf' },
          { ask: 'A minion in your hand blocks like any other card. It’s about to be your turn.', until: { when: 'yourTurn' } },
          {
            ask: 'Now Rise it.', until: { when: 'ability', id: 'rise' }, point: 'abilities',
            fail: [{ on: { when: 'endTurn' }, text: 'Block with Crown Loaf so it goes to your graveyard. Then Rise it on your turn.' }],
          },
          { ask: 'Let it attack, then end your turn.', until: { when: 'stale' }, point: 'bar' },
          { say: 'It took a crumb, because your minions go a little stale every turn. Crumbs are damage. When they reach its DEF, it goes to the graveyard, and you can Rise it all over again.', point: 'yourWall' },
        ],
        solve: [{ block: ['crown-loaf'] }, { ability: 'rise' }, { end: true }],
      },
      {
        gear: true, heroes: ['brie-auche', 'arielle-salt'],
        you: { memory: ['yeast', 'sift', 'batch-prep'], grave: ['mother-dough', 'crown-loaf', 'hot-cross-bun'], deck: ['knead', 'rolling-pin', 'hard-crust', 'preheat'] },
        them: { mettle: 9, deck: ['swoop', 'flyby'] },
        steps: [
          { ask: 'Her big turn. Fresh Batch costs {super} Memory. Then you may Rise two more times, and it’s free. Use it now.', until: { when: 'super', id: 'fresh-batch' }, point: 'abilities', only: true },
          { ask: 'Rise all three, and let every one of them hit.', until: { when: 'win' }, point: 'abilities', fail: [{ on: { when: 'endTurn' }, text: 'There was still a minion to bring back. Keep using Rise until all three have attacked.' }] },
          { say: 'Her other super, Peace Offering, is for defending. Give up a minion, and the attack on you loses ATK equal to the DEF printed on it.' },
        ],
        solve: [{ super: 'fresh-batch' }, { ability: 'rise' }, { choose: ['crown-loaf'] }, { ability: 'rise' }, { choose: ['mother-dough'] }, { ability: 'rise' }],
      },
      {
        gear: true, heroes: ['arielle-salt', 'brie-auche'],
        you: { hand: ['swoop', 'slip-wind', 'tailspin'], deck: ['plunge', 'hilt-bash', 'flyby', 'gale-strike'] },
        them: { wall: [{ id: 'crown-loaf', minion: true }], deck: ['sift', 'knead', 'rolling-pin'] },
        steps: [
          { say: 'Now you’re facing her. Crown Loaf will attack you every turn, and it makes her other minions stronger. You can go for it instead of Brie.', point: 'theirWall' },
          {
            ask: 'Pick Swoop, then tap Crown Loaf in her wall and attack. You can also drag Swoop right onto it.', until: { when: 'minionDown' }, point: 'card:swoop',
            fail: [
              { on: { when: 'attackDone', by: 'you' }, text: 'That one went for Brie. Pick Swoop, then tap Crown Loaf before you attack.' },
              { on: { when: 'endTurn' }, text: 'Crown Loaf is still there. Pick Swoop, then tap it before you attack.' },
            ],
          },
          { say: 'Nobody can block an attack on a minion. But she can Rise it again, so only go for the ones that hurt, and keep hitting Brie too.' },
        ],
        solve: [{ play: 'swoop', at: 'crown-loaf' }],
      },
    ],
  },
  {
    id: 'cass', section: 'heroes', hero: 'cass-cade', title: 'Cass Cade', why: 'What if every attack brought the next one with it?',
    recap: 'Set an orb each End step and open with it next turn. Put ◆ Static cards into Memory, then spend the whole wall in one long string.',
    needs: { 'charged-orb.atk': 6, 'charged-orb.startup': 2, 'ion-probe.atk': 6, 'ion-probe.startup': 2, 'null-bolt.atk': 6, 'null-bolt.recovery': 1, 'gravity-well.atk': 6, 'cold-storage.startup': 0, 'plunge.def': 4, 'gale-strike.def': 3, super: 3 }, windows: 'smart',
    scenes: [
      {
        gear: true, heroes: ['cass-cade', 'arielle-salt'],
        you: { hand: ['ion-probe', 'feedback', 'capacitor'], wall: ['charged-orb'], deck: ['bookmark', 'autoload', 'heavy-payload', 'static-field'] },
        them: { mettle: 14, deck: ['swoop', 'flyby'] },
        steps: [
          { say: 'You are Cass. Your best attacks are orbs, and orbs want to be played from your wall. Charged Orb is waiting there now.', point: 'yourWall' },
          { say: 'Read its text. Sprung means “if you play this from your wall”. From there an orb costs less, and this one hits harder too.', point: 'card:charged-orb' },
          {
            ask: 'Play Charged Orb from your wall. Pitch Feedback, so you keep Ion Probe.', until: { when: 'play', card: 'charged-orb', from: 'wall' }, point: 'card:charged-orb', only: true,
          },
          {
            ask: 'It brings another orb with it, and it stands you again. Keep going, and finish this from your wall.', until: { when: 'win' }, point: 'bar',
            fail: [{ on: { when: 'endTurn' }, text: 'You had one more orb. Pitch Feedback for Charged Orb, so Ion Probe stays in your hand and gets Placed.' }],
          },
        ],
        solve: [{ play: 'charged-orb', from: 'wall', pitch: ['feedback'] }, { play: 'ion-probe', from: 'wall' }],
      },
      {
        gear: true, heroes: ['cass-cade', 'arielle-salt'],
        you: { hand: ['cold-storage', 'capacitor', 'feedback', 'hollow-guard', 'afterimage'], wall: ['ion-probe', 'null-bolt', 'gravity-well'], deck: ['bookmark', 'autoload', 'heavy-payload', 'static-field'] },
        them: { deck: ['swoop', 'flyby'] },
        steps: [
          { say: 'This is the turn Cass builds up to: a wall full of orbs. They’re on full Mettle, and that won’t save them.', point: 'yourWall' },
          { ask: 'First, a ◆ Static. Those work by themselves while they’re in your Memory. Play Cold Storage: it puts a hand card there for free.', until: { when: 'play', card: 'cold-storage' }, point: 'card:cold-storage', only: true },
          { ask: 'Pick Capacitor. While it’s in your Memory, every card you play from your wall deals damage right away.', until: { when: 'choose' }, point: 'exchange' },
          {
            ask: 'Now play all three orbs from your wall.', until: { when: 'win' }, point: 'bar',
            fail: [{ on: { when: 'endTurn' }, text: 'There was still an orb to play. Put Capacitor into Memory, then play all three from your wall.' }],
          },
          { say: 'That’s the whole plan: load the wall, turn on a Static or two, then let it all go in one turn.' },
        ],
        solve: [{ play: 'cold-storage' }, { choose: ['capacitor'] }, { play: 'ion-probe', from: 'wall' }, { play: 'null-bolt', from: 'wall' }, { play: 'gravity-well', from: 'wall' }],
      },
      {
        gear: true, heroes: ['cass-cade', 'arielle-salt'],
        you: { hand: ['feedback', 'hollow-guard'], wall: ['bookmark'], memory: ['short-circuit', 'queue-up', 'afterimage'], deck: ['gravity-well', 'charged-orb', 'null-bolt', 'ion-probe', 'static-field', 'autoload'] },
        them: { mettle: 14, deck: ['swoop', 'flyby'] },
        steps: [
          { say: 'No orbs in sight. That’s fine, because Cass can load a wall straight from the deck.', point: 'yourWall' },
          { ask: 'Once a turn, Case Swap trades a wall card for the top card of your deck. Trade Bookmark away.', until: { when: 'ability', id: 'case-swap' }, point: 'abilities', only: true },
          { ask: 'An orb! Now Test Case. It costs {super} Memory, and puts cards off the top of your deck into every empty slot you have. Take as many as you can.', until: { when: 'super', id: 'test-case' }, point: 'abilities', only: true },
          {
            ask: 'Your wall is loaded. Win this turn. Charged Orb hits the hardest.', until: { when: 'win' }, point: 'yourWall',
            fail: [{ on: { when: 'endTurn' }, text: 'It was enough to win. Take all the cards you can with Test Case, then play Charged Orb and another orb.' }],
          },
          { say: 'Rewrite, the other super, does the same with your hand, and you draw as many as you put down. You can even use it on their turn.' },
        ],
        solve: [{ ability: 'case-swap', wall: ['bookmark'] }, { super: 'test-case' }, { choose: ['3'] }, { play: 'charged-orb', from: 'wall' }, { play: 'null-bolt', from: 'wall' }],
      },
      {
        gear: true, turn: 'them', heroes: ['arielle-salt', 'cass-cade'],
        you: { mettle: 12, hand: ['plunge', 'gale-strike', 'swoop'], deck: ['flyby', 'hilt-bash', 'iron-strike'] },
        them: { hand: ['null-bolt', 'feedback', 'hollow-guard'], wall: [{ id: 'ion-probe', faceUp: true }], deck: ['bookmark', 'autoload', 'static-field', 'capacitor', 'queue-up'] },
        script: { main: [{ play: 'ion-probe', from: 'wall', pitch: ['feedback'] }, { play: 'null-bolt', from: 'wall' }] },
        steps: [
          { say: 'Now you’re facing Cass. An orb that was Placed is face up, so you can see what’s coming.', point: 'theirWall' },
          {
            ask: 'If an orb deals any damage, Cass stands and plays the next one. So block all of the first one.', until: { when: 'attackDone', by: 'them', full: true }, point: 'hand',
            fail: [{ on: { when: 'attackDone', by: 'them', full: false }, text: 'Some of it got through, so Cass stood again. Block with Plunge and Gale Strike together.' }],
          },
          { say: 'It still Placed the next orb, but Cass didn’t stand. The string is over.', point: 'theirWall' },
          { say: 'Two more things to know. Knock ◆ Static cards out of their Memory when you can. And a full block on the first orb is worth more than small blocks on three.' },
        ],
        solve: [{ block: ['plunge', 'gale-strike'] }],
      },
    ],
  },
];

export const lesson = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
export const nextLesson = (id: string): Lesson | undefined => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1];
