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
