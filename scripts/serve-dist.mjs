/** Serve the built site from inside a folder, the way ordinary web hosting would. Used by the site test. */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const FOLDER = '/games/muscle-memories/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // A page on another address that holds the site in a frame.
  if (path === '/holder') return res.writeHead(200, { 'content-type': 'text/html' }).end(`<iframe title="game" style="width:900px;height:700px" src="http://127.0.0.1:${process.argv[2]}${FOLDER}classic/?embed=1"></iframe>`);
  const file = normalize(path.slice(FOLDER.length).replace(/(^|\/)$/, '$1index.html'));
  try {
    if (!path.startsWith(FOLDER) || file.startsWith('..')) throw new Error('Outside the site');
    const body = await readFile(join(import.meta.dirname, '../dist', file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(Number(process.argv[2]), '127.0.0.1');
