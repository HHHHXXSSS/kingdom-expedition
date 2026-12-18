import { drawUnitSprite } from './characters';
import { easeOutCubic, hash, type Ctx } from './ink';
import type { EnemyKind } from './types';

type Timed = { age: number; life: number; x: number; y: number };
type Toss = Timed & {
  kind: EnemyKind; height: number; dx: number; lift: number; spin: number; frame: number;
};
type Blast = Timed & { radius: number; color: string };

// Compact in place. All trajectories are functions of age, including after a time skip.
function advance<T extends Timed>(items: T[], dt: number) {
  let n = 0;
  for (const item of items) {
    item.age += dt;
    if (item.age < item.life) items[n++] = item;
  }
  items.length = n;
}

function glint(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r * 1.4);
  c.quadraticCurveTo(x + r * .13, y - r * .13, x + r, y);
  c.quadraticCurveTo(x + r * .13, y + r * .13, x, y + r * 1.4);
  c.quadraticCurveTo(x - r * .13, y + r * .13, x - r, y);
  c.quadraticCurveTo(x - r * .13, y - r * .13, x, y - r * 1.4);
  c.closePath();
  c.fillStyle = '#fffde0';
  c.fill();
  c.stroke();
}

function altitude(f: Toss, t: number) {
  return f.y - 4 * f.lift * t * (1 - t) + f.height * .35 * t;
}

function drawToss(c: Ctx, f: Toss, reduced: boolean) {
  const t = f.age / f.life;
  c.save();
  c.globalAlpha *= .9 * Math.min(1, (1 - t) * 1.6);
  c.strokeStyle = '#ffa42b';
  c.lineWidth = f.height * .04;
  if (reduced) {
    glint(c, f.x, f.y, f.height * .15);
  } else {
    const x = f.x + f.dx * t;
    const y = altitude(f, t);
    const trail = Math.max(0, t - .32);
    const tx = f.x + f.dx * trail;
    const ty = altitude(f, trail);
    c.beginPath();
    c.moveTo(tx, ty);
    c.quadraticCurveTo(x, ty, x, y);
    c.quadraticCurveTo(x - f.dx * .08, ty, tx, ty);
    c.fillStyle = '#ffe99b';
    c.fill();
    glint(c, tx, ty, f.height * .14 * (1 - t * .4));
    const size = f.height * (1 - .57 * t);
    c.translate(x, y);
    c.rotate(f.spin * (.1 + t));
    drawUnitSprite(c, f.kind, f.frame, 0, size * .5, size, f.dx < 0);
  }
  c.restore();
}

function drawBlast(c: Ctx, b: Blast, reduced: boolean) {
  const t = b.age / b.life;
  const r = b.radius * (reduced ? .65 : .11 + .89 * easeOutCubic(t));
  c.save();
  c.translate(b.x, b.y);
  c.globalAlpha *= (1 - t * t) * (reduced ? .6 : .95);
  c.strokeStyle = b.color;
  c.lineJoin = 'round';
  c.lineWidth = r * .037;
  c.save();
  c.scale(1, .54);
  c.rotate(reduced ? 0 : .55 * t);
  // Paired ink crescents leave the centre clear for the next wave.
  for (let i = 0; i < 2; ++i) {
    c.rotate(Math.PI);
    c.beginPath();
    c.arc(0, 0, r, .13, 2.76);
    c.bezierCurveTo(-.38 * r, 1.06 * r, .56 * r, 1.36 * r, Math.cos(.13) * r, Math.sin(.13) * r);
    c.fillStyle = '#ffffda';
    c.fill();
    c.stroke();
  }
  c.restore();
  if (!reduced && t < .6) {
    const size = b.radius * (.47 - t * .75);
    c.fillStyle = '#fff59b';
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * i / 8 + .23;
      const len = size * (i % 2 ? .28 : i % 4 ? .78 : 1.1);
      c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    }
    c.closePath();
    c.stroke();
    c.fill();
  }
  c.lineWidth = r * .016;
  glint(c, -.82 * r, -.32 * r, r * .09);
  glint(c, .68 * r, .37 * r, r * .065);
  glint(c, .37 * r, -.51 * r, r * .105);
  c.restore();
}

export class HordeFx {
  private tosses: Toss[] = [];
  private blasts: Blast[] = [];
  private serial = 0;

  clear() {
    this.tosses.length = this.blasts.length = this.serial = 0;
  }

  defeat(kind: EnemyKind, x: number, y: number, count: number, k: number) {
    const height = (kind === 'orc' ? 53 : kind === 'goblin' ? 40 : 43) * k;
    const n = Math.min(count, 4);
    for (let i = 0; i < n; ++i) {
      const seed = ++this.serial * 7;
      const fan = n === 1 ? hash(seed) * 2 - 1 : 2 * i / (n - 1) - 1;
      const side = fan === 0 ? (hash(seed) > .5 ? 1 : -1) : Math.sign(fan);
      this.tosses.push({
        kind, height, age: 0, life: .31 + hash(seed + 1) * .13,
        x: x + fan * height * .6, y: y - height * (.35 + .25 * hash(seed + 2)),
        dx: (fan * 82 + side * 29) * k,
        lift: (42 + hash(seed + 3) * 32 + (1 - Math.abs(fan)) * 23) * k,
        spin: side * (1.4 + hash(seed + 4) * 1.8),
        frame: 1 + (this.serial % 2),
      });
    }
    if (this.tosses.length > 14) this.tosses.splice(0, this.tosses.length - 14);
  }

  blast(x: number, y: number, radius: number, color: string) {
    if (this.blasts.length >= 5) this.blasts.shift();
    this.blasts.push({ x, y, radius, color, age: 0, life: .28 });
  }

  update(dt: number) {
    advance(this.tosses, dt);
    advance(this.blasts, dt);
  }

  draw(c: Ctx, reducedMotion: boolean) {
    for (const b of this.blasts) drawBlast(c, b, reducedMotion);
    for (const f of this.tosses) drawToss(c, f, reducedMotion);
  }
}
