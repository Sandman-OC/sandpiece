import { execFileSync } from 'node:child_process';
import { cpSync, createReadStream, existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { isPatchedEngineFile, patchEngineSource } from './scripts/engine-patches.mjs';
import { tcgPackages } from './scripts/tcg-packages.mjs';

// Applies scripts/engine-patches.mjs as Vite reads the engine's files, before
// their types are stripped. A patch keeps its passage's line count, so the
// engine's source map stays as it was.
function enginePatches(): Plugin {
  return {
    name: 'sandpiece-engine-patches',
    enforce: 'pre',
    transform(code, id) {
      const path = id.split('?')[0]!;
      return isPatchedEngineFile(path) ? { code: patchEngineSource(path, code), map: null } : undefined;
    },
  };
}

// The pictures of cards newer than the engine pin, which the official site
// lets only its own pages show: scripts/fetch-official.ts saves them in
// .cache/card-images/, never committed, and the app serves them from its own
// address, at /card-images/ in development and copied into dist/ on build.
function cardImages(): Plugin {
  const folder = '.cache/card-images';
  return {
    name: 'sandpiece-card-images',
    configureServer(server) {
      server.middlewares.use('/card-images', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0]!).replace(/^\//, '');
        const file = `${folder}/${name}`;
        if (!/^[\w-]+\.png$/.test(name) || !existsSync(file)) return next();
        res.setHeader('content-type', 'image/png');
        createReadStream(file).pipe(res);
      });
    },
    writeBundle(options) {
      if (existsSync(folder)) cpSync(folder, `${options.dir ?? 'dist'}/card-images`, { recursive: true });
    },
  };
}

// The version a game's replay record names (src/replay/record.ts): the
// package version and the commit the site was built from.
function sandpieceVersion(): string {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  try {
    return `${version} (${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()})`;
  } catch {
    return version;
  }
}

export default defineConfig({
  define: { __SANDPIECE_VERSION__: JSON.stringify(sandpieceVersion()) },
  plugins: [enginePatches(), react(), cardImages()],
  // The engine runs in the board's Web Worker, and a build bundles workers
  // with these plugins only, not the ones above. The bots' Web Worker is
  // started as a module worker (src/bots/client.ts); Vite would otherwise
  // build workers as classic scripts.
  worker: { format: 'es', plugins: () => [enginePatches()] },
  resolve: {
    // TCG Engines' packages are read as source from the pinned submodule.
    // Exact-name aliases keep @tcg/op-cards from also matching @tcg/op-cards-x.
    // A subpath such as @tcg/engine-core/test-simulator is a file beside the
    // package's entry, as tcg-resolve.mjs finds it for Node.
    alias: Object.entries(tcgPackages).flatMap(([find, replacement]) => [
      { find: new RegExp(`^${find.replace('/', '\/')}$`), replacement },
      { find: new RegExp(`^${find.replace('/', '\/')}\/(.+)$`), replacement: replacement.replace(/index\.ts$/, '$1') },
    ]),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
