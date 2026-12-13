# WebPod

WebPod (وب‌پاد) is a free browser extension that makes the web work in Persian: right-to-left text and clean copying on popular sites, Persian fonts on every site, translation and screenshots. It runs in Chrome, Edge, Brave and Opera (Manifest V3), with a Firefox build; its interface is in Persian.

## This project
- Run / build: `npm ci`, then `npm run dev` (rebuilds `dist/` on change; load it from `chrome://extensions` → Load unpacked) or `npm run build`. `npm run zip` writes `release/WebPod-Chrome.zip`, `release/WebPod-Firefox.zip` and `release/SHA256SUMS.txt`.
- Tests: `npm run check` (typecheck, Vitest, build) and `python3 tools/rtl.py --check README.md docs/releases/*.md` before every pull request.
- Interface text: written in Persian directly in the Vue pages (`src/ui/`), the content-script UI (`src/modules/*/`) and `src/_locales/fa/messages.json`. The owner asked for a Persian-only interface, so there is no English string table; calm, short sentences.
- Installers: a browser extension has no OS installer, so the release files are the store packages, `WebPod-Chrome.zip` (Chrome, Edge, Brave, Opera) and `WebPod-Firefox.zip` (Firefox 128+), built by `scripts/build.mjs`. The installer artwork from the brand kit is not used. Stores: Chrome Web Store, Firefox Add-ons, Edge Add-ons.
- Icon: `assets/icon.svg` (1024 px source; mint-to-deep-green squircle, a window with right-aligned lines). Browser sizes: `assets/icon-toolbar.svg` (full-bleed, for 16/32/48 px in the toolbar) and `assets/icon-store.svg` (96 px artwork with 16 px padding, the Chrome Web Store standard, for 128 px), exported to `public/icons/` with `rsvg-convert`. Brand artwork in `.github/brand/` comes from `brand-kit/make.py` (app key `webpod`).
- CI: `.github/workflows/ci.yml` runs `npm run check`, builds both zips and runs `rtl.py --check`. `.github/workflows/release.yml` publishes a release when a `v*` tag is pushed; `.github/workflows/release-notes.yml` updates a published release when its notes file changes.
- Release:
  1. Bump the version in `package.json` (and `package-lock.json`, via `npm version X.Y.Z --no-git-tag-version`); the manifest takes it from there.
  2. Write the notes in a new file, `docs/releases/vX.Y.Z.md` (start with `## WebPod X.Y.Z`), then run `tools/rtl.py` on it.
  3. Merge, then push the tag `vX.Y.Z`. `tools/release_notes.sh` (from the brand kit) puts the notes in the shared template.
- In-app updates: handled by the browser stores; none for hand-loaded copies.
- Phase-2 modules: `fixer` (Persian writing fixer: pure functions in `text.ts`, typing hooks through `beforeinput` + `execCommand('insertText')` so site editors and undo keep working, `fix-text` command Alt + Shift + F and editable context menus), `jalali` (Gregorian → Jalali with `Intl` `fa-IR-u-ca-persian`, no library; dates wrapped in `span[data-wp-jalali]` with the original in `title`), `chat` (export, injected on demand; Markdown, Word as HTML `.doc`, PDF through the `ui/print` page and `storage.session`), `usage` (AI usage meter: a content script on claude.ai, chatgpt.com, grok.com and cursor.com calls each site's own usage endpoint with the user's session; DeepSeek and OpenRouter balances are read by the background with the user's key; snapshots in `storage.local` key `usageData`, notices and the 15-minute refresh in `src/background/usage.ts`). The web usage endpoints are unofficial: parsers in `modules/usage/parse.ts` read defensively and are covered by `tests/usage.test.ts`; when a site changes its response, fix the parser and its test.
- Phase-3 additions: `pick` (part picker injected on demand, `selector.ts` builds a stable CSS selector; picked right-to-left parts are saved per host in `pickStore` and applied by the tiny `picked` content script as one stylesheet); text-field helpers shared by `fixer` and `translate` in `src/shared/field.ts` (field translation through `translate:field`); per-site font and size in `fontStore.sites` (`fontFor`), size through the `size-adjust` font descriptor so layouts don't move; screenshot text translation in `translateImage` (`src/background/translate.ts`, the user's Gemini or OpenAI-compatible key).
- Phase-4 additions: translation history (`src/background/history.ts`, key `translateHistory`, only requests with `remember`), the side panel page `ui/sidepanel` (Chrome `side_panel`; the Firefox build turns it into `sidebar_action` and drops the `sidePanel` and `offscreen` permissions), DeepL and the browser's built-in translator (`ui/offscreen`, Chrome's Translator and LanguageDetector APIs; models are prepared from the settings page because a download needs a click), Google Fonts and installed fonts as added fonts in `custom-fonts.ts` (a Google font is stored as its Arabic and Latin parts with their unicode ranges; an installed font is a `local()` source), screenshot PDF (`ui/editor/pdf.ts`, a one-page PDF around the JPEG, no library) and a capture delay. Downloads use `safeFileName` (`src/shared/filename.ts`): Chrome refuses names with ZWNJ and other format characters.
- Dynamic-RTL parity (ideas credited in `NOTICE.md`): `content/rtl.js` runs from `document_start`; "every site" mode (`rtlStore.everywhere`, optional `*://*/*`) registers it for all sites minus the built-in ones (`syncRtlScripts` in the background), where it starts only once Persian or Arabic text appears (`whenText`) and skips pages that are right to left already unless the site is in `customSites`; `offSites` holds sites turned off. The engine flushes once per animation frame within a CPU budget. Text boxes use `unicode-bidi: plaintext` per line. Fonts reach pages as `FontFace` objects built from bytes (`PageFace` in `src/shared/page-face.ts`, background message `font:bytes`); there are no web-accessible resources. The toolbar icon is grey (`public/icons/off-*.png`) on a tab whose RTL script reports it is off.
- Skills (`.claude/skills/`, each with its license): `ui-design` (required), `practical-typography`, `security-best-practices`, `github-actions-templates`, and `ui-ux-pro-max` (from nextlevelbuilder/ui-ux-pro-max-skill, MIT). Look: frosted glass over an aurora of the accent colours, glass cards with a lit gradient edge; no halftone or ASCII textures (the owner's choice) — glass surfaces keep 4.5:1 text contrast and turn solid under "reduce transparency". Layout (modelled on the most-used Chrome extensions): the popup has a brand bar, one large on/off button for the current site (as in uBlock Origin), quick toggle tiles and a bottom tab bar (as in Bitwarden); the settings page has an app bar with horizontal tabs (as in the uBlock and AdBlock dashboards) and cards of rows with a master toggle (`Panel`), site chips, font cards set in their own font, a live preview, segmented controls and Phosphor icons in the bold weight (MIT; only the paths used are generated into `src/ui/icons.ts` by `npm run icons`, names in `tools/icons.mjs`; extension pages only). Use an icon wherever one fits: card headers, setting rows, buttons, tabs. Shortcuts are written with spaced plus signs: `Ctrl + C`, `Alt + Shift + T`. Tokens live in `src/ui/theme.css`: translucent surfaces, one accent gradient (`--accent` to `--accent-2`; YoRHa FM orange (`#B65432` to `#9C3F24`, warm neutrals) by default; green, blue, violet or rose by choice), light, dark or system theme (`uiStore`), no emoji, logical CSS properties.

### Code rules
- **Light first.** Content scripts are plain TypeScript, no framework, no runtime dependencies. Vue is only for extension pages (popup, options, editor). Never load a feature on a page that does not need it.
- **One module per feature** in `src/modules/<name>/`, with its own content-script entry in `CONTENT` in `scripts/build.mjs`. Shared code lives in `src/shared/`.
- **Settings:** one storage key per module via `defineStore` in `src/shared/settings.ts`; pages bind to them with `useStore`. Uploaded fonts live in `storage.local` (`src/shared/custom-fonts.ts`).
- **Messages:** typed request and reply through `call()` / `serve()` in `src/shared/rpc.ts`.
- **Reversible DOM changes.** Everything a module writes to a page carries a `data-wp*` marker and is removed on disable without a reload.
- **Sites:** the built-in RTL sites are in `src/modules/rtl/sites.json` (label, group, match patterns, optional extra block selectors). The manifest takes its matches from there.
- **Licensing.** WebPod is **AGPL-3.0-or-later**, not GPL-3.0: it contains code adapted from Hamsoo (AGPL-3.0). The AGPL is compatible with GPL v3 for combined works, and the same dependency rule applies. Code adapted from another project keeps its notice in `NOTICE.md`. Never copy code without a compatible licence (Tarjomak has none; Awesome Screenshot is proprietary). Bundled fonts keep their OFL notices (`licenses/`, `public/fonts/`).

## YoRHa Software rules (shared by every YoRHa Software project)

This project is made by **YoRHa Software** (designer and owner: Da3m0nZ, https://github.com/da3m0nz). All YoRHa Software projects must look, read and install the same way. The full brand guide and the artwork generator are in the `brand-kit/` folder of https://github.com/da3m0nz/da3m0nz. Follow these rules in every change.

### Brand
- Palette: paper `#F2F1EC` (background), paper-mid `#E8E5DC`, hairline `#D9D6CC`, ink `#1F1E1C` (text), ink-deep `#14140F` (dark background), mute `#6E6D66` (captions), gold `#E0A23B` (the one brand accent), blue `#3B4FD2` (AI, code, build), coral `#E2664C` (errors), moss `#4F8A5B` (success). Gold and coral are never text colours on paper: use gold-deep `#886000` or coral-deep `#B04028` for text.
- Brand artwork (banners, badges, social preview, installer images) uses **only Inter (English) and Vazirmatn (Persian)**, with text converted to outlines. Labels are Inter SemiBold in capitals with wide letter spacing (`DESKTOP  ·  FREE`).
- Never draw or edit brand artwork by hand: regenerate it with `brand-kit/make.py` and copy the output into `.github/brand/` (README artwork) and the installer art folder. Every image has a light and a dark version where GitHub can show either.
- The logo files are `.github/brand/logo-ink.svg` (light backgrounds) and `logo-paper.svg` (dark). Don't recolour, stretch or redraw them.
- The fonts inside the app itself (for example Doran) stay as they are; the owner holds the license for them.

### README layout
Keep this order and these blocks (they come from `brand-kit/readme_parts.py`, so other projects match):
1. Banner (`<picture>` with `banner-dark.svg` / `banner-light.svg`), the three badges, and the link row.
2. English: short intro and screenshot, **Download** (table: Platform | File | Installs to), **Installation notice**, **Features**, **Build from source**, **Builds and releases**, project-specific sections, **Contributors**, **License**.
3. `## فارسی` inside `<div dir="rtl">`: the same content in Persian (دریافت, نکتهٔ نصب, امکانات, …).
4. The footer with the YoRHa Software logo and "Designed by Da3m0nZ · Built with Claude · © YoRHa Software".

**Contributors** always lists Da3m0nZ (Design · Product) and Claude (Engineering). Don't remove the Installation notice: it tells people how to get past the Windows and macOS warnings.

### Installers and releases
- Every installer puts the app in a **YoRHa Software** folder:
  - Windows: `C:\Program Files\YoRHa Software\<App>`, for all users, Start menu folder **YoRHa Software** (all users). The installer asks for administrator rights (UAC) before it copies anything, and starts the app afterwards as the signed-in user, not as administrator.
  - macOS: `/Applications/YoRHa Software/<App>.app`, built as a `.pkg` with `macos-pkg.sh` (shared, keep it identical in every project).
  - Linux: `/opt/yorha-software/<app>`, with a link in `/usr/bin`.
- Installers are in **English**, short and plain: Welcome → Folder → Install → Finish. Publisher is always **YoRHa Software**. Use the installer artwork from the brand kit. Don't add extra pages, options or bundled software.
- Release file names don't change, because download links and in-app updates depend on them: `<App>-Windows-Setup.exe`, `<App>-macOS.pkg`, `<App>-Linux-amd64.deb`, `<App>-Linux-x86_64.AppImage`. Every release also has `SHA256SUMS.txt`.
- The apps are **not code-signed with paid certificates** (the project is free). macOS apps are signed ad hoc (free) so they run on Apple Silicon. Never add a step that needs a paid certificate, and keep the README's Installation notice in line with what the installers really do.
- If an app's install location ever changes, migrate existing installs (remove the old copy, keep settings, shortcuts and "open at login" working), as the current installers do for the old per-user installs. CI installs the previous release first and checks the move.
- Release notes: every version has its own file, `docs/releases/<tag>.md` (for example `docs/releases/v1.4.6.md`). Never reuse or overwrite another version's notes. The release workflow puts them inside the shared template (`.github/RELEASE_TEMPLATE.md`: download table and installation notice), and the **Release notes** workflow updates a published release whenever its file changes.
- Versions follow semantic versioning: `x.y.Z` fixes, `x.Y.0` features, `X.0.0` big changes.

### Design and skills
- Skills: use the skill collection at https://github.com/ckorhonen/claude-skills. **`ui-design` is required**: copy `skills/ui-design` into this project's `.claude/skills/ui-design` (with its MIT `LICENSE`) before building any interface, and follow it for every screen, component, animation and layout in the app. Add any other skill from the collection that the project needs the same way (`.claude/skills/<name>`, license included) and list them under "This project".
- Look and feel: follow the **Apple Human Interface Guidelines**. Aim for clarity, deference to content and depth, with native-feeling controls, an 8-point spacing grid, generous whitespace, rounded corners, translucent (blurred) materials, smooth motion that respects "reduce motion", full light and dark modes, and full accessibility (contrast, keyboard, screen readers).
- Use the YoRHa Software palette above. In new apps, the interface also uses only Inter (English) and Vazirmatn (Persian). Existing apps keep the fonts they ship with.
- App icon: make it in the same style as the YoRHa FM and RoozPod icons, a **macOS Big Sur–style app icon**:
  - a rounded square ("squircle", about 22% corner radius) inside the standard margin of the icon grid;
  - a soft diagonal gradient in one colour family, chosen so no other YoRHa Software app uses it (YoRHa FM is coral to orange, RoozPod is teal to navy, Yorify is lavender to deep violet);
  - one simple, bold symbol of what the app does, in white or a light tint, with gentle depth (a soft shadow, a little glass or inner light);
  - no words, and still readable at 16 px.
- Keep the icon's source as a 1024 px SVG in the repo and export every size the platforms need (`.ico`, `.icns`, PNGs, tray or menu bar icons). Add the icon to `brand-kit/icons/` and `APPS` in `brand-kit/make.py` so the banners and the profile card use it.

### Persian text on GitHub
- GitHub sets each paragraph's direction from its first letter, so a Persian line that starts with a Latin word, a number or Markdown markup shows left to right. Every Persian line in Markdown (README, release notes, any `.md`) starts with a RIGHT-TO-LEFT MARK (U+200F), after the Markdown markers (`## `, `- `, `> `, table cells). Persian sections also sit inside `<div dir="rtl">`.
- Don't type the mark by hand: run `rtl.py` (in `brand-kit/`, and copied into each project) on the files you changed. CI runs `rtl.py --check` and fails if a Persian line is missing it.

### Working on the code
- Every change goes through a pull request. Merge only when CI is green: CI builds every installer and installs and uninstalls it on clean machines.
- Write commit messages and code comments in plain English. The app's interface text is written in plain, short sentences in both English and Persian.
- License: **GNU GPL v3 or later**. Fonts, sounds and data that ship with the app keep their own licenses (see the README and their credit files). Don't add dependencies whose license isn't compatible with GPL v3.
- Community files (`.github/CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue forms, pull request and release templates) are shared by every project: change them in the brand kit and copy them to every project.
