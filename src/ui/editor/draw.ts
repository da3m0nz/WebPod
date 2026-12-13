/** Vector annotations over a screenshot, rendered onto a canvas. Pure drawing code. */

export type Tool = 'pen' | 'line' | 'arrow' | 'rect' | 'text' | 'blur' | 'crop';

export interface Point {
  x: number;
  y: number;
}

export type Shape =
  | { kind: 'pen'; points: Point[]; color: string; size: number }
  | { kind: 'line' | 'arrow' | 'rect'; a: Point; b: Point; color: string; size: number }
  | { kind: 'text'; at: Point; text: string; color: string; size: number }
  | { kind: 'blur'; a: Point; b: Point };

export const TEXT_FONT = 'WebPod Editor';

export function box(a: Point, b: Point) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** Pixelate a region of what is already drawn (base plus earlier shapes). */
function pixelate(ctx: CanvasRenderingContext2D, a: Point, b: Point): void {
  const r = box(a, b);
  if (r.w < 2 || r.h < 2) return;
  const block = Math.max(6, Math.round(Math.min(r.w, r.h) / 12));
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(r.w / block));
  small.height = Math.max(1, Math.round(r.h / block));
  const s = small.getContext('2d')!;
  s.drawImage(ctx.canvas, r.x, r.y, r.w, r.h, 0, 0, small.width, small.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, small.width, small.height, r.x, r.y, r.w, r.h);
  ctx.restore();
}

function arrowHead(ctx: CanvasRenderingContext2D, a: Point, b: Point, size: number): void {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.max(12, size * 4);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(b.x - len * Math.cos(angle - Math.PI / 7), b.y - len * Math.sin(angle - Math.PI / 7));
  ctx.lineTo(b.x - len * Math.cos(angle + Math.PI / 7), b.y - len * Math.sin(angle + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
}

export function drawShape(ctx: CanvasRenderingContext2D, s: Shape): void {
  if (s.kind === 'blur') return pixelate(ctx, s.a, s.b);
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = s.color;
  ctx.lineWidth = s.size;
  ctx.lineCap = ctx.lineJoin = 'round';
  switch (s.kind) {
    case 'pen':
      ctx.beginPath();
      s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      break;
    case 'line':
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
      if (s.kind === 'arrow') arrowHead(ctx, s.a, s.b, s.size);
      break;
    case 'rect': {
      const r = box(s.a, s.b);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      break;
    }
    case 'text': {
      const px = s.size * 6;
      ctx.font = `500 ${px}px "${TEXT_FONT}", Tahoma, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.direction = /[؀-ۿ]/.test(s.text) ? 'rtl' : 'ltr';
      ctx.textAlign = 'left';
      s.text.split('\n').forEach((line, i) => {
        const w = ctx.measureText(line).width;
        ctx.fillText(line, ctx.direction === 'rtl' ? s.at.x + w : s.at.x, s.at.y + i * px * 1.4);
      });
      break;
    }
  }
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, base: CanvasImageSource, shapes: readonly Shape[]): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(base, 0, 0);
  for (const s of shapes) drawShape(ctx, s);
}
