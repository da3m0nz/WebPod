// WebPod build: extension pages + service worker as ES modules, each content
// script as a self-contained IIFE (content scripts cannot import modules).
// Usage: node scripts/build.mjs [--watch] [--zip]
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { zipSync } from 'fflate';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

/** Content scripts: name → entry. One bundle each, loaded only where needed. */
const CONTENT = {
  rtl: 'modules/rtl/content.ts',
  'rtl-main': 'modules/rtl/clipboard-main.ts', // page world, wraps the Clipboard API
  fonts: 'modules/fonts/content.ts',
  translate: 'modules/translate/content.ts',
  capture: 'modules/capture/inject.ts', // injected on demand
};
const PAGES = ['popup', 'options', 'editor'];

const shared = {
  configFile: false,
  logLevel: 'warn',
  resolve: { alias: { '@': src } },
};

await rm(dist, { recursive: true, force: true });

await build({
  ...shared,
  root: src,
  base: '',
  publicDir: join(root, 'public'),
  plugins: [vue()],
  build: {
    outDir: dist,
    emptyOutDir: false,
    target: 'chrome120',
    modulePreload: false,
    sourcemap: watch ? 'inline' : false,
    watch: watch ? {} : null,
    rollupOptions: {
      input: {
        ...Object.fromEntries(PAGES.map((p) => [p, join(src, `ui/${p}/index.html`)])),
        background: join(src, 'background/index.ts'),
      },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' },
    },
  },
});

for (const [name, entry] of Object.entries(CONTENT)) {
  await build({
    ...shared,
    root: src,
    publicDir: false,
    build: {
      outDir: join(dist, 'content'),
      emptyOutDir: false,
      target: 'chrome120',
      sourcemap: watch ? 'inline' : false,
      watch: watch ? {} : null,
      lib: { entry: join(src, entry), formats: ['iife'], name: `webpod_${name.replace(/\W/g, "_")}`, fileName: () => `${name}.js` },
    },
  });
}

// Manifest: version from package.json, AI-site matches from the RTL module's list.
const manifest = JSON.parse(await readFile(join(src, 'manifest.json'), 'utf8'));
const sites = JSON.parse(await readFile(join(src, 'modules/rtl/sites.json'), 'utf8'));
const aiMatches = Object.values(sites)
  .flat()
  .flatMap((h) => [`https://${h}/*`, `https://*.${h}/*`]);
manifest.version = pkg.version;
for (const cs of manifest.content_scripts) if (!cs.matches.length) cs.matches = aiMatches;
await writeFile(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));
await cp(join(src, '_locales'), join(dist, '_locales'), { recursive: true });
await mkdir(join(dist, 'licenses'), { recursive: true });
await cp(join(root, 'LICENSE'), join(dist, 'LICENSE'));
await cp(join(root, 'NOTICE.md'), join(dist, 'NOTICE.md'));
await cp(join(root, 'licenses'), join(dist, 'licenses'), { recursive: true });

if (process.argv.includes('--zip')) {
  const files = {};
  const walk = async (dir) => {
    for (const name of await readdir(dir)) {
      const full = join(dir, name);
      if ((await stat(full)).isDirectory()) await walk(full);
      else files[relative(dist, full).split('\\').join('/')] = await readFile(full);
    }
  };
  await walk(dist);
  await mkdir(join(root, 'release'), { recursive: true });
  const out = join(root, 'release', `webpod-chrome-${pkg.version}.zip`);
  await writeFile(out, zipSync(files, { level: 9 }));
  console.log(`zip: ${relative(root, out)}`);
}

console.log(watch ? 'watching for changes…' : `built WebPod ${pkg.version} → dist/`);
