import wasm from './fold.gen';
import { loadWasm } from './load';

/** The Rust fold module (rust/fold): Persian find's text folding, many times faster on big pages. */
interface FoldExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  fold_input(units: number, chunks: number): number;
  fold_lengths(): number;
  fold_run(): number;
  fold_text(): number;
  fold_chunk(): number;
  fold_offset(): number;
}

let exports: FoldExports | null | undefined;
const decoder = typeof TextDecoder === 'undefined' ? null : new TextDecoder('utf-16le');

/** Folded text with a map back to each chunk and offset, or null without WebAssembly. */
export function foldChunksWasm(chunks: readonly string[]): { text: string; chunk: Uint32Array; offset: Uint32Array } | null {
  // Tried once: a page whose policy refuses WebAssembly keeps the TypeScript version.
  if (exports === undefined) exports = loadWasm<FoldExports>(wasm);
  if (!exports || !decoder) return null;
  let units = 0;
  for (const c of chunks) units += c.length;
  const x = exports;
  const textPtr = x.fold_input(units, chunks.length);
  // Views are made after every call that may grow the memory.
  const input = new Uint16Array(x.memory.buffer, textPtr, units);
  const lengths = new Uint32Array(x.memory.buffer, x.fold_lengths(), chunks.length);
  let at = 0;
  chunks.forEach((c, ci) => {
    lengths[ci] = c.length;
    for (let i = 0; i < c.length; i++) input[at++] = c.charCodeAt(i);
  });
  const n = x.fold_run();
  const buf = x.memory.buffer;
  return {
    text: decoder.decode(new Uint16Array(buf, x.fold_text(), n)),
    chunk: new Uint32Array(buf, x.fold_chunk(), n).slice(),
    offset: new Uint32Array(buf, x.fold_offset(), n).slice(),
  };
}
