# Open rulings

Questions the printed rules don't settle, and what the app does for now. Values that can be switched live in `src/engine/rulings.ts`.

## General

| Question | What the app does |
| --- | --- |
| How low can a Chain Link's price go? | 1 Memory, unless a card says it costs none. |
| When can a Memento duel be called? | After 8 turns in a row with no change in either fighter's Mettle, the active player may call it. Higher Mettle wins, and equal is a draw. |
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
