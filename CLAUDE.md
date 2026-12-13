# WebPod — working rules

- **Light first.** Content scripts are plain TypeScript, no framework, no runtime deps.
  Vue is only for extension pages (popup, options). Never load a feature on a page
  that does not need it.
- **One module per feature** in `src/modules/<name>/`, with its own content-script
  entry registered in `CONTENT` in `scripts/build.mjs`. Shared code lives in `src/shared/`.
- **Settings:** one storage key per module, typed defaults plus a `normalize` function.
- **Reversible DOM changes.** Everything a module writes to a page carries a `data-wp*`
  marker and is removed on disable without a reload.
- **Licensing.** The project is AGPL-3.0-or-later. Code adapted from another project
  must keep its notice in `NOTICE.md`. Never copy code without a compatible licence
  (Tarjomak has none; Awesome Screenshot is proprietary).
- **Checks:** `npm run check` (typecheck, tests, build) must pass before committing.
