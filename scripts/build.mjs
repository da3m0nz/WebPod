// WebPod build: extension pages + service worker as ES modules, each content
// script as a self-contained IIFE (content scripts cannot import modules).
// Usage: node scripts/build.mjs [--watch] [--zip]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
  fixer: 'modules/fixer/content.ts',
  write: 'modules/write/content.ts', // writing assistant
  jalali: 'modules/jalali/content.ts',
  money: 'modules/money/content.ts',
  usage: 'modules/usage/content.ts', // AI sites only
  chat: 'modules/chat/inject.ts', // injected on demand
  pick: 'modules/pick/inject.ts', // injected on demand
  picked: 'modules/pick/content.ts',
  find: 'modules/find/inject.ts', // injected on demand
  read: 'modules/assist/read.ts', // injected on demand (page assistant)
  numbers: 'modules/numbers/inject.ts', // injected on demand (number to words)
};
const PAGES = ['popup', 'options', 'editor', 'print', 'sidepanel', 'offscreen', 'welcome', 'tools'];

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

// Manifest: version from package.json, RTL-site matches from the RTL module's list.
const manifest = JSON.parse(await readFile(join(src, 'manifest.json'), 'utf8'));
const sites = JSON.parse(await readFile(join(src, 'modules/rtl/sites.json'), 'utf8'));
const siteMatches = [...new Set(Object.values(sites).flatMap((s) => s.matches))];
manifest.version = pkg.version;
for (const cs of manifest.content_scripts) if (!cs.matches.length) cs.matches = siteMatches;
await writeFile(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));
await cp(join(src, '_locales'), join(dist, '_locales'), { recursive: true });
await mkdir(join(dist, 'licenses'), { recursive: true });
await cp(join(root, 'LICENSE'), join(dist, 'LICENSE'));
await cp(join(root, 'NOTICE.md'), join(dist, 'NOTICE.md'));
await cp(join(root, 'licenses'), join(dist, 'licenses'), { recursive: true });

// Offline text recognition (tesseract.js, Apache-2.0): the worker and the SIMD
// LSTM engine ship in the package; language data is downloaded when first used.
await mkdir(join(dist, 'ocr'), { recursive: true });
await cp(join(root, 'node_modules/tesseract.js/dist/worker.min.js'), join(dist, 'ocr/worker.min.js'));
for (const f of ['tesseract-core-simd-lstm.js', 'tesseract-core-simd-lstm.wasm']) await cp(join(root, 'node_modules/tesseract.js-core', f), join(dist, 'ocr', f));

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

  // Firefox: an event page instead of a service worker, plus its add-on id.
  // Chrome-only parts (side panel, offscreen translator) become Firefox's sidebar.
  const { minimum_chrome_version: _, side_panel: __, ...rest } = manifest;
  const firefox = {
    ...rest,
    permissions: rest.permissions.filter((p) => p !== 'sidePanel' && p !== 'offscreen'),
    sidebar_action: { default_panel: 'ui/sidepanel/index.html', default_title: 'وب‌پاد', default_icon: 'icons/32.png', open_at_install: false },
    background: { scripts: ['background.js'], type: 'module' },
    browser_specific_settings: {
      gecko: {
        id: 'webpod@yorha.software',
        strict_min_version: '128.0',
        // Text is sent to the chosen translation service only when the user asks for a translation.
        data_collection_permissions: { required: ['websiteContent'] },
      },
    },
  };

  const out = join(root, 'release');
  await mkdir(out, { recursive: true });
  const builds = {
    'WebPod-Chrome.zip': files,
    'WebPod-Firefox.zip': { ...files, 'manifest.json': new TextEncoder().encode(JSON.stringify(firefox, null, 2)) },
  };
  const sums = [];
  for (const [name, content] of Object.entries(builds)) {
    const zip = zipSync(content, { level: 9 });
    await writeFile(join(out, name), zip);
    sums.push(`${createHash('sha256').update(zip).digest('hex')}  ${name}`);
    console.log(`zip: release/${name}`);
  }
  await writeFile(join(out, 'SHA256SUMS.txt'), sums.join('\n') + '\n');

  // Source package for Firefox Add-ons review: every file in git (BUILD.md says how to build).
  try {
    const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
    const source = {};
    for (const f of tracked) {
      const full = join(root, f);
      if ((await stat(full).catch(() => null))?.isFile()) source[f] = await readFile(full);
    }
    await writeFile(join(out, 'WebPod-Source.zip'), zipSync(source, { level: 9 }));
    console.log('zip: release/WebPod-Source.zip');
  } catch {
    console.warn('zip: no git checkout, source package skipped');
  }
}

console.log(watch ? 'watching for changes…' : `built WebPod ${pkg.version} → dist/`);
