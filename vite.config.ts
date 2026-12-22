import { readdirSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';

/** The licence of the game and of every library whose code is in the built script. Their terms ask for the notice in each copy, and minifying drops it. */
function licences(modules: string[]): string {
  const mark = '/node_modules/', dirs = new Set<string>();
  for (const id of modules) {
    const at = id.lastIndexOf(mark);
    if (at < 0) continue;
    const [scope, name] = id.slice(at + mark.length).split('/');
    dirs.add(id.slice(0, at + mark.length) + (scope.startsWith('@') ? `${scope}/${name}` : scope));
  }
  const notice = (title: string, dir: string) => {
    const file = readdirSync(dir).find(f => /^licen[cs]e/i.test(f));
    if (!file) throw new Error(`${title} is in the page but has no licence file`);
    return `${title}\n\n${readFileSync(`${dir}/${file}`, 'utf8').trim()}`;
  };
  return [notice('Immortal', import.meta.dirname), ...[...dirs].sort().map(d => notice(d.slice(d.lastIndexOf(mark) + mark.length), d))].join(`\n\n${'-'.repeat(80)}\n\n`);
}

/**
 * Folds the built script and stylesheet into the page, so the game is one file that opens from disk with no network.
 * Art is already text inside them by then: see assetsInlineLimit.
 */
function onePage(name: string): Plugin {
  return {
    name: 'one-page', apply: 'build', enforce: 'post',
    // Last of all: Vite fills in placeholders in the script at this same stage.
    generateBundle: { order: 'post', handler(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('index.html was not built');
      let html = String(page.source);
      const used = Object.values(bundle).flatMap(o => o.type === 'chunk' ? Object.entries(o.modules).filter(([, m]) => m.renderedLength > 0).map(([id]) => id.replaceAll('\\', '/')) : []);
      for (const [file, out] of Object.entries(bundle)) {
        if (out === page) continue;
        const tag = out.type === 'chunk' ? new RegExp(`<script[^>]*src="[^"]*${file}"[^>]*></script>`) : new RegExp(`<link[^>]*href="[^"]*${file}"[^>]*>`);
        if (!tag.test(html)) throw new Error(`${file} cannot be folded into the page`);
        // Function replacements, because built code contains "$&" and the like.
        html = out.type === 'chunk'
          ? html.replace(tag, () => `<script type="module">${out.code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3C!--')}</script>`)
          : html.replace(tag, () => `<style>${String(out.source).replace(/<\/style/gi, '<\\/style')}</style>`);
        delete bundle[file];
      }
      page.fileName = name;
      if (/__VITE_[A-Z_]+__/.test(html)) throw new Error('The page still holds unfilled Vite placeholders');
      page.source = html.replace('</body>', () => `<script type="text/plain" id="licences">\n${licences(used).replace(/<\/script/gi, '<\\/script')}\n</script>\n</body>`);
    } },
  };
}

/** Lets the level editor write a level into the project, so that it ships with the next build. Only on the dev server, and only for its own page. */
function levelDesk(): Plugin {
  return {
    name: 'level-desk', apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__level', (req, res) => {
        const refuse = (code: number, why: string) => { res.statusCode = code; res.end(why); };
        if (req.method !== 'POST' || req.headers['sec-fetch-site'] !== 'same-origin' || req.headers['content-type'] !== 'application/json') return refuse(403, 'Not allowed');
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (d: string) => { body += d; if (body.length > 4e6) { refuse(413, 'Too large'); req.destroy(); } });
        req.on('end', () => {
          let id: unknown;
          try { const l = JSON.parse(body); if (l.format === 'immortal-level') id = l.id; } catch { /* refused below */ }
          if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) return refuse(400, 'Not a level');
          writeFile(`src/world/levels/${id}.json`, body).then(() => { server.moduleGraph.invalidateAll(); res.end('ok'); }, (e: Error) => refuse(500, e.message));
        });
      });
    },
  };
}

// The dev server also serves visual.html, motion.html and units.html; they are workbenches and are not built.
export default defineConfig({
  base: './',
  plugins: [onePage('immortal.html'), levelDesk()],
  // A level written by the editor must not reload the page it is being edited on.
  server: { watch: { ignored: ['**/src/world/levels/**'] } },
  build: {
    assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 20000,
    rollupOptions: { output: { codeSplitting: false } },
  },
});
