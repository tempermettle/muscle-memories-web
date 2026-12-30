/**
 * Finish `dist/`: the new game from `game/` at the main address, beside the older app that Vite built into `dist/classic/`.
 * The game's files are copied as they are. Only its page gets a few extra tags.
 */
import { cp, readFile, writeFile } from 'node:fs/promises';

const at = (p) => new URL(`../${p}`, import.meta.url);
const site = process.env.SITE_URL && new URL(process.env.SITE_URL.replace(/\/*$/, '/'));

// Addresses like #/decks/... were shared when the older app lived here, so they go on to where it lives now.
const OLD_LINKS = "if (/^#\\/./.test(location.hash)) location.replace('classic/' + location.search + location.hash);";

const page = await readFile(at('game/index.html'), 'utf8');

const tags = [
  `<script>${OLD_LINKS}</script>`,
  '<meta name="description" content="A two-player card game that plays like a fighting game.">',
  '<meta property="og:type" content="website">',
  '<meta property="og:title" content="Muscle Memories">',
  '<meta property="og:description" content="A two-player card game that plays like a fighting game. Learn it, build a deck and play in your browser.">',
  '<meta name="twitter:card" content="summary_large_image">',
  ...(site ? [`<meta property="og:url" content="${site.href}">`, `<meta property="og:image" content="${new URL('social.png', site).href}">`] : []),
  // The game's own tab icon, if it has one, or else the older app's.
  ...(/rel="icon"/.test(page) ? [] : ['<link rel="icon" sizes="32x32" href="./favicon.ico">', '<link rel="icon" type="image/svg+xml" href="./favicon.svg">']),
];

await cp(at('public/'), at('dist/'), { recursive: true });
await cp(at('game/'), at('dist/'), { recursive: true });
await cp(at('scripts/retire-sw.js'), at('dist/sw.js'));

const charset = /<meta charset="?utf-8"?\s*\/?>/i;
if (!charset.test(page)) throw new Error('game/index.html needs a <meta charset="utf-8"> for the extra tags to follow');
await writeFile(at('dist/index.html'), page.replace(charset, (m) => [m, ...tags].join('\n')));
