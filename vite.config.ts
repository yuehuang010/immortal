import { readdirSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { squeeze } from './squeeze';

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
  // The game's own licence is a well-known one, which asks only for a notice and a link. Its first lines are both, so its long text stays out.
  const own = notice('Immortal', import.meta.dirname).split(/\n=+\n/)[0].replace('Immortal\n\n', '').replace(', whose text follows', '').trim();
  if (!own.includes('https://creativecommons.org/licenses/')) throw new Error('LICENSE no longer opens with a notice and a link');
  return [own, ...[...dirs].sort().map(d => notice(d.slice(d.lastIndexOf(mark) + mark.length), d))].join(`\n\n${'-'.repeat(80)}\n\n`);
}

/**
 * Folds the built script and stylesheet into the page, so the game is one file that opens from disk with no network.
 * Art is already text inside them by then: see assetsInlineLimit. Last, squeeze makes the whole page small.
 */
function onePage(name: string): Plugin {
  return {
    name: 'one-page', apply: 'build', enforce: 'post',
    // Last of all: Vite fills in placeholders in the script at this same stage.
    generateBundle: { order: 'post', async handler(_, bundle) {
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
      html = html.replace('</body>', () => `<script type="text/plain" id="licences">\n${licences(used).replace(/<\/script/gi, '<\\/script')}\n</script>\n</body>`);
      const small = await squeeze(html, import.meta.dirname);
      page.source = small.page;
      this.info(small.report);
      if (small.page.length > 520_000) this.warn('The page is over its goal of 520 kB. Qualities are set in squeeze/art.ts.');
    } },
  };
}

/**
 * Leaves out parts of PixiJS that this game never uses, but that PixiJS would bring along: WebGPU and plain canvas drawing, filters, masks, video, gradients,
 * curves, SVG shapes, colours by name, and its own events, screen reader layer and page elements. The dev server has the whole library, so try the built page after using a new part of it.
 */
function slimPixi(): Plugin {
  const parts: [string, string][] = [
    ['rendering/renderers/gpu/WebGPURenderer', 'export const WebGPURenderer = null;'],
    ['rendering/renderers/canvas/CanvasRenderer', 'export const CanvasRenderer = null;'],
    ['rendering/renderers/gpu/shader/GpuProgram', 'export class GpuProgram { static from() {} }'],
    ['rendering/renderers/shared/texture/sources/VideoSource', "export class VideoSource { static extension = 'texture-source'; static test() { return false; } }"],
    ['environment-webworker/webworkerExt', "export const webworkerExt = { extension: { type: 'environment', name: 'webworker', priority: 0 }, test: () => false, load: async () => {} };"],
    ['scene/graphics/shared/svg/SVGParser', 'export function SVGParser() { throw new Error("SVG shapes are left out: see slimPixi"); }'],
    ['scene/graphics/shared/svg/parseSVGPath', 'export function parseSVGPath() { throw new Error("SVG paths are left out: see slimPixi"); }'],
    ['scene/graphics/canvas/CanvasGraphicsContextSystem', "export class CanvasGraphicsContextSystem { static extension = { type: ['canvas-system'], name: 'graphicsContext' }; }"],
    ['scene/graphics/shared/buildCommands/buildArcToSvg', 'export function buildArcToSvg() { throw new Error("SVG arcs are left out: see slimPixi"); }'],
    ['rendering/renderers/shared/extract/ExtractSystem', "export class ExtractSystem { static extension = { type: ['webgl-system'], name: 'extract' }; }"],
    ['rendering/renderers/shared/extract/GenerateTextureSystem', "export class GenerateTextureSystem { static extension = { type: ['webgl-system'], name: 'textureGenerator' }; }"],
    ['filters/mask/MaskFilter', 'export class MaskFilter { constructor() { throw new Error("Masks by picture are left out: see slimPixi"); } }'],
    ...['accessibility', 'dom', 'events', 'spritesheet', 'filters'].map((p): [string, string] => [`${p}/init`, '']),
    ['scene/graphics/canvas/CanvasGraphicsPipe', "export class CanvasGraphicsPipe { static extension = { type: ['canvas-pipes'], name: 'graphics' }; }"],
    ['rendering/renderers/shared/startup/HelloSystem', "export class HelloSystem { static extension = { type: ['webgl-system'], name: 'hello' }; }"],
    ['rendering/renderers/gl/GlUboSystem', "export class GlUboSystem { static extension = { type: ['webgl-system'], name: 'ubo' }; }"],
    ['rendering/renderers/gl/GlBackBufferSystem', "export class GlBackBufferSystem { static extension = { type: ['webgl-system'], name: 'backBuffer', priority: 1 }; useBackBuffer = false; }"],
    ['rendering/renderers/gl/texture/uploaders/glUploadCompressedTextureResource', 'export const glUploadCompressedTextureResource = null;'],
    ['rendering/renderers/gl/texture/uploaders/glUploadCubeTextureResource', 'export const createGlUploadCubeTextureResource = () => null;'],
    ['rendering/renderers/gl/texture/uploaders/glUploadVideoResource', 'export const glUploadVideoResource = null;'],
    ['rendering/mask/alpha/AlphaMaskPipe', "export class AlphaMaskPipe { static extension = { type: ['webgl-pipes'], name: 'alphaMask' }; }"],
    ['rendering/mask/stencil/StencilMaskPipe', "export class StencilMaskPipe { static extension = { type: ['webgl-pipes'], name: 'stencilMask' }; }"],
    ...['Alpha', 'Stencil', 'Color'].map((m): [string, string] => [`rendering/mask/${m.toLowerCase()}/${m}Mask`, `export class ${m}Mask { static extension = 'mask-effect'; static test() { throw new Error('Masks are left out: see slimPixi'); } }`]),
    ['scene/graphics/shared/fill/FillGradient', 'export class FillGradient { constructor() { throw new Error("Gradients are left out: see slimPixi"); } }'],
    ['scene/graphics/shared/fill/FillPattern', 'export class FillPattern { constructor() { throw new Error("Patterns are left out: see slimPixi"); } }'],
    ...['buildAdaptiveBezier', 'buildAdaptiveQuadratic', 'buildArcTo'].map((f): [string, string] => [`scene/graphics/shared/buildCommands/${f}`, `export function ${f}() { throw new Error("Curves other than arcs are left out: see slimPixi"); }`]),
    ['scene/graphics/shared/path/roundShape', 'export function roundedShapeArc() { throw new Error("Rounded shapes are left out: see slimPixi"); } export const roundedShapeQuadraticCurve = roundedShapeArc;'],
  ];
  const met = new Set<string>();
  return {
    name: 'slim-pixi', apply: 'build', enforce: 'pre',
    load(id) {
      // Colours by name, such as "tomato".
      if (/colord\/plugins\/names\.\w+$/.test(id.replaceAll('\\', '/'))) return 'export default () => {};';
      const [, file] = id.replaceAll('\\', '/').split('/pixi.js/lib/'), part = file && parts.find(([f]) => file === `${f}.mjs`);
      if (!part) return null;
      met.add(part[0]);
      return { code: part[1], moduleSideEffects: true };
    },
    // Shaders for WebGPU, marked as such in the library.
    transform: (code, id) => (id.includes('pixi.js') && code.includes('/* wgsl */') ? { code: code.replace(/\/\* wgsl \*\/\s*`[^`]*`/g, '``'), map: null } : null),
    buildEnd(e) { const gone = parts.filter(([f]) => !met.has(f)); if (!e && gone.length) throw new Error(`PixiJS has moved ${gone.map(([f]) => f)}: bring slimPixi up to date`); },
  };
}

/** Levels are kept in the project with a line for each value, which the page has no use for. */
function plainLevels(): Plugin {
  return { name: 'plain-levels', apply: 'build', enforce: 'pre', load: (id) => (/\.json\?raw$/.test(id) ? `export default ${JSON.stringify(JSON.stringify(JSON.parse(readFileSync(id.slice(0, -4), 'utf8'))))}` : null) };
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
  plugins: [slimPixi(), plainLevels(), onePage('immortal.html'), levelDesk()],
  // A level written by the editor must not reload the page it is being edited on.
  server: { watch: { ignored: ['**/src/world/levels/**'] } },
  build: {
    assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 20000,
    rollupOptions: { output: { codeSplitting: false } },
  },
});
