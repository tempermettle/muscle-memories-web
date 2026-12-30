import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Write the offline worker with the name of every built file in it. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).sort();
    const page = bundle['index.html'];
    const version = createHash('sha256').update(files.join()).update(page?.type === 'asset' ? page.source : '').digest('hex').slice(0, 12);
    const source = readFileSync(new URL('./src/offline/sw.js', import.meta.url), 'utf8')
      .replace("'__VERSION__'", JSON.stringify(version)).replace('__FILES__', JSON.stringify([...files, 'favicon.svg']));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

/** Link previews need full addresses, so they are only added when the build knows where the site will live. */
const preview = (site = process.env.SITE_URL): Plugin => ({
  name: 'preview',
  apply: 'build',
  transformIndexHtml: () => {
    if (!site) return [];
    const at = new URL('classic/', site.endsWith('/') ? site : `${site}/`);
    return [['og:url', at.href], ['og:image', new URL('social.png', at).href]]
      .map(([property, content]) => ({ tag: 'meta', attrs: { property: property!, content: content! }, injectTo: 'head' as const }));
  },
});

// A relative base, so one build works at a domain root, in a subfolder or on GitHub Pages.
export default defineConfig({
  base: './',
  // The new game in `game/` has the main address. This app sits beside it. See scripts/assemble.mjs.
  build: { outDir: 'dist/classic' },
  plugins: [react(), offline(), preview()],
  test: { include: ['src/**/*.test.ts'], testTimeout: 120000 },
});
