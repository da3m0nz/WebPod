/**
 * Decorative art for the extension pages, drawn once and cached: a halftone
 * dot screen, used as a CSS mask so it takes any colour or gradient. Cheap
 * enough to make on every popup open (a few thousand dots).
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
