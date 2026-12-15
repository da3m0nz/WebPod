# Building WebPod from source

These steps rebuild the exact packages that are published to the browser stores.

Requirements: Node.js 22 (any 20+ works) and npm, and Rust (stable, from https://rustup.rs) with the WebAssembly target, on Linux, macOS or Windows:

```bash
rustup target add wasm32-unknown-unknown
```

```bash
npm ci
npm run zip
```

The packages are written to `release/`:

- `WebPod-Firefox.zip`: the Firefox add-on (Firefox Add-ons).
- `WebPod-Chrome.zip`: Chrome, Edge, Brave and Opera.

The build (`scripts/build.mjs`) uses Vite to bundle the TypeScript and Vue sources in `src/` with the packages pinned in `package-lock.json`. Before that, `scripts/wasm.mjs` compiles the Rust crates in `rust/` (Persian find's text folding and the calendar engine) to WebAssembly with Cargo and embeds each module, as base64, in a generated file `src/shared/wasm/<name>.gen.ts`. No other code is generated at build time. Icons in `src/ui/icons.ts` come from `@phosphor-icons/core` through `npm run icons`, and the result is committed.

Third-party code in the packages: Vue (MIT), Mozilla Readability (Apache-2.0), Phosphor Icons (MIT), tesseract.js (Apache-2.0) and uqr (MIT). The Rust crates use no third-party crates. Fonts and adapted code are listed in `NOTICE.md`.
