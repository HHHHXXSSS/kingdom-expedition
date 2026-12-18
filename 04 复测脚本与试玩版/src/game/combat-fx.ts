import { clamp, hash, lerp, type Ctx } from './ink';
import { PARRY_RADIUS, ROCK_RADIUS, SKILLS, type Tactic } from './legion';
import { inSafeLane } from './boss-attacks';
import type { BossRock, BossStrike } from './types';

const TAU = Math.PI * 2;

function flare(c: Ctx, x: number, y: number, r: number, tint: string) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, tint);
  gradient.addColorStop(1, tint + '00');
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function star(c: Ctx, x: number, y: number, size: number) {
  c.beginPath();
  c.moveTo(x, y - size * 1.6);
  c.quadraticCurveTo(x + size * 0.1, y, x + size, y);
  c.quadraticCurveTo(x + size * 0.1, y, x, y + size * 1.6);
  c.quadraticCurveTo(x - size * 0.1, y, x - size, y);
  c.quadraticCurveTo(x - size * 0.1, y, x, y - size * 1.6);
  c.fill();
}

// Tapered brush stroke. Coordinates are normalized to one 450-unit road.
function crescent(c: Ctx, width: number, color: string) {
  c.beginPath();
  c.moveTo(-width, 22);
  c.quadraticCurveTo(-width * 0.16, -63, width, 16);
  c.quadraticCurveTo(0, -32, -width, 22);
  c.fillStyle = color;
  c.fill();
}

export function drawCounter(c: Ctx, x: number, y: number, width: number, k: number, cd: number, delay = 1.2) {
  const age = (delay - cd) / 0.44;
  if (age > 1) return;
  c.save();
  c.translate(x, y - (58 + 57 * age) * k);
  c.scale(k, k);
  c.rotate(0.3 - age * 0.55);
  c.globalAlpha = Math.min(1, (1 - age) * 2);
  const radius = Math.max(70, width / k * 0.66);
  crescent(c, radius, '#ed9434');
  c.translate(0, -5);
  crescent(c, radius * 0.98, '#fff69e');
  c.translate(0, -4);
  crescent(c, radius * 0.91, '#ffffff');
  star(c, radius * (age - 0.5), -18, 16);
  c.restore();
}

function drawGuard(c: Ctx, age: number, height: number) {
  if (age < 0.64) {
    c.save();
    c.translate(0, -height * age * 1.75);
    c.globalAlpha *= clamp(1.8 - age * 3, 0, 1);
    for (let j = 0; j < 3; j++) {
      crescent(c, 255 - j * 16, ['#ca8c25', '#ffdb52', '#fffbd6'][j]);
      c.translate(0, -10);
    }
    c.restore();
  }
  // Stained-glass shield wall and white flashes along its rim.
  const dome = c.createLinearGradient(0, -135, 0, 25);
  dome.addColorStop(0, '#fffcb389');
  dome.addColorStop(0.65, '#ffe37409');
  dome.addColorStop(1, '#ffad3544');
  c.beginPath();
  c.ellipse(0, 14, 158, 148, 0, Math.PI, TAU);
  c.ellipse(0, 14, 158, 44, 0, 0, Math.PI);
  c.fillStyle = dome;
  c.fill();
  c.strokeStyle = '#ffc044';
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = '#ffffba';
  c.lineWidth = 2.4;
  c.stroke();
  c.fillStyle = '#ffffdf';
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI + (age * 0.9 + i * Math.PI / 5) % Math.PI;
    star(c, Math.cos(angle) * 158, 14 + Math.sin(angle) * 148, 5 + 5 * Math.sin(age * 9 + i));
  }
}

function drawRain(c: Ctx, age: number, height: number) {
  const t = age % 0.8;
  for (let i = 0; i < 24; i++) {
    const phase = (t - hash(i + 1) * 0.26) / 0.47;
    if (phase < 0 || phase > 1) continue;
    const x = (hash(i + 4) - 0.5) * 410;
    const y = height * (0.22 + 0.51 * hash(i * 9));
    c.save();
    c.translate(x + 140 * (1 - phase), y - (1 - phase) * height * 0.72);
    c.rotate(0.27);
    const trail = c.createLinearGradient(0, -120, 0, 0);
    trail.addColorStop(0, '#00f9c100');
    trail.addColorStop(1, '#3effbd');
    c.fillStyle = trail;
    c.fillRect(-3.5, -120, 7, 120);
    c.fillStyle = '#fffeed';
    c.beginPath();
    c.moveTo(0, 13);
    c.lineTo(-6, -5);
    c.lineTo(-2, -3);
    c.lineTo(0, -92);
    c.lineTo(2, -3);
    c.lineTo(6, -5);
    c.closePath();
    c.fill();
    if (phase > 0.82) star(c, 0, 0, 12);
    c.restore();
  }
}

function drawNova(c: Ctx, age: number, height: number) {
  const progress = Math.min(age / 0.48, 1);
  const after = clamp((age - 0.48) / 0.62, 0, 1);
  const y = height * 0.39;
  c.save();
  c.translate(0, y);
  c.scale(1, 0.54);
  c.rotate(age * 1.8);
  c.lineWidth = 2;
  c.strokeStyle = '#ffeeff';
  for (const r of [111, 134]) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
  }
  c.fillStyle = '#f7e0ff';
  for (let i = 0; i < 10; i++) {
    c.rotate(TAU / 10);
    star(c, 0, 121, 9);
  }
  c.restore();
  if (progress < 1) {
    c.save();
    c.translate(128 * (progress - 1), y * progress ** 2);
    c.rotate(-0.3);
    const tail = c.createLinearGradient(0, -270, 0, 0);
    tail.addColorStop(0, '#9236ab00');
    tail.addColorStop(0.68, '#c84dff');
    tail.addColorStop(1, '#fff7dd');
    c.fillStyle = tail;
    c.beginPath();
    c.moveTo(-28, 0);
    c.lineTo(0, -270);
    c.lineTo(28, 0);
    c.arc(0, 0, 28, 0, Math.PI);
    c.fill();
    flare(c, 0, 0, 85, '#f4b2ff');
    c.fillStyle = '#fffaac';
    star(c, 0, 0, 28);
    c.restore();
  } else {
    c.globalAlpha *= 1 - after;
    flare(c, 0, y, 180, '#ffdaff');
    c.strokeStyle = '#ca6bff';
    c.lineWidth = 28;
    c.beginPath();
    c.arc(0, y, 45 + 285 * Math.sqrt(after), 0, TAU);
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = '#fff5ff';
    c.stroke();
  }
}

export function drawSkill(c: Ctx, tactic: Tactic, left: number, cx: number, x: number, y: number, h: number, k: number) {
  if (left <= 0) return;
  const age = SKILLS[tactic].duration - left;
  c.save();
  c.globalAlpha = Math.min(1, left * 3);
  c.translate(cx, 0);
  c.scale(k, k);
  if (tactic === 'guard') {
    c.translate((x - cx) / k, y / k);
    drawGuard(c, age, h / k);
  } else if (tactic === 'volley') drawRain(c, age, h / k);
  else drawNova(c, age, h / k);
  c.restore();
}

// Use the same world coordinates as the collision check, including when the
// formation is so close to the road edge that only one side can be reached.
function drawGuide(c: Ctx, center: number, left: number, right: number, ready: boolean, parry: boolean, danger: boolean, strike?: BossStrike) {
  c.save();
  c.translate(0, 68);
  c.lineJoin = 'round';
  const band = (start: number, end: number, fill: string, label: string) => {
    const a = Math.max(left, start), b = Math.min(right, end);
    if (b <= a) return;
    c.beginPath();
    c.roundRect(a, -10, b - a, 20, 5);
    c.strokeStyle = '#382338';
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
    c.fillStyle = '#ffffff62';
    c.fillRect(a + 2, -8, Math.max(0, b - a - 4), 3);
    if (b - a < 22) return;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 17px "ZCOOL KuaiLe", sans-serif';
    c.fillStyle = label === '反' ? '#6f381a' : '#fffbe6';
    c.fillText(label, (a + b) / 2, 1);
  };
  const red = danger ? '#e64432' : '#994138';
  if (strike) {
    band(left, strike.safeLeft, red, '!');
    band(strike.safeLeft, strike.safeRight, '#168565', '避');
    band(strike.safeRight, right, red, '!');
  } else {
    if (ready) {
      band(-PARRY_RADIUS, -ROCK_RADIUS, '#ffcf39', '反');
      band(ROCK_RADIUS, PARRY_RADIUS, '#ffcf39', '反');
    }
    band(-ROCK_RADIUS, ROCK_RADIUS, red, '!');
  }
  c.translate(center, -23);
  if (parry) flare(c, 0, 0, 40, '#ffed70');
  c.beginPath();
  c.moveTo(0, 11);
  c.bezierCurveTo(-10, 6, -12, 1, -12, -11);
  c.lineTo(0, -15);
  c.lineTo(12, -11);
  c.bezierCurveTo(12, 1, 10, 6, 0, 11);
  c.closePath();
  c.lineWidth = 6;
  c.strokeStyle = '#30223a';
  c.stroke();
  c.fillStyle = parry ? '#fca31a' : strike && inSafeLane(strike, center) ? '#13bb89' : '#186bc2';
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = '#fff6c1';
  c.stroke();
  c.fillStyle = '#ffffe8';
  star(c, 0, -3, 5.2);
  c.restore();
}

export function drawHazard(c: Ctx, rock: BossRock, armyX: number, k: number, frozen: boolean, immune: boolean,
  parry: boolean, ready: boolean, bounds: { left: number; right: number }) {
  if (rock.landed) return;
  const t = clamp(rock.t / rock.dur, 0, 1);
  const danger = Math.abs(armyX - rock.tx) < ROCK_RADIUS * k && !immune;
  const color = frozen ? '#9959ea' : danger ? '#eb3319' : parry ? '#ffbc18' : '#219e86';
  c.save();
  c.translate(rock.tx, rock.ty);
  c.scale(k, k);
  const stripe = c.createLinearGradient(0, -170, 0, 80);
  stripe.addColorStop(0, color + '00');
  stripe.addColorStop(0.6, color + (danger ? '6f' : '30'));
  stripe.addColorStop(1, color + '00');
  c.fillStyle = stripe;
  c.fillRect(-ROCK_RADIUS, -170, ROCK_RADIUS * 2, 250);
  c.lineWidth = 4;
  c.strokeStyle = color;
  c.beginPath();
  c.ellipse(0, 0, ROCK_RADIUS, 30, 0, 0, TAU);
  c.stroke();
  c.strokeStyle = '#fff7c9';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(0, 0, 60 * (1 - t), 28 * (1 - t), 0, 0, TAU);
  c.stroke();
  drawGuide(c, (armyX - rock.tx) / k, (bounds.left - rock.tx) / k, (bounds.right - rock.tx) / k, ready, parry, danger);
  c.restore();

  const x = lerp(rock.sx, rock.tx, t);
  const y = lerp(rock.sy, rock.ty, t) - Math.sin(t * Math.PI) * 138 * k;
  drawRock(c, x, y, k, t, color);
}

export function drawStrike(c: Ctx, s: BossStrike, cx: number, armyX: number, y: number, k: number,
  frozen: boolean, immune: boolean, bounds: { left: number; right: number }) {
  const center = (armyX - cx) / k;
  const safe = inSafeLane(s, center);
  const spikes = s.kind === 'spikes';
  const t = Math.min(1, s.t / s.dur);
  const after = Math.max(0, (s.t - s.dur) / 0.3);
  const height = y * 0.31 / k;
  c.save();
  c.translate(cx, y);
  c.scale(k, k);
  c.globalAlpha = 1 - after;
  c.lineJoin = 'round';
  const warn = frozen ? '#a66aff' : '#ff4029';
  const wash = c.createLinearGradient(0, -height, 0, 52);
  wash.addColorStop(0, warn + '00');
  wash.addColorStop(0.64, warn + '61');
  wash.addColorStop(1, warn + '22');
  for (const [left, right] of [[-225, s.safeLeft], [s.safeRight, 225]]) {
    if (right <= left) continue;
    c.fillStyle = wash;
    c.fillRect(left, -height, right - left, height + 52);
    // The front reaches the legion at impact, then breaks into stone shards.
    const edge = -height * (1 - t);
    const n = Math.round((right - left) / (spikes ? 29 : 45));
    const step = (right - left) / n;
    c.beginPath();
    c.moveTo(left, edge);
    for (let i = 0; i < n; i++) {
      const rise = (spikes ? 17 : 6) + (t === 1 ? 40 + hash(i) * 50 : 0);
      c.lineTo(left + (i + 0.6) * step, edge - rise);
      c.lineTo(left + (i + 1) * step, edge);
    }
    c.lineTo(right, edge + 5);
    c.lineTo(left, edge + 5);
    c.closePath();
    c.fillStyle = t === 1 ? '#80344c' : warn;
    c.fill();
    c.strokeStyle = '#ffe398';
    c.lineWidth = 2.5;
    c.stroke();
  }
  if (t < 1) {
    c.fillStyle = safe ? '#23eb9c33' : '#23eb9c19';
    c.fillRect(s.safeLeft, -height, s.safeRight - s.safeLeft, height + 52);
    c.strokeStyle = '#80ffd7';
    c.lineWidth = 4;
    for (const x of [s.safeLeft, s.safeRight]) {
      c.beginPath();
      c.moveTo(x, -height);
      c.lineTo(x, 51);
      c.stroke();
    }
    drawGuide(c, center, (bounds.left - cx) / k, (bounds.right - cx) / k, false, false, !safe && !immune, s);
    const cue = frozen ? '已冻结' : immune ? '免伤中' : safe ? '保持位置' :
      spikes ? '回到中路' : center < s.safeLeft ? '向右躲' : '向左躲';
    c.translate(0, -height);
    c.scale(Math.max(1, 0.7 / k), Math.max(1, 0.7 / k));
    c.fillStyle = '#261932f2';
    c.strokeStyle = safe || immune ? '#80ffd7' : '#ffb672';
    c.lineWidth = 2.5;
    c.beginPath();
    c.roundRect(-112, -21, 224, 42, 11);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff3d5';
    c.font = 'bold 20px "ZCOOL KuaiLe", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText((spikes ? '双翼地刺' : s.kind === 'sand' ? '流沙陷阱' : '裂地重击') + ' · ' + cue, 0, -2);
    c.fillStyle = frozen ? '#c9a3ff' : safe || immune ? '#80ffd7' : '#ff935a';
    c.fillRect(-99, 12, 198 * (1 - t), 4);
  }
  c.restore();
}

export function drawRock(c: Ctx, x: number, y: number, k: number, t: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.rotate(t * 9);
  flare(c, 0, 0, 35, color);
  c.beginPath();
  for (let j = 0; j < 8; j++) {
    const radius = 12 + hash(j) * 6;
    c.lineTo(Math.cos(j * TAU / 8) * radius, Math.sin(j * TAU / 8) * radius);
  }
  c.closePath();
  c.fillStyle = '#564559';
  c.fill();
  c.strokeStyle = '#321f33';
  c.lineWidth = 2.5;
  c.stroke();
  c.strokeStyle = '#e0bac2';
  c.beginPath();
  c.moveTo(-12, -3);
  c.lineTo(-8, -10);
  c.lineTo(0, -11);
  c.stroke();
  c.restore();
}
