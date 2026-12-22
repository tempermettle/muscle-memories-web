# Open rulings

Questions the printed rules don't settle, and what the app does for now. Values that can be switched live in `src/engine/rulings.ts`.

## General

| Question | What the app does |
| --- | --- |
| How low can a Chain Link's price go? | 1 Memory, unless a card says it costs none. |
| When can a Memento or Instinct duel be called? | After 8 turns in a row with neither fighter losing Mettle, the active player may call it. Higher Mettle wins, and equal is a draw. |
| When exactly can you play an Instant on the other player's turn? | Whenever something is on the stack, and once at the start and once at the end of their turn. |
| What if an attack gains Guard Crush after blocks? | The defender keeps that many blockers, their choice. The rest go back to hand. |
| When is a Perfect Guard checked? | As the attack resolves, after all DEF is counted. |
| Who picks the card for Null? | The player using the effect. |
| Who acts first when an attack and a guard both have effects? | The attack's effects happen first, then the guard's. |
| What if there is no room in the wall? | Effects that put cards there do nothing. |
| What if the deck is empty in Nostalgia? | Only a draw ends the duel. Other effects that use the top card do nothing. |
| Can you stand while already standing? | No. Abilities that stand you need a rested fighter. |
| Does "can't stand this turn" stop Chain Links? | Yes, and every other way to stand. |
| Which elements does a two-element card pitch as? | Either one. |
| How often can a guard break happen? | Once a turn. |

## Drew Blood

| Question | What the app does |
| --- | --- |
| Can he play Defence Reactions in Blood Rage? | Not if they have no Recovery, which is all of them in his decks. His ◆ abilities still work. |
| Does Remnant Edge get the Blood bonus? | Yes. Its price counts as Recovery. |
| When is Blood counted for an attack? | Live, so paying costs can lower it. |
| What does Shadowstep follow? | The last card you played, if it had no Recovery and connected or resolved. An Instant counts. |

## Arielle Salt

| Question | What the app does |
| --- | --- |
| Which Vented cards go under the deck first? | In the order you pick them. |
| Does an attack still have its blades if it is fully blocked? | Yes. The counter comes off after that attack. |
| Can Refuel be used with a full wall? | Yes, if it would bring your blades back. |

## Anne Kerr

| Question | What the app does |
| --- | --- |
| Skim makes a Chain Link "into this" cheaper. How do you say where you're going? | You name the Skim card as you pay. It must be your next attack or Action, though your opponent isn't shown which card it is. You can only name one you could still pay for. |
| In a mirror, do two tethers make Chain Links 2 cheaper? | No. They cost 1 less. |
| Can you tether someone who is already tethered? | It does nothing, and Hook Throw can't be used just to repeat it. |
| When does "if this attack is blocked by 2 or more cards" count? | Live, so cards that stop blocking stop counting. |
| Can Thorn Catch counter a super attack? | Yes. It has no Grab and doesn't come from a wall. |
| If Thorn Catch can't counter, does it still do damage? | Yes, if the attacker is tethered. |
| Does "Defence Reactions can't be played" stop a ◆ Reaction (defence)? | Yes. |
| Can a Tatami card in the wall be played again? | Yes, like any other wall card, and it counts as Sprung. If it blocks, it goes to the graveyard. |
| Where does a Tatami blocker go if its attack is countered? | Back to the wall, ready to block again. If there's no room, to your hand. |
| Does a Tatami card need an empty place in the wall? | Yes. With no room it goes to the graveyard. |
| Undertow says "the defender does this instead". Whose deck? | The defender's own, into their own Memory. |
| Can you Swap no cards? | Yes. "Up to" includes none. |
| Does Sanzu Riverbank draw for countering an Action? | No, only an attack. |

## Art Tillery

| Question | What the app does |
| --- | --- |
| Does a stuck bomb use a place in the wall? | No. It sits on top, stays if the card under it leaves, and is never "a random wall card". |
| Can a bomb stick to an empty wall? | No. If the wall empties while the throw is on the stack, the bomb goes to the graveyard. |
| When does a bomb at 0 attack? | As soon as the stack is empty. If several are due, their owner picks the order. |
| Who controls a bomb that was passed back? | Whoever is attacking with it: the player who passed it. They draw from Firecracker, and Art's hand is Rattled by Smoke Bomb. |
| Does a passed-back bomb keep its fuse? | Yes, and it still ticks at the start of Art's turn. Art can plant it again. |
| Can a bomb's own hit plant or pass back another bomb? | No. Only a fighter's attack does. |
| Does "the next attack you declare" apply to a bomb? | No. Nobody declares it, so Blood, Blades and set-up bonuses aren't used either. |
| Does a bomb close an open Chain Link? | No. It never opens one, and never takes one away. |
| Where does a countered bomb go? | To the graveyard, whether it was being thrown or going off. |
| Does Updraft have to tick a bomb? | Yes, if there is a live one, even one in Art's own wall. |
| Does "the first attack you declared" on Flare Strike count bombs? | No. |
| Which of Firestorm's bombs go off? | Every live bomb of his in their wall, whatever its fuse. |
| Can Eye of the Storm answer a passed-back bomb? | Yes. It is an attack on him. |

## Paul Ariety

| Question | What the app does |
| --- | --- |
| Is Tidal Breaker a "Grab you play"? | Yes, so it uses up a Charge Field bonus or a Static Cling discount. The discount does nothing for it, because it has no Startup. |
| Can the 6 extra from a magnet, and Charge Field, both apply? | Yes. They add up. |
| Does a Grab that does no damage remove the magnet? | Only if it was countered. |
| Is Magnetize an Action? | A Reaction can counter it like one, but Power Station doesn't count it, and it doesn't rest him. |
| When in the End step is Magnetize offered? | First, before setting a card and drawing up. |
| Does a bomb that hits Paul knock his magnet off? | Yes. It is an attack of theirs that hit him. |
| Which attack bonuses apply to a Grab? | None. It isn't an attack. |
| Does Shock Strike make ◆ Reactions cost more? | No. They have no Startup, only a card to pitch. |
| Can Arc counter your own cards? | No. |
| Can Arc counter an attack? | No. |
| What if Arc has two things it could counter? | You pick as you play it. |
| When is Flowing counted? | Live for an attack, and as it resolves for Tidewall, after costs are paid. |
| Does countering a hero move count for Charged Cage? | No. It says a card. |

## Brie Auche

| Question | What the app does |
| --- | --- |
| "Pay {R} and rest one: it attacks." How much is that? | The Recovery printed on the minion, so a minion with none attacks for free. |
| What does playing a minion from hand cost? | Everything printed on it, Startup and Recovery, like any other card. |
| Does a set minion count as in play? | No. A face-down card is just a set card until it is played. Playing it uses its own slot. |
| What if the wall is full when a minion resolves? | It goes to the graveyard. |
| Can a minion that Rises attack later instead? | No. It attacks at once, then it is rested. |
| Can a minion that Rises attack another minion? | Yes. Brie picks as it attacks. |
| Does a minion's attack rest Brie, or open a Chain Link? | Neither. It doesn't take away a Chain Link she already has. |
| Does "the next attack you declare" apply to a minion's attack? | Yes. She declares it. |
| When does Leaven Bank a card? | As the attack is declared, even if it is then blocked or countered. |
| What happens to a countered minion? | It stays in its slot, rested. |
| Can you answer an attack on a minion? | Yes. A Defence Reaction means fewer crumbs. It still counts as a hit, even if nothing gets through. |
| Does extra damage to a minion carry over to the fighter? | No. |
| Does hitting a minion knock off a magnet, or let you pass back a bomb? | It passes back a bomb, because it is a hit. The magnet stays, because nobody hit the fighter. |
| Can a bomb attack a minion? | No. Bombs go for the fighter. |
| What if the target leaves before the attack resolves? | The attack hits nothing and does nothing else. |
| When does she pick the minion for Peace Offering? | As it resolves. |
| Can Stale destroy a minion? | Yes, when its crumbs reach its DEF. |
| Do two Yeasts in Memory save two minions? | No. One minion of her choice each turn. |
| Can Mettle go above where it started? | Yes. No card sets a limit. |
| Can an effect that takes a random wall card take a minion? | Yes. Its crumbs are gone. |
| Do minions in the wall when Crowded Kitchen arrives have to leave? | No. They stay, but nothing else goes in until there is room. |

## Cass Cade

| Question | What the app does |
| --- | --- |
| Can you choose not to Place? | No. If you have an attack in hand and an empty slot, one goes down. You pick which. |
| When is a ◆ Static checked? | After costs are paid, so a Static you just pitched already counts. |
| Which happens first, a Static that triggers on a wall card or the card's own effects? | The Static. |
| Do two copies of the same Static add up? | No. |
| Do Statics that care about your wall count any wall card? | Yes, not only orbs. A super or a minion's attack isn't a card you play from the wall. |
| How low can Sprung take a Startup cost? | 1. No discount makes an attack free. |
| Does a Sprung bonus still happen if the attack is countered? | A Sprung effect that happens as you play the card does. Anything that waits for a hit or a connect does not. |
| When is Barren checked? | Live, so it can switch on or off while the attack is waiting. |
| What does it cost to Parry? | Memory for each Startup pip printed on the attack, whatever was really paid. A super prints none, so only the ◆ card is spent. |
| Can the ◆ card you Parry with help pay for itself? | No. |
| What happens to cards already blocking a Parried attack? | They go back where they came from. |
| What if your deck is empty when you use Case Swap? | The card you put under your deck is the top card too, so it comes straight back, face up. |
| How many cards does Test Case put down? | You say how many, at least 1, before you see them. |
| Can you use Rewrite and put down nothing? | Yes. You draw nothing. |
| Which wall cards can Reload take? | Any of them, face up or face down. |
| Can Closed Loop put back only some of the cards you paid? | No. All or none, and you pick their order. |

## Decks and formats

| Question | What the app does |
| --- | --- |
| How big is a Nostalgia deck? | Exactly 60 cards, up to 3 of each. |
| How big is an Instinct deck? | Exactly 40 cards, up to 2 of each. The ready-made ones are two of every card in the hero's Memento deck. |
| What are a hero's Mettle, Grasp and Wall in Instinct? | Each hero has their own, set so no hero runs away with the format. Art and Arielle get a bigger Grasp, Cass a smaller one, and Brie one less wall slot. Not settled yet. |
| Which powers does Instinct use? | The same as Memento. Hand Cannon, the stronger Sanzu Crossing and Art's three extra bombs stay in Nostalgia. |
| What if the deck is empty in Instinct? | The same as Memento: shuffle your graveyard into a new deck. If both are empty, you don't draw. |
| Which Reactions count for the "few Reactions" warning? | Plain Reactions only. Attack Reactions and Defence Reactions can't stop a Grab. |
| Can a card with two elements go in a deck that has only one of them? | Yes. It costs 1 more Startup, for the missing element. |
| Can discounts remove the Startup added for a missing element? | No. They can still take off the printed pips. |
| Can both players bring the same hero with different decks? | Yes. |
| Does your opponent see your deck list? | No. Bots assume your hero's ready-made deck until they see something else. |
| Can you change your deck between duels? | Yes, any time. A duel in progress keeps the deck it started with. |
