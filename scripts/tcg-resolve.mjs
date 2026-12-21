// Lets Node load TCG Engines' TypeScript sources straight from the pinned
// submodule, as Vite does through the aliases in vite.config.ts.
//
// TCG Engines is a pnpm workspace that links its packages by name and never
// builds them for us, so its @tcg/* names exist nowhere in node_modules. Its
// sources also import siblings by .js names and without extensions, which
// Node's type stripping does not rewrite. Bare imports from inside the
// submodule (immer, zod, mutative) are resolved from this project instead,
// because the submodule has no node_modules of its own. The engine files
// that scripts/engine-patches.mjs fixes are patched as they load.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isPatchedEngineFile, patchEngineSource } from './engine-patches.mjs';
import { tcgPackages } from './tcg-packages.mjs';

const vendorUrl = new URL('../vendor/tcg-engines/', import.meta.url).href;
const inVendor = (parentURL) => parentURL?.startsWith(vendorUrl) ?? false;

function firstExisting(candidates) {
  for (const c of candidates) if (existsSync(c)) return pathToFileURL(c).href;
  return undefined;
}

registerHooks({
  resolve(specifier, context, next) {
    for (const [name, entry] of Object.entries(tcgPackages)) {
      if (specifier === name) return { url: pathToFileURL(entry).href, shortCircuit: true };
      if (specifier.startsWith(`${name}/`)) {
        const base = entry.replace(/index\.ts$/, '') + specifier.slice(name.length + 1);
        const url = firstExisting([`${base}.ts`, `${base}/index.ts`]);
        if (url) return { url, shortCircuit: true };
      }
    }
    if (!inVendor(context.parentURL)) return next(specifier, context);
    if (specifier.startsWith('.')) {
      const path = fileURLToPath(new URL(specifier, context.parentURL));
      const url = firstExisting([
        ...(path.endsWith('.js') ? [`${path.slice(0, -3)}.ts`] : []),
        path,
        ...(/\.(ts|js|mjs|json)$/.test(path) ? [] : [`${path}.ts`, `${path}/index.ts`]),
      ]);
      if (url) return { url, shortCircuit: true };
    }
    if (!specifier.startsWith('node:') && !specifier.startsWith('file:')) {
      return next(specifier, { ...context, parentURL: import.meta.url });
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const result = next(url, context);
    if (!url.startsWith(vendorUrl)) return result;
    const path = fileURLToPath(url);
    if (!isPatchedEngineFile(path)) return result;
    const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
    return { ...result, source: patchEngineSource(path, source) };
  },
});
