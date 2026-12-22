/** Sharing decks as a short code, a link or a plain list, and reading them back. */
import { cardData, DATA, heroData } from '../cards/library';
import type { FormatId } from '../engine/types';
import { LIMITS, size, type DeckList } from './rules';

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const CHUNK = 3;
/** The most copies of one card a code or list may ask for, so a bad one can't build a giant deck. */
const MOST = 9;
export const NAME_MAX = 40;

/** Three letters made from a card's id, so codes keep working when cards are added or reordered. */
export function short(id: string): string {
  let h = 0x811c9dc5;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  return Array.from({ length: CHUNK }, (_, i) => DIGITS[(h >>> (6 * i)) & 63]).join('');
}

const CARD = new Map(DATA.cards.map((c) => [short(c.id), c.id]));
const HERO = new Map(DATA.heroes.map((h) => [short(h.id), h.id]));
const FORMATS: Record<string, FormatId> = { M: 'memento', I: 'instinct', N: 'nostalgia' };
const LETTER = Object.fromEntries(Object.entries(FORMATS).map(([l, f]) => [f, l])) as Record<FormatId, string>;
const CODE = /MM1([MIN])([\w-]{3})((?:\.[\w-]*)*)/;

/** `MM1`, the format, the hero, then the cards you have one of, two of, three of. */
export function toCode(d: DeckList): string {
  const groups: string[][] = [];
  for (const [id, n] of Object.entries(d.cards).sort(([a], [b]) => (a < b ? -1 : 1))) if (n) (groups[n - 1] ??= []).push(short(id));
  return `MM1${LETTER[d.format]}${short(d.hero)}.${Array.from(groups, (g) => (g ?? []).join('')).join('.')}`;
}

export const cleanName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
export const toRoute = (d: DeckList, name: string): string => `decks/in/${toCode(d)}/${encodeURIComponent(name)}`;

export function toText(d: DeckList, name: string): string {
  const lines = Object.entries(d.cards).filter(([, n]) => n).map(([id, n]) => `${n} ${cardData(id).name}`).sort((a, b) => (a.slice(2) < b.slice(2) ? -1 : 1));
  return [`Name: ${name}`, `Hero: ${heroData(d.hero).name}`, `Format: ${DATA.formats[d.format].name}`, '', ...lines].join('\n');
}

/** What an import found. `hero` is null when the list didn't say. */
export interface Found { name: string; hero: string | null; format: FormatId; cards: Record<string, number>; missed: string[] }

const plain = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
const BY_NAME = new Map(DATA.cards.map((c) => [plain(c.name), c.id]));
const HERO_BY_NAME = new Map(DATA.heroes.map((h) => [plain(h.name), h.id]));

/** Read a link, a code or a list. Null when there is nothing in it to read. */
export function readDeck(input: string): Found | null {
  const code = CODE.exec(input);
  if (code) return readCode(code, input);
  const cards: Record<string, number> = {};
  const missed: string[] = [];
  let name = '';
  let hero: string | null = null;
  let format: FormatId | null = null;
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const field = /^(name|hero|format)\s*:\s*(.*)$/i.exec(line);
    if (field) {
      const [, key, value] = field as unknown as [string, string, string];
      const k = key.toLowerCase();
      if (k === 'name') name = cleanName(value);
      else if (k === 'hero') { hero = HERO_BY_NAME.get(plain(value)) ?? null; if (!hero) missed.push(line); }
      else { format = (Object.keys(DATA.formats) as FormatId[]).find((f) => plain(DATA.formats[f].name) === plain(value)) ?? null; if (!format) missed.push(line); }
      continue;
    }
    const m = /^(?:(\d+)\s*[x×]?\s+)?(.+?)(?:\s+[x×]\s*(\d+))?$/i.exec(line)!;
    const id = BY_NAME.get(plain(m[2]!));
    const n = Number(m[1] ?? m[3] ?? 1);
    if (id && n > 0) cards[id] = Math.min(MOST, (cards[id] ?? 0) + n);
    else missed.push(line);
  }
  if (!Object.keys(cards).length && !hero) return null;
  const total = Object.values(cards).reduce((a, n) => a + n, 0);
  // The smallest format it fits in.
  const fits = (f: FormatId) => total <= LIMITS[f].max && Object.values(cards).every((n) => n <= LIMITS[f].copies);
  format ??= (['memento', 'instinct'] as const).find(fits) ?? 'nostalgia';
  // A card made for one hero gives the hero away.
  hero ??= Object.keys(cards).map((id) => cardData(id).needsHero).find(Boolean) ?? null;
  return { name, hero, format, cards, missed };
}

function readCode(m: RegExpExecArray, input: string): Found {
  const cards: Record<string, number> = {};
  const missed: string[] = [];
  m[3]!.split('.').slice(1, MOST + 1).forEach((group, i) => {
    for (const part of group.match(/.{1,3}/g) ?? []) {
      const id = CARD.get(part);
      if (id) cards[id] = i + 1;
      else missed.push(`Card code ${part}`);
    }
  });
  const hero = HERO.get(m[2]!) ?? null;
  if (!hero) missed.push(`Hero code ${m[2]}`);
  let name = '';
  const after = input.slice(m.index + m[0].length);
  if (after.startsWith('/')) try { name = cleanName(decodeURIComponent(after.slice(1).split(/[\s?#/]/)[0]!)); } catch { /* A cut-off link. The deck still counts. */ }
  return { name, hero, format: FORMATS[m[1]!]!, cards, missed };
}

export const recognised = (f: Found): number => size({ hero: '', format: f.format, cards: f.cards });
