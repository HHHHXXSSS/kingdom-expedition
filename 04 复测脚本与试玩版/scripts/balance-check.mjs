// Run from the project root: node scripts/balance-check.mjs [seedCount]
import { start, ROCK_RADIUS, PARRY_RADIUS } from './simulation.mjs';

const seeds = Number(process.argv[2] ?? 30);
if (!Number.isSafeInteger(seeds) || seeds < 1) throw Error('seedCount must be a positive integer');
const sizes = [{ width: 390, height: 844 }, { width: 1280, height: 720 }];
const tactics = ['guard', 'volley', 'nova'];
const modes = ['idle', 'flags', 'active', 'aim', 'dodge'];
const priority = {
  mul: 6, add: 5, elite: 4, split: 3.8, rally: 3.6, pierce: 3.4, rate: 3,
  charge: 2.8, frost: 2.6, aegis: 2.4, shield: 2, gold: 1,
};

function target(g, mode) {
  if (mode === 'dodge') {
    const strike = g.boss?.strike;
    if (strike && strike.t >= 0.2 && strike.t < strike.dur) {
      const { left, right } = g.movementBounds();
      return (Math.max(left, g.cx + g.k * strike.safeLeft) + Math.min(right, g.cx + g.k * strike.safeRight)) / 2;
    }
  }
  if (mode !== 'flags') {
    const rock = g.boss?.rocks.find(r => !r.landed && r.t >= 0.2);
    if (rock) {
      const offset = (ROCK_RADIUS + PARRY_RADIUS) / 2 * g.k;
      return rock.targetX + (rock.targetX > g.cx ? -offset : offset);
    }
  }
  // Only make a choice after banners appear, and finish crossing that row first.
  const flags = g.gates.filter(f => !f.passed && f.y >= 120 * g.k);
  const rank = f => f.effect.good ? (priority[f.effect.kind] ?? 0) : -1;
  const flag = flags.sort((a, b) => b.y - a.y || rank(b) - rank(a) || b.effect.value - a.effect.value)[0];
  if (mode === 'active' || mode === 'flags' || (flag && flag.y >= g.armyY - 0.6 * g.laneSpeed)) return flag?.x;
  // Keep "active" as the original comparison. This player also lines up shots
  // between banners and returns to the boss after dodging.
  if (g.boss) return g.boss.x;
  const front = g.squads.filter(s => !s.dead && s.y > 0).sort((a, b) => b.y - a.y)[0];
  return front?.x ?? flag?.x;
}

function simulate(size, tactic, seed, mode) {
  const g = start(tactic, seed, size);
  const dt = 16;
  let held = false, alive = 0, still = 0, peak = 0, casts = 0, kills20 = 0;
  for (let ms = 0; ms < 70000 && g.phase !== 'over' && g.phase !== 'reward'; ms += dt) {
    const playing = g.phase === 'playing' && !g.boss?.dead;
    if (playing && mode !== 'idle' && ms % 160 === 0) {
      const x = target(g, mode);
      if (x != null) {
        g.firePointer(held ? 'pointermove' : 'pointerdown', 1, x);
        held = true;
      }
      if (mode !== 'flags' && g.skillCharge >= 1 &&
          (g.boss ? g.boss.y >= g.bossY : g.squads.some(s => !s.dead && s.y > 0)) &&
          g.castSkill()) casts++;
    }
    const prev = g.armyX;
    g.step(dt);
    if (playing) {
      alive += dt;
      if (Math.abs(g.armyX - prev) < g.k * 0.1) still += dt;
    }
    if (ms + dt <= 20000) kills20 = g.kills;
    let visible = 0;
    for (const s of g.squads) {
      if (!s.dead && s.hp > 0 && s.y > 0 && s.y <= g.h) visible += s.count;
    }
    peak = Math.max(peak, visible);
  }
  return {
    reach: Number(g.distance >= 450 || g.bossIndex > 0), win: Number(g.bosses > 0),
    kills20, kills: g.kills, peak, alive: alive / 1000, still: still / 1000,
    army: g.army, melee: g.meleeAttacks, parry: g.parries, casts, flags: g.gatesPassed,
    timeout: Number(!['reward', 'over'].includes(g.phase)),
  };
}

function summary(runs) {
  function mean(name, scale = 1, sample = runs) {
    if (!sample.length) return '-';
    return +(scale * sample.reduce((sum, row) => sum + row[name], 0) / sample.length).toFixed(2);
  }
  return {
    n: runs.length, '450%': mean('reach', 100), 'win%': mean('win', 100),
    kills20: mean('kills20'), kills: mean('kills'), peak: mean('peak'),
    max: runs.reduce((max, run) => Math.max(max, run.peak), 0),
    aliveS: mean('alive'), stillS: mean('still'), army: mean('army'),
    winArmy: mean('army', 1, runs.filter(run => run.win)), melee: mean('melee'),
    parry: mean('parry'), casts: mean('casts'), flags: mean('flags'), 'timeout%': mean('timeout', 100),
  };
}

const detail = {}, totals = {};
for (const mode of modes) {
  const combined = [];
  for (const size of sizes) for (const tactic of tactics) {
    const runs = Array.from({ length: seeds }, (_, i) => simulate(size, tactic, i + 1, mode));
    detail[[size.width + 'x' + size.height, tactic, mode].join(' ')] = summary(runs);
    for (const run of runs) combined.push(run);
  }
  totals[mode] = summary(combined);
}
console.table(detail);
console.table(totals);
