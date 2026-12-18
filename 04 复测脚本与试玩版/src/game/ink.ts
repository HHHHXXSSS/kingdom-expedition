export const INK = '#2e2419';
export const PAPER = '#f6e8c8';

export type Ctx = CanvasRenderingContext2D;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function ellipsePath(p: Ctx | Path2D, cx: number, cy: number, rx: number, ry: number, rot = 0) {
  const path = p as Ctx;
  path.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx);
  path.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
}

export function circlePath(p: Ctx, cx: number, cy: number, r: number) {
  p.moveTo(cx + r, cy);
  p.arc(cx, cy, r, 0, Math.PI * 2);
}

export function roundRectPath(p: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  p.moveTo(x + rr, y);
  p.lineTo(x + w - rr, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rr);
  p.lineTo(x + w, y + h - rr);
  p.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  p.lineTo(x + rr, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rr);
  p.lineTo(x, y + rr);
  p.quadraticCurveTo(x, y, x + rr, y);
}

export function polyPath(p: Ctx, pts: number[][], close = true) {
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
}

/** Fill and ink-stroke a path. */
export function shape(
  ctx: Ctx,
  path: (p: Ctx) => void,
  fill: string | CanvasGradient,
  lw = 2.4,
  stroke: string = INK,
) {
  ctx.beginPath();
  path(ctx);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function stroke(ctx: Ctx, path: (p: Ctx) => void, color: string, lw = 2.4, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  path(ctx);
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

export function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, lw = 2.4, alpha = 1) {
  stroke(
    ctx,
    (p) => {
      p.moveTo(x1, y1);
      p.lineTo(x2, y2);
    },
    color,
    lw,
    alpha,
  );
}

/** Linear watercolour wash between two colours. */
export function wash(ctx: Ctx, y1: number, y2: number, c1: string, c2: string, x = 0, w = 120): CanvasGradient {
  const g = ctx.createLinearGradient(x, y1, x + w * 0.15, y2);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  return g;
}

export function makeCanvas(w: number, h: number, ratio = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * ratio);
  c.height = Math.ceil(h * ratio);
  return c;
}

/** Organic closed blob used for hills, foliage, paper shapes. */
export function blob(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  wobble = 0.12,
  points = 16,
) {
  const rnd = mulberry32(seed);
  const pts: number[][] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const k = 1 + (rnd() - 0.5) * wobble * 2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  ctx.moveTo((pts[0][0] + pts[points - 1][0]) / 2, (pts[0][1] + pts[points - 1][1]) / 2);
  for (let i = 0; i < points; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % points];
    ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2);
  }
  ctx.closePath();
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}
