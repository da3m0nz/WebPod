/**
 * Starts one of WebPod's Rust modules (rust/, embedded by scripts/wasm.mjs)
 * synchronously, so callers keep plain synchronous functions. Returns null
 * when WebAssembly is not allowed (a strict page policy, an old browser);
 * every caller then uses its TypeScript version, which gives the same
 * results (tests/wasm.test.ts checks this).
 */
export function loadWasm<T extends WebAssembly.Exports>(base64: string): T | null {
  try {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports as T;
  } catch {
    return null;
  }
}
