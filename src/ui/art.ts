/**
 * Decorative art for the extension pages, drawn once and cached:
 * a halftone dot screen (used as a CSS mask, so it takes any colour or
 * gradient) and a field of ASCII characters. Both are cheap enough to make on
 * every popup open (a few thousand dots, a few hundred characters).
 */

type Falloff = (x: number, y: number) => number; // 0..1 → dot size 0..1

const cache = new Map<string, string>();

/** A halftone screen as a data URL: dots on a grid, sized by `falloff`. */
export function halftone(key: string, width: number, height: number, cell: number, falloff: Falloff): string {
  key = `dots:${key}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.fillStyle = '#000';
  for (let row = 0, y = cell / 2; y < height; row++, y += cell * 0.866) {
    // Rows are offset by half a cell, as in printed halftone.
    for (let x = (row % 2 ? cell : cell / 2); x < width; x += cell) {
      const r = (cell / 2) * Math.min(1, Math.max(0, falloff(x / width, y / height)));
      if (r < 0.35) continue;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  const url = `url(${canvas.toDataURL('image/png')})`;
  cache.set(key, url);
  return url;
}

/** Dot size for a glow around a point (cx, cy), fading out by `reach`. */
export const glowFrom =
  (cx: number, cy: number, reach: number, aspect = 1): Falloff =>
  (x, y) => {
    const d = Math.hypot((x - cx) * aspect, y - cy) / reach;
    return 1 - d * d;
  };

const RAMP = ' .·:-=+*#%@';

/** A block of ASCII "light": characters get denser toward the falloff peak, with a gentle wave. */
export function asciiField(key: string, cols: number, rows: number, falloff: Falloff): string {
  key = `ascii:${key}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const x = c / (cols - 1);
      const y = r / (rows - 1);
      const wave = 0.12 * Math.sin(x * 9 + y * 5) + 0.08 * Math.sin(x * 23 - y * 11);
      const v = Math.min(0.999, Math.max(0, falloff(x, y) + wave));
      line += RAMP[Math.floor(v * RAMP.length)];
    }
    lines.push(line);
  }
  const text = lines.join('\n');
  cache.set(key, text);
  return text;
}
