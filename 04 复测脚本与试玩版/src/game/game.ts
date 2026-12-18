import { CFG } from './config';
import { KINGS, kingById } from './kings';
import { HordeFx } from './horde-fx';
import { RELICS, type Relic } from './legion';
import { drawCounter, drawHazard, drawRock, drawSkill, drawStrike } from './combat-fx';
import { inSafeLane, nextAttack } from './boss-attacks';
import { drawUnitSprite, warmSprites, type UnitKind } from './characters';
import { clamp, hash, lerp, mulberry32, type Ctx } from './ink';
import { audio } from './audio';
import { boosts as computeBoosts, permanentDamage, type Boosts, type SaveData } from './save';
import { ACTIVE_MERIT, AWAKENINGS, BASE_MERIT, FRONT_SIZE, frontName, meritFor, bossPressure, squadPressure, rankInfo, rankDamage, supplyRoute } from './progression';
import { drawBackground, drawGate, inkText, softShadow } from './world';
import { PARRY_RADIUS, ROCK_RADIUS, SKILLS, formation, roster, type Tactic } from './legion';
export type { Tactic } from './legion';
import type {
  Arrow,
  Boss,
  FloatText,
  Gate,
  GateBuffs,
  GateEffect,
  Particle,
  SpecialGate,
  Squad,
} from './types';

export type Phase = 'title' | 'playing' | 'paused' | 'dying' | 'revive' | 'over' | 'reward';

export interface HudState {
  rank: ReturnType<typeof rankInfo>;
  capacity: number;
  stage: number;
  inspired: boolean;
  breaks: number | null;
  wounds: number;
  kills: number;
  combo: number;
  comboLeft: number;
  comboWindow: number;
  frenzyDuration: number;
  frenzyLeft: number;
  skillCharge: number;
  skillLeft: number;
  bosses: number;
  gatesPassed: number;
  nextBossAt: number;
  distance: number;
  army: number;
  gold: number;
  elite: number;
  rateLeft: number;
  shieldLeft: number;
  gateBuffs: GateBuffs;
  gateHint: string;
}

export interface RunResult {
  bosses: number;
  distance: number;
  kills: number;
  gold: number;
  best: number;
  isBest: boolean;
  reason: 'dead' | 'quit';
}

export interface GameHooks {
  checkpoint?: () => void;
  hud: (s: HudState) => void;
  boss: (b: { hp: number; max: number; index: number } | null) => void;
  toast: (text: string) => void;
  gameOver: (r: RunResult) => void;
  offerRevive?: () => boolean;
  reward: (bosses: number, army: number) => void;
}

const GATE_COLORS: Record<string, { color: string; deep: string }> = {
  green: { color: '#5c9a58', deep: '#35663a' },
  blue: { color: '#438aab', deep: '#245a75' },
  gold: { color: '#d8a23c', deep: '#8a5a24' },
  red: { color: '#c0543a', deep: '#7e2f20' },
  purple: { color: '#8b68b5', deep: '#5c3f85' },
  teal: { color: '#4c958c', deep: '#2b625d' },
  steel: { color: '#6f8ea6', deep: '#3d5a70' },
};

export const SPECIAL_GATES = {
  charge: { label: '战鼓', value: 25, note: '战技 +25%', color: '#ff96cb', deep: '#902457' },
  pierce: { label: '穿云', value: 9, note: '箭穿两队', color: '#ffb65e', deep: '#a13e13' },
  split: { label: '分裂', value: 8, note: '三重法球', color: '#edacff', deep: '#652386' },
  frost: { label: '冰封', value: 2.5, note: '冻结 2.5秒', color: '#99f4ff', deep: '#166499' },
  aegis: { label: '圣佑', value: 2, note: '抵挡两击', color: '#fff288', deep: '#947017' },
  rally: { label: '收编', value: 10, note: '十杀增兵', color: '#97ffa4', deep: '#11705c' },
} satisfies Record<SpecialGate, Omit<GateEffect, 'kind' | 'good'>>;
const SPECIAL_KINDS = Object.keys(SPECIAL_GATES) as SpecialGate[];

function freshGateBuffs(): GateBuffs {
  return { pierce: 0, split: 0, frost: 0, aegis: 0, rally: 0 };
}

function squadLayout(s: Squad, k: number) {
  const baseH = (s.kind === 'goblin' ? 40 : s.kind === 'orc' ? 53 : 43) * k;
  const shown = Math.min(12, Math.max(1, s.count));
  const cols = Math.min(4, Math.ceil(Math.sqrt(shown * 1.4)));
  const rows = Math.ceil(shown / cols);
  return { baseH, shown, cols, rows, spX: baseH * 0.73, spY: baseH * 0.51 };
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private hooks: GameHooks;
  private dpr = 1;

  phase: Phase = 'title';
  private w = 0;
  private h = 0;
  private cx = 0;
  private roadW = 450;
  private k = 1;
  private armyY = 0;
  private frontY = 0;
  private formationW = 0;

  private save: SaveData;
  private boosts: Boosts;
  private origin = 0;
  private supplyBonus = 0;
  private openingMerit = 0;
  private openingCleared = 0;
  private credited = 0;
  private saveTimer = 0;
  private inspired = 0;
  private bossContact = 0;
  private damageTotal = 0;
  private damageTimer = 0;
  private goodFlags = 0;
  private spells = 0;
  private revived = false;
  private adRevived = false;
  private allLoot = false;

  private time = 0;
  private scroll = 0;
  private distance = 0;
  private army = 12;
  private armyX = 0;
  private targetX = 0;
  private gold = 0;
  private kills = 0;
  private combo = 0;
  private comboLeft = 0;
  private bestCombo = 0;
  private frenzyLeft = 0;
  private wave = 0;
  private waveRng = mulberry32(0);
  private hordeFx = new HordeFx();
  private tactic: Tactic = 'guard';
  private skillCharge = 0.5;
  private skillLeft = 0;
  private skillHits = 0;
  private meleeCd = 0;
  private meleeAttacks = 0;
  private parries = 0;
  private mageCd = 0;
  private bosses = 0;
  private relics = { horn: 0, ruby: 0, hourglass: 0 };
  private gatesPassed = 0;
  private speedCur = 0;
  private speedMul = 1;

  private eliteMul = 1;
  private rateLeft = 0;
  private rateMul = 1;
  private shieldLeft = 0;
  private shieldMul = 1;
  private gateBuffs = freshGateBuffs();
  private rallyKills = 0;
  private offeredGates = new Set<SpecialGate>();

  private gates: Gate[] = [];
  private squads: Squad[] = [];
  private boss: Boss | null = null;
  private arrows: Arrow[] = [];
  private particles: Particle[] = [];
  private floats: FloatText[] = [];

  private gateTimer = 0;
  private gateRows = 0;
  private enemyTimer = 0;
  private fireTimer = 0;
  private volleys = 0;
  private nextBossAt = CFG.bossEvery;
  private bossIndex = 0;
  private bossClearTimer = 0;
  private deathTimer = 0;
  private hitStop = 0;
  private shake = 0;
  private flash = 0;
  private get frozen() { return this.gateBuffs.frost > 0 || (this.tactic === 'nova' && this.skillLeft > 0); }
  private get immune() { return this.tactic === 'guard' && this.skillLeft > 0; }
  private get perks() { return this.boosts.perks; }
  private get level() { return this.boosts.level; }
  private get stage() { return this.origin + this.bosses; }
  private get capacity() { return this.boosts.gear.capacity; }
  private get eliteCap() { return this.level >= 82 ? 2.5 : 2.05; }
  private get counterDelay() { return this.level >= 65 ? 0.95 : 1.2; }
  private get comboWindow() { return CFG.comboWindow + this.perks.combo; }
  private get frenzyDuration() { return CFG.frenzyDuration + this.perks.frenzy; }
  private get power() {
    const fury = this.frenzyLeft > 0 ? (this.level >= 26 ? 1.25 : 1) * (1 + this.perks.battlecry / 100) : 1;
    const lastStand = this.army * 2 < this.capacity ? 1 + this.perks.lastStand / 100 : 1;
    return CFG.baseDps * this.boosts.damage * this.eliteMul * fury * lastStand * (1 + (15 + this.perks.ruby) / 100 * this.relics.ruby);
  }
  private get bossHeight() { return Math.min(this.h * 0.265, 248 * this.k); }
  private get bossHalfWidth() { return this.bossHeight * 0.41; }
  private get bossY() { return this.h * 0.49; }
  // Keep the window to reach each banner the same in portrait and landscape.
  private get laneSpeed() { return this.armyY / 3; }

  private gateId = 0;
  private squadId = 0;
  private seed = 20261216;
  private rng = mulberry32(this.seed);
  private fx = mulberry32(this.seed);
  private fixedSeed = false;
  private reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  private activePointer: number | null = null;
  private keyLeft = false;
  private keyRight = false;

  private raf = 0;
  private lastTs = 0;
  private running = false;
  private hudAcc = 0;
  private fps = 0;
  private frames = 0;
  private fpsT = 0;
  private renderMs = 0;

  constructor(canvas: HTMLCanvasElement, save: SaveData, boosts: Boosts, hooks: GameHooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.save = save;
    this.boosts = boosts;
    this.hooks = hooks;
    this.resize();
    this.army = boosts.startArmy;
    this.armyX = this.cx;
    this.targetX = this.cx;
    this.bindInput();
    warmSprites();
  }

  setSave(save: SaveData, boosts: Boosts) {
    this.save = save;
    this.boosts = boosts;
  }

  setTactic(id: Tactic) {
    if (this.phase === 'title' || this.phase === 'over') this.tactic = id;
  }

  // Credit only the part earned since the last save. A pause followed by a
  // withdrawal, a pagehide or a boss reward must never pay out twice.
  checkpoint() {
    if (this.phase === 'title' || this.phase === 'over') return;
    const total = Math.floor(this.gold * this.boosts.gold);
    this.save.gold += total - this.credited;
    this.credited = total;
    this.saveTimer = 0;
    this.hooks.checkpoint?.();
  }

  private gainMerit(dt: number) {
    const g = this.save.growth;
    this.inspired = Math.max(0, this.inspired - dt);
    this.bossContact = Math.max(0, this.bossContact - dt);
    if (this.boss?.dead) return;
    g.seconds += dt;
    this.saveTimer += dt;
    if (!this.boss || this.bossContact > 0) {
      g.merit += dt * (BASE_MERIT + (this.inspired > 0 ? ACTIVE_MERIT : 0));
      this.boosts.damage = permanentDamage(this.save);
    }
    if (g.merit >= meritFor(this.level + 1)) {
      const oldCapacity = this.capacity;
      this.boosts = computeBoosts(this.save);
      this.army += this.capacity - oldCapacity;
      const gift = AWAKENINGS.find(a => a[0] === this.level);
      this.spawnFloat(this.armyX, this.frontY - 60 * this.k, `军团 Lv.${this.level}`, '#fff075', 27);
      this.burst(this.armyX, this.frontY, 18, '#ffda54', 'spark');
      if (gift) this.hooks.toast(`觉醒「${gift[1]}」· ${gift[3]}`);
      audio.upgrade();
      this.checkpoint();
    } else if (this.saveTimer >= 10) this.checkpoint();
  }

  private replenish(count: number) {
    const gain = Math.min(this.capacity - this.army, Math.ceil(count));
    if (gain <= 0 || this.army <= 0) return;
    this.army += gain;
    this.spawnFloat(this.armyX, this.armyY + 55 * this.k, `援军 +${gain}`, '#98ffbe', 18);
  }

  castSkill(): boolean {
    if (this.phase !== 'playing' || this.skillCharge < 1 || this.skillLeft > 0) return false;
    if (this.boss?.dead) return false;
    if (!this.boss && this.tactic === 'nova' && !this.squads.some((s) => !s.dead && s.y > 0)) {
      this.hooks.toast('敌人进入战场后再释放陨星');
      return false;
    }
    this.skillCharge = 0;
    this.skillHits = 0;
    this.skillLeft = SKILLS[this.tactic].duration;
    this.inspired = 2.5;
    if (this.level >= 8) this.replenish(this.capacity * 0.04);
    if (this.level >= 100) {
      this.rateLeft = Math.max(this.rateLeft, 5);
      this.rateMul = 1.45;
    }
    if (this.level >= 180) this.gateBuffs.aegis = Math.min(3, this.gateBuffs.aegis + 1);
    if (this.level >= 340) this.gateBuffs.frost = Math.max(1, this.gateBuffs.frost);
    this.shake = 0.32;
    this.burst(this.armyX, this.frontY, 24, SKILLS[this.tactic].color, 'spark');
    this.spawnFloat(this.armyX, this.frontY - 58 * this.k, SKILLS[this.tactic].name, SKILLS[this.tactic].color, 25);
    audio.skill(this.tactic);
    this.emitHud();
    return true;
  }

  get isRunning() {
    return this.running;
  }

  start() {
    if (this.running || this.phase !== 'playing') return;
    this.running = true;
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private loop = (ts: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.tick(dt);
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT > 0.5) {
      this.fps = this.frames / this.fpsT;
      this.frames = 0;
      this.fpsT = 0;
    }
    if (this.running) this.raf = requestAnimationFrame(this.loop);
  };

  private tick(dt: number) {
    this.time += dt;
    if (this.phase === 'playing' || this.phase === 'dying') {
      this.update(dt);
    }
    const t0 = performance.now();
    this.render();
    this.renderMs = this.renderMs * 0.9 + (performance.now() - t0) * 0.1;
    this.hudAcc += dt;
    if (this.hudAcc > 0.08) {
      this.hudAcc = 0;
      this.emitHud();
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const prev = { cx: this.cx, k: this.k, h: this.h };
    this.w = Math.max(240, rect.width || window.innerWidth);
    this.h = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.cx = this.w / 2;
    this.roadW = clamp(Math.min(this.w * 0.88, this.h * 0.69), 224, 680);
    this.k = this.roadW / 450;
    this.armyY = this.h * 0.745;
    this.updateFormation();
    if (!prev.h) return;

    // Remap live objects relative to the road, including incoming hazards while paused.
    this.hordeFx.clear();
    const scale = this.k / prev.k;
    const x = (v: number) => this.cx + (v - prev.cx) * scale;
    const y = (v: number) => v * this.h / prev.h;
    this.scroll *= scale;
    this.speedCur *= scale;
    const bounds = this.movementBounds();
    this.targetX = clamp(x(this.targetX), bounds.left, bounds.right);
    this.armyX = clamp(x(this.armyX), bounds.left, bounds.right);
    for (const g of this.gates) g.w *= scale;
    for (const item of [...this.gates, ...this.squads, ...this.floats, ...this.particles]) {
      item.x = x(item.x);
      item.y = y(item.y);
    }
    if (this.boss) {
      this.boss.x = x(this.boss.x);
      this.boss.y = y(this.boss.y);
      for (const r of this.boss.rocks) r.targetX = x(r.targetX);
    }
    for (const a of [...this.arrows, ...(this.boss?.rocks ?? [])]) {
      a.sx = x(a.sx);
      a.sy = y(a.sy);
      a.tx = x(a.tx);
      a.ty = y(a.ty);
    }
    if (this.phase !== 'title') this.render();
  }

  private updateFormation() {
    const { height, width, rows, spacingY } = formation(this.army, this.k, this.h);
    this.formationW = width;
    this.frontY = this.armyY - ((rows - 1) * spacingY) / 2 - height * 0.5;
  }

  private movementBounds() {
    const halfWidth = Math.min(this.roadW * 0.32, this.formationW * 0.5 + 8 * this.k);
    const range = Math.min(this.roadW * 0.355, this.w / 2 - halfWidth);
    return { left: this.cx - range, right: this.cx + range };
  }

  // ---------------- run control ----------------

  startRun(seed?: number, resupply = false) {
    this.boosts = computeBoosts(this.save);
    const growth = this.save.growth;
    const mission = resupply ? supplyRoute(growth.front) : undefined;
    this.origin = (mission?.from ?? growth.front) * FRONT_SIZE;
    this.supplyBonus = mission?.bonus ?? 0;
    this.openingCleared = growth.cleared;
    this.openingMerit = growth.merit;
    this.revived = false;
    this.adRevived = this.allLoot = false;
    this.credited = this.saveTimer = this.inspired = this.bossContact = this.goodFlags = this.spells = 0;
    this.damageTotal = this.damageTimer = 0;
    if (seed !== undefined) this.setSeed(seed);
    else if (!this.fixedSeed) this.seed = Math.floor(Math.random() * 0x100000000);
    this.rng = mulberry32(this.seed);
    this.waveRng = mulberry32(this.seed ^ 0x4adfa18);
    this.fx = mulberry32(this.seed ^ 0x88776655);
    this.phase = 'playing';
    this.gateId = this.squadId = this.gatesPassed = this.bosses = 0;
    // Garrisons carry supplies for the skipped roads but pay no gold, kills
    // or merit for them. A player can also start at the original border.
    this.relics = { horn: 0, ruby: Math.floor(this.origin * 0.75), hourglass: 0 };
    this.skillCharge = Math.min(1, 0.5 + this.perks.opening / 100);
    this.meleeCd = this.meleeAttacks = this.parries = this.skillLeft = this.skillHits = this.mageCd = 0;
    this.keyLeft = this.keyRight = false;
    this.activePointer = null;
    this.army = this.origin ? this.capacity : this.boosts.startArmy;
    this.updateFormation();
    this.armyX = this.cx;
    this.targetX = this.cx;
    this.distance = this.origin * CFG.bossEvery;
    this.gold = 0;
    this.kills = 0;
    this.hordeFx.clear();
    this.combo = this.comboLeft = this.bestCombo = this.frenzyLeft = this.wave = 0;
    this.speedCur = CFG.baseSpeed * this.k;
    this.speedMul = Math.min(1.45, 1 + this.origin * CFG.speedPerBoss);
    this.eliteMul = this.origin ? this.eliteCap : 1;
    this.rateLeft = 0;
    this.rateMul = 1;
    this.shieldLeft = 0;
    this.shieldMul = 1;
    this.gateBuffs = freshGateBuffs();
    if (this.level >= 3) this.gateBuffs.aegis = 1;
    this.offeredGates.clear();
    this.rallyKills = 0;
    this.gates = [];
    this.squads = [];
    this.boss = null;
    this.arrows = [];
    this.particles = [];
    this.floats = [];
    this.gateTimer = 0.32;
    this.gateRows = 0;
    this.enemyTimer = 0.06;
    this.fireTimer = 0.2;
    this.volleys = 0;
    this.nextBossAt = this.distance + CFG.bossEvery;
    this.bossIndex = this.origin;
    this.bossClearTimer = 0;
    this.deathTimer = 0;
    this.hitStop = 0;
    this.shake = 0;
    this.flash = 0;

    this.scroll = this.distance * CFG.pxPerMeter * this.k;
    this.time = 0;
    this.hooks.boss(null);
    this.emitHud();
    this.render();
    this.start();
  }

  pause() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.checkpoint();
    this.keyLeft = this.keyRight = false;
    this.activePointer = null;
    this.stop();
    audio.duck(0.35);
  }

  resume() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.start();
    audio.duck(1);
  }

  quitRun() {
    if (this.phase !== 'playing' && this.phase !== 'paused' && this.phase !== 'reward') return;
    this.finishRun('quit');
  }

  get canTakeAll() { return !this.allLoot && this.phase === 'reward'; }

  claimAll() {
    if (!this.canTakeAll) return false;
    this.allLoot = true;
    this.relics.ruby++;
    this.relics.hourglass++;
    return this.claimRelic('horn');
  }

  resolveRevive(accept: boolean) {
    if (this.phase !== 'revive') return;
    if (!accept) return this.finishRun('dead');
    this.adRevived = true;
    this.army = Math.ceil(this.capacity / 2);
    this.gateBuffs.aegis = Math.max(2,this.gateBuffs.aegis);
    this.updateFormation();
    this.phase = 'playing';
    this.emitBoss();
    this.emitHud();
    this.start();
  }

  claimRelic(id: Relic) {
    if (this.phase !== 'reward' || !Object.hasOwn(RELICS, id)) return false;
    this.relics[id]++;
    if (id === 'horn') {
      this.army += 24 + this.perks.horn;
      this.checkCapacity();
      this.updateFormation();
    }
    this.phase = 'playing';
    audio.upgrade();
    this.burst(this.armyX, this.frontY, 30, '#ffdf57', 'spark');
    this.emitHud();
    this.start();
    return true;
  }

  private finishRun(reason: 'dead' | 'quit') {
    this.checkpoint();
    const goldEarned = Math.floor(this.gold * this.boosts.gold);
    const result: RunResult = {
      bosses: this.bosses,
      distance: Math.floor(this.distance),
      kills: this.kills,
      gold: goldEarned,
      best: Math.max(this.save.best, Math.floor(this.distance)),
      isBest: Math.floor(this.distance) > this.save.best,
      reason,
    };
    this.phase = 'over';
    this.stop();
    this.hooks.boss(null);
    this.hooks.gameOver(result);
  }

  // ---------------- update ----------------

  private update(rawDt: number) {
    let dt = rawDt;
    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      dt *= 0.12;
    }
    if (this.phase === 'dying') {
      this.deathTimer -= rawDt;
      this.updateParticles(dt);
      this.updateArrows(dt);
      this.updateFloats(dt);
      this.shake = Math.max(0, this.shake - dt * 2);
      if (this.deathTimer <= 0) {
        if (!this.adRevived && this.hooks.offerRevive?.()) {
          this.phase = 'revive';
          this.stop();
          this.checkpoint();
        } else this.finishRun('dead');
      }
      return;
    }
    if (this.phase !== 'playing') return;

    this.gainMerit(rawDt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.meleeCd = Math.max(0, this.meleeCd - dt);
    this.comboLeft = Math.max(0, this.comboLeft - dt);
    this.frenzyLeft = Math.max(0, this.frenzyLeft - dt);
    if (this.comboLeft <= 0) this.combo = 0;
    this.updateSkill(dt);

    const targetSpeed = this.boss ? 0 : CFG.baseSpeed * this.k * this.speedMul;
    this.speedCur = lerp(this.speedCur, targetSpeed, 1 - Math.exp(-dt * (this.boss ? 3 : 5)));
    const step = Math.min(this.speedCur * dt, (this.nextBossAt - this.distance) * CFG.pxPerMeter * this.k);
    this.scroll += step;
    this.distance += step / (CFG.pxPerMeter * this.k);
    if (!this.boss && this.nextBossAt - this.distance < 0.001) {
      this.distance = this.nextBossAt;
      this.startBoss();
    }

    // input
    if (this.keyLeft) this.targetX -= 720 * this.k * dt;
    if (this.keyRight) this.targetX += 720 * this.k * dt;
    const bounds = this.movementBounds();
    this.targetX = clamp(this.targetX, bounds.left, bounds.right);
    this.armyX = lerp(this.armyX, this.targetX, Math.min(1, dt * 11));

    if (this.rateLeft > 0) {
      this.rateLeft -= dt;
      if (this.rateLeft <= 0) this.rateMul = 1;
    }
    if (this.shieldLeft > 0) {
      this.shieldLeft -= dt;
      if (this.shieldLeft <= 0) this.shieldMul = 1;
    }
    for (const kind of ['pierce', 'split', 'frost', 'rally'] as const) {
      this.gateBuffs[kind] = Math.max(0, this.gateBuffs[kind] - dt);
    }
    if (!this.gateBuffs.rally) this.rallyKills = 0;

    if (!this.boss) {
      this.gateTimer -= dt;
      const secondsToBoss = (this.nextBossAt - this.distance) * CFG.pxPerMeter / (CFG.baseSpeed * this.speedMul);
      if (this.gateTimer <= 0 && secondsToBoss > this.armyY / (this.laneSpeed * this.speedMul) + 0.15) {
        this.spawnGateRow();
        this.gateTimer = CFG.gateEvery * (0.92 + this.rng() * 0.16);
      }
      this.enemyTimer -= dt;
      if (this.enemyTimer <= 0 && secondsToBoss > 2.0) {
        this.spawnWave();
      }
    }

    this.updateGates(dt);
    this.updateFormation();
    this.updateSquads(dt);
    this.updateBoss(dt);
    this.updateArrows(dt);
    this.updateParticles(dt);
    this.updateFloats(dt);
    if (this.army > 0) this.updateFiring(dt);

    if (this.army <= 0 && this.phase === 'playing' && this.level >= 120 && !this.revived) {
      this.revived = true;
      this.army = Math.ceil(this.capacity * 0.35);
      this.gateBuffs.aegis = 2;
      this.updateFormation();
      this.hooks.toast('不屈 · 军团重整，圣佑 ×2');
      this.burst(this.armyX, this.armyY, 32, '#ffde62', 'spark');
      audio.upgrade();
    }
    if (this.army <= 0 && this.phase === 'playing') {
      this.army = 0;
      this.phase = 'dying';
      this.deathTimer = 1.15;
      this.shake = 1;
      this.flash = 1;
      audio.defeat();
      this.hooks.boss(null);
    }
    if (this.phase === 'playing') this.emitBoss();
  }

  private inLane(g: Gate) {
    // Gate edges are shared. Round the offset to avoid duplicate rewards from subpixel error.
    const delta = Math.round((this.armyX - g.x) / g.w * 1e6);
    return delta >= -500000 && delta < 500000;
  }

  private gateHint() {
    if (this.phase !== 'playing' || this.gatesPassed === 0) return '';
    const gate = this.gates.find(g => !g.passed && g.y >= 120 * this.k && this.inLane(g));
    if (!gate) return '';
    const { kind, label, value, note } = gate.effect;
    switch (kind) {
      case 'pierce': return `穿云 · ${value}秒内箭穿两队，次击${this.level >= 280 ? 100 : 60}%`;
      case 'split': return this.level >= 200 ? `分裂 · ${value}秒内侧球伤害升至80%` : `分裂 · ${value}秒内两翼各加一颗法球`;
      case 'charge': return this.skillCharge >= 1 ? '战鼓 · 能量已满，先放战技' : `战鼓 · 立即充能${value}%`;
      case 'aegis': return `圣佑 · 抵挡${value}次攻击，陷阱除外`;
      case 'rally': return `收编 · ${value}秒内每击破10人增援1人`;
      case 'frost': return `冰封 · 冻结敌军和敌箭${value}秒`;
      case 'rate': return `疾风 · 射速+45%，持续${12 + this.perks.wind}秒`;
      case 'shield': return `军盾 · 战损-45%，持续${14 + this.perks.ward}秒`;
      case 'sub': case 'div': return `小心陷阱 · ${note} ${label}`;
      case 'gold': return `战利金币 · +${value}`;
      default: return `${label} · ${note}`;
    }
  }

  private updateGates(dt: number) {
    for (const g of this.gates) {
      g.y += this.laneSpeed * this.speedMul * dt;
      if (!g.passed && g.y >= this.armyY) {
        if (this.inLane(g)) {
          this.gatesPassed++;
          this.applyGate(g.effect);
        }
        g.passed = true;
      }
      if (g.passed) g.flash += dt;
    }
    this.gates = this.gates.filter((g) => !g.passed || g.flash < 0.35);
  }

  private applyGate(effect: GateEffect) {
    const before = Math.ceil(this.army);
    if (effect.kind === 'mul') {
      this.army = before * effect.value;
      this.flash = 0.35;
      this.shake = Math.max(this.shake, 0.35);
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 22, '#ffe08a', 'spark');
      this.spawnFloat(this.armyX, this.armyY - 100 * this.k, effect.label, '#ffe08a', 34);
    } else if (effect.kind === 'add') {
      this.army = before + effect.value;
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 50 * this.k, 16, '#b9e6c0', 'spark');
      this.spawnFloat(this.armyX, this.armyY - 96 * this.k, `+${effect.value}`, '#dff5c9', 30);
    } else if (effect.kind === 'div') {
      const lost = this.army - Math.floor(this.army / effect.value);
      this.army = Math.max(1, this.army - Math.round(lost * (1 + this.perks.trap / 100)));
      this.shake = Math.max(this.shake, 0.55);
      this.flash = 0.4;
      audio.gateBad();
      this.burst(this.armyX, this.armyY - 50 * this.k, 18, '#b4472f', 'dust');
      this.spawnFloat(this.armyX, this.armyY - 96 * this.k, this.perks.trap ? `-${before - this.army}` : effect.label, '#ff9f8a', 32);
    } else if (effect.kind === 'sub') {
      this.army = Math.max(1, this.army - Math.round(effect.value * (1 + this.perks.trap / 100)));
      this.shake = Math.max(this.shake, 0.5);
      this.flash = 0.3;
      audio.gateBad();
      this.burst(this.armyX, this.armyY - 50 * this.k, 16, '#b4472f', 'dust');
      this.spawnFloat(this.armyX, this.armyY - 96 * this.k, `-${before - this.army}`, '#ff9f8a', 30);
    } else if (effect.kind === 'elite') {
      this.eliteMul = Math.min(this.eliteCap, this.eliteMul + (35 + this.perks.elite) / 100);
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 20, '#ffe08a', 'spark');
      this.spawnFloat(this.armyX, this.armyY - 100 * this.k, '精锐晋升', '#ffe08a', 26);
    } else if (effect.kind === 'rate') {
      this.rateLeft = 12 + this.perks.wind;
      this.rateMul = 1.45;
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 18, '#9fe9d0', 'spark');
      this.spawnFloat(this.armyX, this.armyY - 100 * this.k, '疾风齐射', '#b9f2df', 26);
    } else if (effect.kind === 'shield') {
      this.shieldLeft = 14 + this.perks.ward;
      this.shieldMul = 0.55;
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 18, '#b9dcf2', 'spark');
      this.spawnFloat(this.armyX, this.armyY - 100 * this.k, '军盾庇护', '#cfe9ff', 26);
    } else if (effect.kind === 'charge') {
      const gain = Math.min(1 - this.skillCharge, effect.value / 100);
      this.skillCharge += gain;
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 18, '#ff96cb', 'spark');
      this.spawnFloat(this.armyX, this.frontY - 100 * this.k,
        this.skillCharge >= 1 ? '战技已充满' : `战技 +${Math.round(gain * 100)}%`, '#ffd4e6', 25);
    } else if (effect.kind === 'gold') {
      this.gold += effect.value;
      audio.coin();
      this.burst(this.armyX, this.armyY - 50 * this.k, 16, '#ffd76b', 'coin');
      this.spawnFloat(this.armyX, this.armyY - 96 * this.k, `+${effect.value} 金币`, '#ffe08a', 26);
    } else {
      this.gateBuffs[effect.kind] = Math.max(this.gateBuffs[effect.kind], effect.value);
      if (effect.kind === 'rally') this.rallyKills = 0;
      if (effect.kind === 'frost') {
        for (const s of this.squads) {
          if (!s.dead && s.y > 0) this.hordeFx.blast(s.x, s.y, 46 * this.k, effect.color);
        }
      }
      audio.gateGood();
      this.burst(this.armyX, this.armyY - 60 * this.k, 18, effect.color, 'spark');
      const caption = effect.kind === 'aegis' ? '圣佑 · 抵挡两击' : `${effect.label} · ${effect.value}秒`;
      this.spawnFloat(this.armyX, this.frontY - 100 * this.k, caption, effect.color, 23);
    }
    this.checkCapacity();
    if (effect.good) {
      this.inspired = 2.5;
      this.goodFlags++;
      this.replenish(this.boosts.gear.flagMen);
      if (this.level >= 160 && this.goodFlags % 5 === 0) this.gateBuffs.frost = Math.max(2, this.gateBuffs.frost);
    }
  }

  private checkCapacity() {
    if (this.army > this.capacity) {
      const bonus = Math.floor((this.army - this.capacity) / 3);
      this.army = this.capacity;
      this.gold += bonus;
      this.spawnFloat(this.armyX, this.armyY + 56 * this.k, bonus ? `满编 +${bonus}金` : '军团满编', '#ffeb81', 20);
    }
  }

  private updateSkill(dt: number) {
    if (this.skillLeft <= 0) {
      this.skillCharge = Math.min(1, this.skillCharge + dt * (1 + (this.perks.recharge + this.relics.hourglass * (30 + this.perks.glass)) / 100) / 16);
      return;
    }

    // Hold an armed skill during the entrance so an off-screen boss cannot be frozen or defeated.
    if (this.boss && this.boss.y < this.bossY) return;
    const skill = SKILLS[this.tactic];
    this.skillLeft = Math.max(0, this.skillLeft - dt);
    const age = skill.duration - this.skillLeft;
    const volley = this.tactic === 'volley';
    const impact = volley ? 0.4 + this.skillHits * 0.8 : this.tactic === 'nova' ? 0.48 : 0.21;
    if (this.skillHits >= (volley ? 5 : 1) || age < impact) return;
    this.skillHits++;
    const damage = this.power * this.army * (1 + this.perks.skill / 100) * (this.level >= 340 ? 1.5 : 1)
      * (volley ? 0.77 : this.tactic === 'nova' ? 3.15 : 1.85);
    for (const s of this.squads) if (s.y > 0) this.damageTarget(s, damage, skill.color);
    if (this.boss) this.damageTarget(this.boss, damage, skill.color);
    this.shake = Math.max(this.shake, volley ? 0.22 : 0.65);
    this.hitStop = Math.max(this.hitStop, volley ? 0 : 0.05);
    this.flash = Math.max(this.flash, volley ? 0 : 0.24);
    if (volley) audio.shoot();
    else audio.clash();
  }

  private updateSquads(dt: number) {
    for (const s of this.squads) {
      if (s.dead || this.army <= 0) continue;
      s.flash = Math.max(0, s.flash - dt);
      if (this.frozen) continue;
      s.bob += dt * 5;
      const stopY = s.ranged ? this.frontY - 165 * this.k : this.frontY - 20 * this.k;
      if (s.y < stopY) {
        const sp = this.boss ? s.speed * this.k * dt :
          this.armyY * (0.275 + s.speed * 0.0016) * this.speedMul * dt;
        s.y = Math.min(stopY, s.y + sp);
        s.x += Math.sin(s.bob * 0.6 + s.id) * 6 * this.k * dt;
      }
      if (s.ranged) {
        s.fireCd -= dt;
        if (s.fireCd <= 0 && s.y >= stopY - 4 * this.k) {
          s.fireCd = this.stage >= 32 ? 1.55 : 1.9;
          this.fireEnemyArrow(s);
          if (this.stage >= 16) this.fireEnemyArrow(s, s.x < this.cx ? 82 : -82);
        }
        continue;
      }

      // Meeting an approaching pack head-on gives the front rank time to counter.
      const dx = this.armyX - s.x;
      if (s.y > stopY - 140 * this.k) {
        const chase = (s.elite === 'raider' ? 205 : 116) * this.k * dt;
        s.x += clamp(dx, -chase, chase);
      }
      const contact = Math.abs(dx) < Math.max(38 * this.k, this.formationW * 0.42);
      if (!contact) continue;
      const knights = roster(this.army).knights;
      if (knights > 0 && !s.countered && this.meleeCd <= 0 && s.y >= stopY - 76 * this.k) {
        s.countered = true;
        this.meleeCd = this.counterDelay;
        this.meleeAttacks++;
        s.y -= 30 * (1 + this.perks.push / 100) * this.k;
        this.hitStop = Math.max(this.hitStop, 0.042);
        this.shake = Math.max(this.shake, 0.36);
        const cleave = knights * this.power * 1.55 * (1 + this.perks.cleave / 100) * (this.tactic === 'guard' ? 1.5 : 1);
        this.hordeFx.blast(s.x, s.y, 100 * this.k, '#ffc23d');
        this.damageTarget(s, cleave, '#ffe483');
        for (const near of this.squads) {
          if (near !== s && !near.dead && !near.countered && !near.ranged &&
              near.y >= stopY - 96 * this.k && Math.abs(near.x - this.armyX) < this.formationW * 0.68) {
            near.countered = true;
            near.y -= 30 * (1 + this.perks.push / 100) * this.k;
            this.damageTarget(near, cleave * 0.75, '#ffe483');
          }
        }
        this.spawnFloat(this.armyX, this.frontY - 65 * this.k, '骑士反击', '#ffe483', 20);
        this.burst(s.x, s.y, 9, '#ffe483', 'spark');
        audio.clash();
      }
      if (!s.dead && s.y >= stopY - 2 * this.k) {
        s.dead = true;
        const loss = (s.count * CFG.clashLoss * (s.kind === 'orc' ? 1.65 : 1) + this.army * 0.024) * (s.countered ? 0.65 : 1);
        // Intact formations hit harder on the far front. Thinning their ranks
        // with arrows or splash removes the bonus before they reach the line.
        const momentum = 1 + clamp((this.stage - 16) / 17, 0, 4) * clamp((s.hp / s.maxHp - 0.5) * 2, 0, 1);
        this.takeHit(loss * momentum * (1 + this.perks.contact / 100) * this.boosts.gear.closeArmor, s.x, s.y);
        this.shake = Math.max(this.shake, 0.5);
        this.hitStop = Math.max(this.hitStop, 0.035);
        audio.clash();
        this.burst(s.x, s.y, 12, '#d9b97e', 'dust');
      }
    }
    this.squads = this.squads.filter((s) => !s.dead);
  }

  private takeHit(amount: number, x: number, y: number) {
    if (this.army <= 0) return false;
    if (!this.immune && this.gateBuffs.aegis > 0) {
      this.gateBuffs.aegis--;
      this.spawnFloat(x, y - 24 * this.k, '圣佑格挡', '#fff288', 22);
      this.hordeFx.blast(x, y, 92 * this.k, '#ffda51');
      audio.parry();
      return false;
    }
    const loss = this.immune ? 0 : Math.min(this.army, Math.max(1, Math.round(amount * this.boosts.armor * this.shieldMul)));
    this.army -= loss;
    this.spawnFloat(x, y - this.k * 24, loss ? `-${loss}` : '免伤', loss ? '#ff9f8a' : '#fff0a4', 23);
    this.burst(x, y, 7, loss ? '#e95734' : '#ffe483', 'spark');
    return loss > 0;
  }

  private fireEnemyArrow(s: Squad, offset = 0) {
    const tx = this.armyX + (offset + (this.rng() - 0.5) * 40) * this.k;
    const ty = this.armyY - 30 * this.k;
    this.arrows.push({
      sx: s.x,
      sy: s.y - 20 * this.k,
      tx,
      ty,
      t: 0,
      dur: 0.62,
      ally: false,
      arc: 30 * this.k,
    });
    audio.shoot();
  }

  private parryReady(inSeconds = 0) {
    return this.meleeCd <= inSeconds && roster(this.army).knights > 0;
  }

  private canParry(x: number, inSeconds = 0) {
    const offset = Math.abs(this.armyX - x) / this.k;
    return this.parryReady(inSeconds) && offset >= ROCK_RADIUS && offset < PARRY_RADIUS;
  }

  private reflectRock(b: Boss, x: number) {
    this.weakenArmor(b);
    audio.parry();
    this.meleeCd = this.counterDelay;
    this.inspired = 2.5;
    this.parries++;
    this.hitStop = Math.max(this.hitStop, 0.055);
    const damage = roster(this.army).knights * this.power * 2.2 * (1 + this.perks.reflect / 100) * (this.tactic === 'guard' ? 1.5 : 1);
    this.arrows.push({
      sx: x, sy: this.armyY, tx: b.x, ty: b.y - this.bossHeight * 0.5,
      t: 0, dur: 0.43, arc: 85 * this.k,
      ally: true, reflected: true, damage: damage * (this.level >= 140 ? 2 : 1),
    });
    this.spawnFloat(this.armyX, this.frontY - 65 * this.k, '骑士反弹！', '#ffe483', 24);
    this.burst(x, this.armyY, 18, '#ffdf5d', 'spark');
  }

  private weakenArmor(b: Boss) {
    if (b.index < 8) return;
    this.inspired = 2.5;
    b.breaks = Math.min(3, b.breaks + 1);
    if (b.breaks === 3) this.spawnFloat(b.x, b.y, '破甲 · 立即齐射', '#ffec69', 24);
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    this.damageTimer -= dt;
    if (this.damageTotal && (this.damageTimer <= 0 || b.dead)) {
      this.spawnFloat(b.x + (b.x > this.cx ? -1 : 1) * this.bossHalfWidth, b.y - this.bossHeight * 0.78,
        '-' + this.damageText(this.damageTotal), '#ffedb4', 20);
      this.damageTotal = 0;
      this.damageTimer = 0.55;
    }
    if (this.frozen && !b.dead && b.y >= this.bossY) {
      b.flash = Math.max(0, b.flash - dt);
      return;
    }
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    if (b.dead) {
      this.bossClearTimer -= dt;
      if (this.bossClearTimer <= 0) {
        this.boss = null;
        this.hooks.boss(null);
        this.speedMul = Math.min(1.45, this.speedMul + CFG.speedPerBoss);
        this.gateTimer = 0.32;
        this.enemyTimer = 0.1;
        this.wave = 0;
        this.combo = this.comboLeft = this.frenzyLeft = 0;
        this.nextBossAt = this.distance + CFG.bossEvery;
        this.phase = 'reward';
        this.keyLeft = this.keyRight = false;
        this.activePointer = null;
        this.stop();
        this.checkpoint();
        this.hooks.reward(this.stage, Math.ceil(this.army));
      }
      return;
    }
    // Keep the boss portrait clear of the top-center boss health panel.
    const targetY = this.bossY;
    if (b.y < targetY) {
      b.y = Math.min(targetY, b.y + this.h * 0.42 * dt);
      b.club = Math.sin(b.t * 3) * 0.1;
      return;
    }
    b.attackCd -= dt;
    if (b.index >= 8) {
      const sweep = b.index >= 48 && b.index % 4 === 2 ? 1.7 : b.index >= 28 ? 1.32 : 0.88;
      b.x = this.cx + Math.sin((b.t - 1.2) * sweep) * this.k * (b.index % 2 ? 98 : 70);
    }
    b.club = Math.sin(b.t * 2.2) * 0.08;
    if (b.attackCd <= 0) {
      b.strike = nextAttack(b, this.armyX < this.cx);
      if (!b.strike) this.throwRock(b);
      audio.bossRoar();
      b.club = -0.55;
    }
    if (b.strike) {
      const s = b.strike;
      const windingUp = s.t < s.dur;
      s.t += dt;
      b.club = windingUp ? -0.55 - 0.45 * (s.t / s.dur) : 0.65;
      if (windingUp && s.t >= s.dur) {
        this.shake = Math.max(this.shake, 0.7);
        audio.clash();
        const hit = !inSafeLane(s, (this.armyX - this.cx) / this.k);
        if (hit) {
          const loss = Math.max(3, this.army * (s.kind === 'smash' ? 0.28 : 0.24));
          if (this.takeHit(loss, this.armyX, this.armyY)) this.flash = 0.32;
        } else {
          this.weakenArmor(b);
          this.spawnFloat(this.armyX, this.frontY - 18 * this.k, '闪避！', '#bcffdc', 22);
        }
      }
      if (s.t >= s.dur + 0.3) b.strike = null;
    }
    this.updateRocks(b, dt);
    const pct = b.hp / b.maxHp;
    if (b.index >= 8 && b.t >= b.supportAfter && !this.squads.length) {
      b.supportAfter = b.t + (b.index >= 48 && b.index % 4 === 3 ? 10 : 13);
      this.summonMinions(b, 4);
    }
    if (b.index >= 40 && pct <= 0.5 && !b.summoned.includes(3)) {
      b.summoned.push(3);
      this.summonMinions(b, 4);
    }
    if (pct < 0.68 && !b.summoned.includes(1)) {
      b.summoned.push(1);
      this.summonMinions(b, Math.min(4, 2 + b.index));
    }
    if (pct < 0.32 && !b.summoned.includes(2)) {
      b.summoned.push(2);
      this.summonMinions(b, Math.min(5, 2 + b.index));
    }
  }

  private throwRock(b: Boss) {
    const tx = clamp(
      this.armyX + (this.rng() - 0.5) * 70 * this.k,
      this.cx - this.roadW / 2 + 40 * this.k,
      this.cx + this.roadW / 2 - 40 * this.k,
    );
    b.rocks.push({
      x: tx,
      sx: b.x,
      sy: b.y - 0.62 * this.bossHeight,
      tx,
      ty: this.armyY,
      t: 0,
      dur: b.index >= 48 && b.index % 4 === 1 ? 1.05 : 1.25,
      landed: false,
      targetX: tx,
    });
  }

  private updateRocks(b: Boss, dt: number) {
    for (const r of b.rocks) {
      r.t += dt;
      if (!r.landed && r.t >= r.dur) {
        r.landed = true;
        const hit = Math.abs(this.armyX - r.targetX) < ROCK_RADIUS * this.k;
        this.shake = Math.max(this.shake, 0.7);
        this.burst(r.targetX, this.armyY, 22, '#d9b97e', 'dust');
        audio.clash();
        if (hit) {
          const loss = Math.max(2, this.army * 0.2) * (1 + this.perks.rock / 100);
          if (this.takeHit(loss, this.armyX, this.armyY - 24 * this.k)) this.flash = 0.32;
        } else if (this.canParry(r.targetX)) {
          this.reflectRock(b, r.targetX);
        } else {
          this.spawnFloat(r.targetX, this.armyY - 20 * this.k, '闪避!', '#cfe9ff', 22);
        }
      }
    }
    b.rocks = b.rocks.filter((r) => r.t < r.dur + 0.3);
  }

  private summonMinions(b: Boss, n: number) {
    const spacing = Math.min(175, 260 / Math.max(1, n - 1));
    for (let i = 0; i < n; i++) {
      const kind: 'goblin' | 'orc' = this.rng() < 0.7 ? 'goblin' : 'orc';
      const count = 3 + Math.floor(this.rng() * 2);
      const unitHp = (CFG.squadHpBase + this.distance * 0.069) * (kind === 'orc' ? 1.6 : 1) * squadPressure(b.index);
      this.squads.push({
        id: ++this.squadId,
        kind,
        x: this.cx + ((i - (n - 1) / 2) * spacing + (this.rng() - 0.5) * 22) * this.k,
        y: b.y - (i % 2) * 34 * this.k,
        count,
        maxCount: count,
        hp: unitHp * count,
        maxHp: unitHp * count,
        unitHp,
        speed: kind === 'goblin' ? 50 : 30,
        ranged: false,
        fireCd: 1.5,
        bob: this.rng() * 6,
        dead: false,
        flash: 0,
      });
    }
    this.hooks.toast('首领召来了援军！');
    audio.bossRoar();
  }

  private startBoss() {
    this.bossIndex++;
    const stage = this.bossIndex - 1;
    // A fixed component rewards arriving with a strong legion. Incremental HP
    // softens spikes after multiplication gates without cancelling upgrades.
    // Beyond the opening eight fights, let frontier pressure replace the
    // early quadratic curve. Direct fire must remain valuable even at depth.
    const early = Math.min(8, stage);
    const hp = Math.round((CFG.bossHpBase + Math.min(120, this.army) * (CFG.bossHpPerArmy + early * 14) +
      early * (1400 + early * 560) + (stage - early) * 650) * bossPressure(stage));
    if (this.level >= 300) {
      this.shieldLeft = Math.max(8, this.shieldLeft);
      this.shieldMul = 0.55;
    }
    this.boss = {
      breaks: 0,
      wounds: 0,
      supportAfter: stage >= 48 && stage % 4 === 0 ? 3 : 18,
      x: this.cx,
      y: -this.bossHeight * 0.1,
      hp,
      maxHp: hp,
      t: 0,
      attackCd: stage === 0 ? 1 : 0.65,
      attackCount: 0,
      strike: null,
      rocks: [],
      dead: false,
      flash: 0,
      summoned: [],
      club: 0,
      index: this.bossIndex - 1,
    };
    this.damageTotal = this.damageTimer = 0;
    this.gates = [];
    this.squads = [];
    this.arrows = [];
    this.flash = 0.7;
    this.shake = Math.max(this.shake, 0.8);
    this.hooks.toast(stage === 0 ? '对准首领齐射，移到金色「反」区反弹投石' :
      stage === 8 ? '首领会横移，跟随它瞄准！' : `第 ${this.bossIndex} 位首领来袭！`);
    this.hooks.boss({ hp, max: hp, index: this.bossIndex - 1 });
    audio.bossRoar();
  }

  private updateFiring(dt: number) {
    this.fireTimer = Math.max(-dt, this.fireTimer - dt);
    this.mageCd = Math.max(-dt, this.mageCd - dt);
    if (this.fireTimer > 0 && this.mageCd > 0) return;
    if (this.phase !== 'playing' || this.boss?.dead || (this.boss && this.boss.y < this.bossY)) return;

    const { archers, mages } = roster(this.army);
    if (this.fireTimer <= 0) {
      const rate = CFG.volleyRate * this.boosts.fireRate * this.rateMul *
        (this.tactic === 'volley' ? 1.25 : 1) * (this.frenzyLeft > 0 ? 1.45 * (this.level >= 240 ? 1.35 : 1) : 1);
      this.fireTimer += 1 / rate;
      this.volleys++;
      this.fireVolley(archers * this.power * 1.86 * (1 + this.perks.arrow / 100) / CFG.volleyRate, Math.min(9, archers), false);
      audio.shoot();
    }
    if (this.mageCd <= 0) {
      this.mageCd += 1.55 + this.perks.haste;
      if (mages) {
        const damage = mages * this.power * 2.22 * (1 + this.perks.spell / 100) * (this.tactic === 'nova' ? 1.6 : 1);
        this.fireVolley(damage, 1, true);
        this.spells++;
        if (this.gateBuffs.split > 0 || this.level >= 200 || (this.level >= 50 && this.spells % 3 === 0)) {
          const ratio = this.level >= 200 && this.gateBuffs.split > 0 ? 0.8 : 0.45;
          for (const side of [-1, 1]) this.fireVolley(damage * ratio, 1, true, side * 92 * this.k);
        }
      }
    }
  }

  private fireVolley(damage: number, count: number, magic: boolean, offset = 0) {
    const spread = this.formationW * 0.64;
    const period = this.boosts.gear.flameEvery;
    const flame = !magic && period > 0 && this.volleys % period === 0;
    const pierce = !magic && (this.gateBuffs.pierce > 0 || this.level >= 280 || (this.level >= 38 && this.volleys % 4 === 0));
    for (let i = 0; i < count; i++) {
      const x = offset ? clamp(this.armyX + offset, this.cx - 212 * this.k, this.cx + 212 * this.k)
        : this.armyX + ((i + 0.5) / count - 0.5) * spread;
      this.arrows.push({
        sx: x, sy: this.armyY - (magic ? 2 : 24) * this.k,
        tx: x, ty: -24 * this.k,
        damage: (flame ? 2 : 1) * damage / count, magic, flame, pierce,
        fullPierce: pierce && this.level >= 280 && this.gateBuffs.pierce > 0, sideOrb: offset !== 0,
        t: 0, dur: (magic ? 0.56 : 0.42) / (1 + this.perks.flight / 100), ally: true, arc: 0,
      });
    }
  }

  private damageTarget(target: Squad | Boss, amount: number, color: string) {
    if (target.dead || !amount) return;
    if ('count' in target) {
      amount *= 1 + this.perks.assault / 100;
    } else {
      this.bossContact = 2.5;
      amount *= 1 + this.perks.boss / 100;
      if (target.hp <= target.maxHp * CFG.bossEnrageRatio) amount *= this.boosts.gear.enraged * (1 + this.perks.execution / 100);
      if (target.breaks >= 3) {
        target.breaks = 0;
        // Each broken plate leaves a weak point. Repeated precision lets a
        // small army finish a tough encounter without bypassing weapon power.
        target.wounds = Math.min(5,target.wounds + 1);
        const bonus = Math.min(target.maxHp * 0.08,
          this.power * this.army * (1 + this.perks.boss / 100) * 7 * (1 + 0.25 * target.wounds) * (1 + this.perks.shatter / 100));
        amount += bonus;
        this.burst(target.x, target.y - this.bossHeight / 2, 24, '#ffe765', 'spark');
        this.spawnFloat(target.x, target.y - this.bossHeight * 0.6, `破甲 -${this.damageText(bonus)}`, '#ffe765', 28);
      }
      if (this.level >= 220 && target.hp < target.maxHp * 0.12) amount = target.hp;
      this.damageTotal += Math.min(target.hp, amount);
    }
    target.hp = Math.max(0, target.hp - amount);
    target.flash = 0.12;
    if ('count' in target) {
      const remaining = Math.min(target.count, Math.ceil(target.hp / target.unitHp));
      const down = target.count - remaining;
      if (down > 0) {
        this.recordKills(down);
        this.hordeFx.defeat(target.kind, target.x, target.y, down, this.k);
      }
      target.count = remaining;
      if (target.hp <= 0) this.killSquad(target);
      else this.burst(target.x, target.y - 25 * this.k, 5, color, 'spark');
    } else {
      this.burst(target.x, target.y - this.bossHeight * 0.5, 6, color, 'spark');
      if (target.hp <= 0) this.killBoss(target);
    }
  }

  private damageText(n: number) {
    return n >= 1e8 ? (n / 1e8).toFixed(1) + '亿' : n >= 1e4 ? (n / 1e4).toFixed(1) + '万' : String(Math.round(n));
  }

  private recordKills(count: number) {
    const prev = this.combo;
    if (this.level >= 260 && (this.kills % 100) + count >= 100) this.replenish(this.capacity * 0.02);
    this.kills += count;
    this.inspired = 2.5;
    if (this.gateBuffs.rally > 0) {
      this.rallyKills += count;
      const recruits = Math.min(this.capacity - this.army, Math.floor(this.rallyKills / 10));
      this.rallyKills %= 10;
      if (recruits > 0 && this.army > 0) {
        this.army += recruits;
        this.spawnFloat(this.armyX, this.armyY - 50 * this.k, `收编 +${recruits}`, '#97ffa4', 19);
      }
    }
    this.combo += count;
    this.comboLeft = this.comboWindow;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (Math.floor(prev / CFG.frenzyEvery) !== Math.floor(this.combo / CFG.frenzyEvery)) {
      this.frenzyLeft = this.frenzyDuration;
      this.burst(this.armyX, this.frontY, 14, '#ffb930', 'spark');
    }
    if ((prev < 10 && this.combo >= 10) || (prev < 25 && this.combo >= 25) ||
        Math.floor(prev / 50) !== Math.floor(this.combo / 50)) audio.combo(this.combo);
  }

  private killSquad(s: Squad) {
    s.dead = true;
    s.hp = 0;
    this.skillCharge = Math.min(1, this.skillCharge + (1.2 + this.perks.focus) / 100);
    const reward = Math.max(1, Math.round(s.maxCount * (0.32 + Math.min(0.24, this.distance / 2000))));
    this.gold += reward;
    this.burst(s.x, s.y - 20 * this.k, 6, '#ffe8b9', 'dust');
    this.burst(s.x, s.y - 20 * this.k, 4, '#ffe08a', 'coin');
    if (s.kind !== 'goblin') this.spawnFloat(s.x, s.y - 40 * this.k, `+${reward}金`, '#ffe08a', 17);
    audio.hit();
  }

  private killBoss(b: Boss) {
    b.dead = true;
    b.hp = 0;
    this.bossClearTimer = 1.7;
    this.recordKills(1);
    this.bosses++;
    const g = this.save.growth;
    const advancing = g.front === Math.floor(g.cleared / FRONT_SIZE);
    const conquered = this.stage > g.cleared && this.stage % FRONT_SIZE === 0;
    g.cleared = Math.max(g.cleared, this.stage);
    if (conquered) this.boosts = computeBoosts(this.save);
    if (advancing) g.front = Math.floor(g.cleared / FRONT_SIZE);
    if (this.level >= 16) this.replenish(this.capacity * 0.12);
    if (this.level >= 320) this.relics.ruby++;
    this.skillCharge = Math.min(1, this.skillCharge + (25 + this.perks.victory) / 100);
    this.squads = [];
    this.arrows.length = 0;
    b.rocks.length = 0;
    b.strike = null;
    const reward = 90 * (b.index + 1) + this.perks.tribute + (this.bosses === FRONT_SIZE ? this.supplyBonus : 0);
    this.gold += reward;
    this.shake = 1;
    this.hitStop = 0.12;
    this.flash = 0.8;
    audio.victory();
    this.burst(b.x, b.y - 100 * this.k, 40, '#ffe08a', 'spark');
    this.burst(b.x, b.y - 60 * this.k, 20, '#e8d7a8', 'dust');
    this.spawnFloat(b.x, b.y - 160 * this.k, `+${reward} 金币`, '#ffe08a', 30);
    this.checkpoint();
    this.hooks.toast(this.stage > this.openingCleared && this.stage % FRONT_SIZE === 0 ?
      `已解锁 ${frontName(this.stage / FRONT_SIZE)} · 下次可直达` : '首领已击败！');
    this.hooks.boss(null);
  }

  private spawnGateRow() {
    const count = 3;
    const total = this.roadW - 24 * this.k;
    const gw = total / count;
    const startX = this.cx - total / 2 + gw / 2;
    const effects: GateEffect[] = [];
    if (this.gateRows++ === 0 && !this.origin) {
      // Teach the three distinct opening choices without an early penalty.
      effects.push(this.rollGate(true, 0.4), this.rollGate(true, 0.1), this.rollGate(true, 0.6));
    } else {
      // Keep two recruitment rolls so a special banner doesn't starve small armies.
      const first = this.rollGate(true);
      const second = this.rollGate(true);
      const preferSecond = this.army < this.capacity && (second.kind === 'mul' && (first.kind !== 'mul' || second.value > first.value)
        || second.kind === 'add' && first.kind !== 'mul' && first.kind !== 'add');
      effects.push(preferSecond ? second : first, this.specialGate(), this.rollGate(false));
    }
    for (let i = 0; i < count; i++) {
      const index = Math.floor(this.rng() * effects.length);
      this.gates.push({
        id: ++this.gateId,
        x: startX + i * gw,
        w: gw,
        y: 0,
        effect: effects.splice(index, 1)[0],
        passed: false,
        flash: 0,
        seed: this.rng() * 10,
      });
    }
  }

  private specialGate(): GateEffect {
    const eligible = SPECIAL_KINDS.filter(kind => {
      if (kind === 'charge') return this.skillCharge < 0.6;
      if (kind === 'rally' && this.army >= this.capacity) return false;
      if (kind === 'split' && !roster(this.army).mages) return false;
      return this.gateBuffs[kind] <= 0;
    });
    let pool = eligible.filter(kind => !this.offeredGates.has(kind));
    if (!pool.length) {
      this.offeredGates.clear();
      pool = eligible;
    }
    const kind = pool[Math.floor(this.rng() * pool.length)] ?? 'frost';
    this.offeredGates.add(kind);
    const effect = { kind, good: true, ...SPECIAL_GATES[kind] };
    if (kind === 'pierce' && this.level >= 280) effect.note = '次击100%';
    if (kind === 'split' && this.level >= 200) effect.note = '侧球80%';
    return effect;
  }

  private rollGate(good: boolean, r = this.rng()): GateEffect {
    const army = Math.max(10, this.army);
    const gateMul = this.boosts.gate;
    if (good) {
      if (this.army >= this.capacity && r < 0.56) {
        const v = Math.round((20 + Math.min(100, this.distance * 0.06)) * gateMul * (1 + this.perks.bounty / 100));
        return { kind: 'gold', value: v, label: `+${v}金`, good: true, ...GATE_COLORS.gold, note: '金币' };
      }
      if (r < 0.32) {
        const c = GATE_COLORS.green;
        return { kind: 'mul', value: 2, label: '×2', good: true, ...c, note: '军团翻倍' };
      }
      if (r < 0.56) {
        const v = Math.max(8, Math.round(army * 0.5 * gateMul * (0.9 + this.rng() * 0.25))) + this.perks.recruit;
        return { kind: 'add', value: v, label: `+${v}`, good: true, ...GATE_COLORS.blue, note: '援军加入' };
      }
      if (r < 0.68 && this.eliteMul < this.eliteCap) {
        return { kind: 'elite', value: 1, label: '精锐', good: true, ...GATE_COLORS.gold, note: `伤害 +${35 + this.perks.elite}%` };
      }
      if (r < 0.8) {
        return { kind: 'rate', value: 1, label: '疾风', good: true, ...GATE_COLORS.teal, note: '射速 +45%' };
      }
      if (r < 0.9) {
        return { kind: 'shield', value: 1, label: '军盾', good: true, ...GATE_COLORS.steel, note: '战损 -45%' };
      }
      if (r < 0.97) {
        const v = Math.round((12 + this.distance * 0.09) * gateMul * (1 + this.perks.bounty / 100));
        return { kind: 'gold', value: v, label: `+${v}金`, good: true, ...GATE_COLORS.gold, note: '金币' };
      }
      return { kind: 'mul', value: 3, label: '×3', good: true, ...GATE_COLORS.gold, note: '军团三倍' };
    }
    if (r < 0.55) {
      return { kind: 'div', value: 2, label: '÷2', good: false, ...GATE_COLORS.red, note: '军团减半' };
    }
    const v = Math.max(6, Math.round(army * 0.38 * (0.9 + this.rng() * 0.25)));
    return { kind: 'sub', value: v, label: `-${v}`, good: false, ...GATE_COLORS.red, note: '损失士兵' };
  }

  private spawnWave() {
    // The first pack is already on the road. Stagger the back rank so a
    // successful burst opens a path but leaves the next wave in sight.
    const n = this.wave++;
    const first = n === 0;
    const rush = n % 5 === 4 || (n > 0 && this.nextBossAt - this.distance < 125);
    const side = this.waveRng() < 0.5 ? -1 : 1;
    const patterns = [[-127, 0, 127], [-135, 91], [-145, -42, 82], [-70, 64], [-144, 0, 144]];
    const lanes = patterns[n % patterns.length];
    const troops = Math.min(11, 4 + Math.floor(this.distance / 135));
    const offset = first ? this.frontY * 0.49 : 0;
    for (const lane of lanes) {
      const heavy = this.distance > 115 && Math.abs(lane) < 85 && (rush || n % 3 === 2);
      const y = offset - (Math.abs(lane) > 100 ? 42 : 0) * this.k;
      this.spawnSquad(lane * side, y, heavy ? 'orc' : 'goblin',
        heavy ? Math.ceil(troops * 0.65) : troops + Math.floor(this.waveRng() * 2));
    }
    if (rush) {
      const flankSize = this.distance >= 200 ? troops + 1 : troops;
      for (const lane of [-82, 82]) this.spawnSquad(lane, -120 * this.k, 'goblin', flankSize);
    } else if (this.stage >= 4 && n % 3 === 1) {
      // Once all four bosses have appeared, reinforce the lighter waves.
      this.spawnSquad(-65 * side, -105 * this.k, 'orc', 8);
    }
    if (this.distance > 130 && n % 4 === 2 && !this.squads.some(s => s.ranged && !s.dead)) {
      const archers = 4 + Math.min(4, this.stage);
      this.spawnSquad(142 * side, -110 * this.k, 'skeleton', archers);
      if (this.stage >= 2) this.spawnSquad(-142 * side, -150 * this.k, 'skeleton', archers);
    }
    const pace = 1 - 0.24 * clamp((this.distance - 100) / 350, 0, 1);
    this.enemyTimer = (first ? 0.48 : rush ? 1.38 : CFG.enemyEvery) * Math.max(0.67, pace - this.stage * 0.025);
  }

  private spawnSquad(lane = 0, y = 0, kind: Squad['kind'] = 'goblin', count = 4) {
    const firstStage = Math.min(this.distance, CFG.bossEvery);
    const later = this.distance - firstStage;
    const hp = CFG.squadHpBase + firstStage * CFG.squadHpPerMeter + Math.max(0, firstStage - 220) * 0.015 +
      later * 0.028 + Math.max(0, this.distance - 4 * CFG.bossEvery) * 0.062;
    const unitHp = hp * (kind === 'orc' ? 2.15 : kind === 'skeleton' ? 1.35 : 1) * squadPressure(this.stage);
    const raider = this.stage >= 4 && kind === 'goblin' && this.squadId % (this.stage >= 24 ? 4 : 7) === 0;
    const warden = this.stage >= 12 && kind === 'orc' && (this.stage >= 24 || this.squadId % 2 === 0);
    this.squads.push({
      elite: raider ? 'raider' : warden ? 'warden' : undefined,
      id: ++this.squadId,
      kind,
      x: this.cx + (lane + this.waveRng() * 16 - 8) * this.k,
      y, count, maxCount: count,
      hp: unitHp * count, maxHp: unitHp * count, unitHp,
      speed: raider ? 118 : kind === 'goblin' ? 52 : kind === 'orc' ? 30 : 12,
      ranged: kind === 'skeleton',
      fireCd: 1.2 + this.waveRng() * 0.8,
      bob: this.waveRng() * 6,
      dead: false,
      flash: 0,
    });
  }

  // ---------------- effects ----------------

  private burst(x: number, y: number, n: number, color: string, kind: Particle['kind']) {
    for (let i = 0; i < n; i++) {
      const a = this.fx() * Math.PI * 2;
      const sp = (30 + this.fx() * 120) * this.k;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30 * this.k,
        life: 0.4 + this.fx() * 0.5,
        max: 0.9,
        size: (1.6 + this.fx() * 3) * this.k,
        color,
        kind,
        rot: this.fx() * 6,
        vr: (this.fx() - 0.5) * 8,
        gravity: kind === 'dust' ? -10 : 180,
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  private spawnFloat(x: number, y: number, text: string, color: string, size: number) {
    this.floats.push({ x, y, text, color, life: 1.2, max: 1.2, size: size * this.k, vy: -46 * this.k });
    if (this.floats.length > 26) this.floats.shift();
  }

  private distanceToBoss(b: Boss, x: number, y: number) {
    const dx = Math.max(0, Math.abs(x - b.x) - this.bossHalfWidth);
    const dy = y - clamp(y, b.y - this.bossHeight, b.y - this.bossHeight * 0.08);
    return Math.hypot(dx, dy);
  }

  // Sweep the full segment travelled this tick. The lowest intersected row
  // blocks the shot even when a frame crosses several groups at once.
  private hitInColumn(x: number, from: number, to: number, radius: number, skipId?: number) {
    let target: Squad | Boss | undefined;
    let impactY = -Infinity;
    for (const s of this.squads) {
      if (s.dead || s.id === skipId || s.y <= 0 || Math.abs(x - s.x) > 100 * this.k) continue;
      const { baseH, cols, rows, spX, spY } = squadLayout(s, this.k);
      const halfDepth = (rows - 1) * spY / 2 + radius;
      const bottom = s.y + halfDepth;
      if (bottom < to || s.y - halfDepth - baseH > from || bottom <= impactY) continue;
      if (Math.abs(x - s.x) > cols * spX / 2 + radius) continue;
      impactY = bottom;
      target = s;
    }
    const b = this.boss;
    if (b && !b.dead && b.y >= this.bossY && Math.abs(x - b.x) <= this.bossHalfWidth + radius) {
      const bottom = b.y - this.bossHeight * 0.08 + radius;
      if (bottom > impactY && bottom >= to && b.y - this.bossHeight <= from) {
        impactY = bottom;
        target = b;
      }
    }
    if (target) return { target, y: Math.min(from, impactY) };
  }

  private arrowHit(a: Arrow, target: Squad | Boss) {
    const guarded = 'count' in target && target.elite === 'warden' && !a.magic;
    const armor = guarded ? (this.stage >= 36 ? 0.4 : 0.6) : 1;
    const sunshot = !a.magic && target.hp * 2 >= target.maxHp ? 1 + this.perks.sunshot / 100 : 1;
    this.damageTarget(target, (a.damage ?? 0) * armor * sunshot, a.magic ? '#dd9cff' : a.flame || a.pierce ? '#ff9f4b' : '#fff3c4');
  }

  private updateArrows(dt: number) {
    for (const a of this.arrows) {
      if (!a.ally && this.frozen) continue;
      const prev = a.t;
      a.t = Math.min(1, a.t + dt / a.dur);
      if (this.phase !== 'playing') continue;
      if (!a.ally) {
        if (a.t >= 1 && Math.abs(this.armyX - a.tx) < 46 * this.k)
          this.takeHit(Math.max(1, this.army * CFG.archerLoss * (1 + this.perks.cover / 100)), a.tx, a.ty);
        continue;
      }
      if (!a.damage) continue;
      if (a.reflected) {
        if (this.boss && !this.boss.dead) a.tx = this.boss.x;
        if (a.t >= 1 && this.boss && !this.boss.dead && this.distanceToBoss(this.boss, a.tx, a.ty) === 0) {
          this.damageTarget(this.boss, a.damage, '#fff3c4');
          if (this.level >= 140) this.gateBuffs.frost = Math.max(1.5, this.gateBuffs.frost);
          this.burst(a.tx, a.ty, 20, '#ffe483', 'spark');
          this.shake = Math.max(this.shake, 0.46);
          audio.clash();
        }
        continue;
      }
      const to = lerp(a.sy, a.ty, a.t);
      const radius = (a.magic ? 10 : 3) * this.k;
      let hit = this.hitInColumn(a.sx, lerp(a.sy, a.ty, prev), to, radius, a.piercedId);
      // Sweep the remainder of this frame too, so fast arrows can pierce two close ranks.
      if (hit && a.pierce && a.piercedId === undefined && 'count' in hit.target) {
        a.piercedId = hit.target.id;
        this.arrowHit(a, hit.target);
        if (!a.fullPierce) a.damage *= 0.6;
        hit = this.hitInColumn(a.sx, hit.y, to, radius, a.piercedId);
      }
      if (!hit) continue;
      a.t = 1;
      this.arrowHit(a, hit.target);
      if (a.magic) {
        const radius = 145 * this.k * (1 + this.perks.blast / 100);
        const splash = a.damage * 0.72 * (1 + this.perks.splash / 100);
        this.hordeFx.blast(a.sx, hit.y, radius, '#bc72ff');
        this.burst(a.sx, hit.y, 7, '#d67bff', 'ring');
        for (const s of this.squads) {
          if (s !== hit.target && !s.dead && s.y > 0 && Math.hypot(s.x - a.sx, s.y - hit.y) < radius)
            this.damageTarget(s, splash, '#eca6ff');
        }
        const b = this.boss;
        if (b && b !== hit.target && !b.dead && b.y >= this.bossY && this.distanceToBoss(b, a.sx, hit.y) < radius)
          this.damageTarget(b, splash, '#eca6ff');
      }
    }
    this.arrows = this.arrows.filter((a) => a.t < 1);
  }

  private updateParticles(dt: number) {
    this.hordeFx.update(dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 1 - dt * 1.6;
      p.rot += p.vr * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private updateFloats(dt: number) {
    for (const f of this.floats) {
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= 1 - dt * 1.2;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  private emitHud() {
    this.hooks.hud({
      rank: rankInfo(this.save.growth.merit),
      breaks: this.boss && this.boss.index >= 8 && !this.boss.dead ? this.boss.breaks : null,
      wounds: this.boss?.wounds ?? 0,
      inspired: this.inspired > 0,
      capacity: this.capacity,
      stage: this.stage,
      kills: this.kills,
      combo: this.combo,
      comboLeft: this.comboLeft,
      comboWindow: this.comboWindow,
      frenzyDuration: this.frenzyDuration,
      frenzyLeft: this.frenzyLeft,
      bosses: this.bosses,
      nextBossAt: this.nextBossAt,
      gatesPassed: this.gatesPassed,
      skillCharge: this.skillCharge,
      skillLeft: this.skillLeft,
      distance: Math.floor(this.distance),
      army: Math.ceil(this.army),
      gold: Math.floor(this.gold * this.boosts.gold),
      elite: this.eliteMul,
      rateLeft: Math.max(0, this.rateLeft),
      shieldLeft: Math.max(0, this.shieldLeft),
      gateBuffs: { ...this.gateBuffs },
      gateHint: this.gateHint(),
    });
  }

  private emitBoss() {
    if (this.phase === 'playing' && this.boss && !this.boss.dead) {
      this.hooks.boss({
        hp: Math.max(0, this.boss.hp),
        max: this.boss.maxHp,
        index: this.boss.index,
      });
    }
  }

  // ---------------- render ----------------

  private render() {
    const ctx = this.ctx;
    const { w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const shake = this.reducedMotion ? 0 : this.shake * this.shake;
    ctx.save();
    if (shake > 0.001) {
      ctx.translate((this.fx() - 0.5) * 22 * shake, (this.fx() - 0.5) * 18 * shake);
    }
    drawBackground(ctx, w, h, this.scroll, this.k, this.cx, this.roadW, this.time, this.distance, this.origin);

    if (this.boss) this.drawBoss(ctx, this.boss);

    // squads sorted by y
    const squads = [...this.squads].sort((a, b) => a.y - b.y);
    for (const s of squads) this.drawSquad(ctx, s);

    this.hordeFx.draw(ctx, this.reducedMotion);
    for (const g of this.gates) drawGate(ctx, g, this.k, this.time, this.inLane(g));
    if (this.army > 0) this.drawArmy(ctx);
    drawCounter(ctx, this.armyX, this.frontY, this.formationW, this.k, this.meleeCd, this.counterDelay);
    if (!this.boss || this.boss.y >= this.bossY) {
      drawSkill(ctx, this.tactic, this.skillLeft, this.cx, this.armyX, this.armyY, this.h, this.k);
    }
    for (const r of this.boss?.rocks ?? []) {
      const untilImpact = r.dur - r.t;
      drawHazard(ctx, r, this.armyX, this.k, this.frozen, this.immune && this.skillLeft > untilImpact,
        this.canParry(r.targetX, untilImpact), this.parryReady(untilImpact), this.movementBounds());
    }

    // arrows
    for (const a of this.arrows) this.drawArrow(ctx, a);

    // particles
    for (const p of this.particles) this.drawParticle(ctx, p);

    // floats
    for (const f of this.floats) {
      const alpha = Math.min(1, f.life / (f.max * 0.55));
      inkText(ctx, f.text, f.x, f.y, f.size, f.color, Math.max(2, f.size * 0.18), 'center', alpha);
    }
    const strike = this.boss?.strike;
    if (strike && this.army > 0) {
      drawStrike(ctx, strike, this.cx, this.armyX, this.armyY, this.k,
        this.frozen, this.immune && this.skillLeft > strike.dur - strike.t, this.movementBounds());
    }

    ctx.restore();

    if (!this.reducedMotion && this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, this.flash * 0.5);
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private drawArmy(ctx: Ctx) {
    const { n, cols, rows, height: unitH, spacingX, spacingY } = formation(this.army, this.k, this.h);
    const { knights, archers } = roster(n);
    const top = this.armyY - ((rows - 1) * spacingY) / 2;
    const charge = Math.sin(clamp((this.counterDelay - this.meleeCd) / 0.44, 0, 1) * Math.PI);

    const bobBase = Math.sin(this.time * 6) * 1.5 * this.k;
    const speedFactor = clamp(this.speedCur / (CFG.baseSpeed * this.k), 0, 1);

    // ground shadow for the whole formation
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#2e2419';
    ctx.beginPath();
    ctx.ellipse(this.armyX, this.armyY + 18 * this.k, Math.max(60 * this.k, this.formationW * 0.6), 24 * this.k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const cmdH = unitH * 1.23;
    const cY = top - unitH * 0.72 + bobBase;
    softShadow(ctx, this.armyX, cY, cmdH * 0.36, cmdH * 0.11, 0.25);
    drawUnitSprite(ctx, 'commander', Math.floor((this.time * 5) % 3), this.armyX, cY, cmdH, false, KINGS.indexOf(kingById(this.save.king)));
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, n - row * cols);
      const col = i % cols;
      const jx = (hash(i * 3.1) - 0.5) * spacingX * 0.35;
      const x = this.armyX + (col - (inRow - 1) / 2) * spacingX + jx;
      const kind: UnitKind = i < knights ? 'knight' : i < knights + archers ? 'archer' : 'mage';
      const y = top + row * spacingY - (kind === 'knight' ? charge * 42 * this.k : 0);
      const bob = Math.sin(this.time * 7 + i * 1.7) * 1.8 * this.k + bobBase;
      const frame = Math.floor((this.time * 7 + i * 0.6) % 3);
      const flip = hash(i * 5.3) > 0.5;

      const hh = unitH * (0.9 + hash(i * 2.2) * 0.16);
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#2e2419';
      ctx.beginPath();
      ctx.ellipse(x, y + 3 * this.k, hh * 0.22, hh * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(x, y + bob);
      if (speedFactor > 0.1) ctx.rotate(Math.sin(this.time * 7 + i) * 0.03 * speedFactor);
      drawUnitSprite(ctx, kind, frame, 0, 0, hh, flip);
      ctx.restore();
    }
  }

  private drawSquad(ctx: Ctx, s: Squad) {
    const isRanged = s.kind === 'skeleton';
    const { baseH, shown, cols, rows, spX, spY } = squadLayout(s, this.k);
    const top = s.y - ((rows - 1) * spY) / 2;
    const frame = Math.floor((s.bob + s.id) % 3);
    for (let i = 0; i < shown; i++) {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, shown - row * cols);
      const col = i % cols;
      const x = s.x + (col - (inRow - 1) / 2) * spX + (hash(i * 2.3 + s.id) - 0.5) * spX * 0.3;
      const y = top + row * spY + Math.sin(this.time * 7 + i + s.id) * 1.6 * this.k;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#2e2419';
      ctx.beginPath();
      ctx.ellipse(x, y + 3 * this.k, baseH * 0.2, baseH * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (s.flash > 0) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#fff3cf';
        ctx.beginPath();
        ctx.ellipse(x, y - baseH * 0.35, baseH * 0.35, baseH * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawUnitSprite(ctx, s.kind as UnitKind, frame, x, y, baseH, false);
    }
    if (this.gateBuffs.frost > 0) {
      ctx.save();
      ctx.translate(s.x, s.y - baseH * 0.45);
      ctx.scale(this.k, this.k);
      ctx.fillStyle = '#88ebff62';
      ctx.strokeStyle = '#dcffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, cols * spX * 0.55 / this.k, (baseH + (rows - 1) * spY) * 0.6 / this.k, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 14);
        ctx.moveTo(-4, 10);
        ctx.lineTo(0, 7);
        ctx.lineTo(4, 10);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (s.elite) {
      ctx.save();
      ctx.translate(s.x, top - baseH * 0.98 - 19 * this.k);
      ctx.scale(this.k, this.k);
      const shield = s.elite === 'warden';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#202042';
      ctx.fillStyle = shield ? '#3874ce' : '#c6442f';
      const plate = new Path2D('M0 -13L13 -8L12 4L0 15L-12 4L-13 -8Z');
      ctx.fill(plate);
      ctx.stroke(plate);
      ctx.fillStyle = '#fff6ba';
      ctx.fill(new Path2D(shield ? 'M-8 -6L0 -9L8 -6V2L0 10L-8 2ZM0 -5V5L5 0V-3Z' :
        'M-9 -9L0 -3L9 -9V-4L0 2L-9 -4ZM-8 0L0 5L8 0V4L0 10L-8 4Z'), 'evenodd');
      ctx.restore();
    }
    // hp bar
    if ((s.kind === 'orc' && s.hp < s.maxHp) || isRanged) {
      const bw = Math.max(44 * this.k, cols * spX * 0.9);
      const bx = s.x - bw / 2;
      const by = top - baseH * 1.12;
      ctx.save();
      ctx.fillStyle = 'rgba(46,36,25,0.75)';
      ctx.beginPath();
      ctx.roundRect(bx - 2, by - 2, bw + 4, 7 * this.k + 4, 4);
      ctx.fill();
      ctx.fillStyle = '#d9c49a';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 7 * this.k, 3);
      ctx.fill();
      ctx.fillStyle = isRanged ? '#7b5aa6' : '#c0543a';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * clamp(s.hp / s.maxHp, 0, 1), 7 * this.k, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBoss(ctx: Ctx, b: Boss) {
    const h = this.bossHeight;
    const fall = b.dead ? clamp((1.7 - this.bossClearTimer) / 0.64, 0, 1) : 0;
    if (fall === 1) return;
    const bob = Math.sin(b.t * 2) * 3 * this.k;
    softShadow(ctx, b.x, b.y + 8 * this.k, 90 * this.k, 24 * this.k, 0.26 * (1 - fall));
    ctx.save();
    ctx.globalAlpha = 1 - fall * fall;
    ctx.translate(b.x, b.y + bob);
    if (!this.reducedMotion && fall) {
      ctx.translate(0, -Math.sin(fall * Math.PI) * h * 0.1);
      ctx.rotate(fall * -0.54);
      ctx.scale(1 - fall * 0.3, 1 - fall * fall * 0.56);
    }
    ctx.rotate(b.club * 0.22);
    if (b.flash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.45, h * 0.38, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawUnitSprite(ctx, 'troll', Math.floor(b.t * 3) % 3, 0, 0, h, false, b.index);
    ctx.restore();
  }

  private drawArrow(ctx: Ctx, a: Arrow) {
    const t = clamp(a.t, 0, 1);
    const mx = (a.sx + a.tx) / 2;
    const my = a.arc ? Math.min(a.sy, a.ty) - a.arc : (a.sy + a.ty) / 2;
    const x = (1 - t) * (1 - t) * a.sx + 2 * (1 - t) * t * mx + t * t * a.tx;
    const y = (1 - t) * (1 - t) * a.sy + 2 * (1 - t) * t * my + t * t * a.ty;
    if (a.reflected) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 9; i >= 1; --i) {
        const u = Math.max(0, t - i * 0.028);
        const v = 1 - u;
        ctx.globalAlpha = (10 - i) / 10;
        ctx.strokeStyle = i > 4 ? '#ff9636' : '#fff680';
        ctx.lineWidth = (10 - i) * 3.2 * this.k;
        ctx.beginPath();
        ctx.moveTo(lerp(a.sx, a.tx, u), v * v * a.sy + 2 * v * u * my + u * u * a.ty);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.restore();
      drawRock(ctx, x, y, this.k, -t, '#ffd151');
      return;
    }
    const dx = 2 * (1 - t) * (mx - a.sx) + 2 * t * (a.tx - mx);
    const dy = 2 * (1 - t) * (my - a.sy) + 2 * t * (a.ty - my);
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    if (a.magic) {
      const k = this.k * (a.sideOrb ? 0.74 : 1);
      const tail = ctx.createLinearGradient(-90 * k, 0, 0, 0);
      tail.addColorStop(0, '#6d31ea00');
      tail.addColorStop(1, a.sideOrb ? '#ff73ca' : '#db82ff');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(-90 * k, 0);
      ctx.lineTo(0, -10 * k);
      ctx.arc(0, 0, 10 * k, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = '#fff7fd';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (a.ally) {
      const glow = this.frenzyLeft > 0 || a.pierce || a.flame;
      const trail = ctx.createLinearGradient(-46 * this.k, 0, 0, 0);
      trail.addColorStop(0, glow ? '#ff6d1900' : '#ffed9d00');
      trail.addColorStop(1, a.flame ? '#ff3116' : a.pierce ? '#ff772f' : glow ? '#ffb019' : '#fffeba');
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(-46 * this.k, 0);
      ctx.lineTo(3 * this.k, (glow ? -4 : -2) * this.k);
      ctx.lineTo(3 * this.k, (glow ? 4 : 2) * this.k);
      ctx.fill();
    }
    ctx.strokeStyle = a.ally ? '#5a4026' : '#3a2a1e';
    ctx.lineWidth = 1.8 * this.k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9 * this.k, 0);
    ctx.lineTo(5 * this.k, 0);
    ctx.stroke();
    ctx.fillStyle = a.ally ? '#e6b64c' : '#b4472f';
    ctx.beginPath();
    ctx.moveTo(7 * this.k, 0);
    ctx.lineTo(2 * this.k, -3 * this.k);
    ctx.lineTo(2 * this.k, 3 * this.k);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = a.ally ? '#f4e6c6' : '#d9b97e';
    ctx.beginPath();
    ctx.moveTo(-9 * this.k, 0);
    ctx.lineTo(-13 * this.k, -3 * this.k);
    ctx.moveTo(-9 * this.k, 0);
    ctx.lineTo(-13 * this.k, 3 * this.k);
    ctx.stroke();
    ctx.restore();
  }

  private drawParticle(ctx: Ctx, p: Particle) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    if (p.kind === 'spark') {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.4, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.4, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'coin') {
      ctx.fillStyle = '#e6b64c';
      ctx.strokeStyle = '#8a5a24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.6 - a), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'leaf') {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (p.kind === 'dust' ? 1 + (1 - a) * 0.8 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- input ----------------

  private bindInput() {
    const setTarget = (clientX: number) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const bounds = this.movementBounds();
      this.targetX = clamp(x, bounds.left, bounds.right);
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (this.phase !== 'playing' || this.activePointer !== null || e.button !== 0) return;
      this.activePointer = e.pointerId;
      setTarget(e.clientX);
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.activePointer !== e.pointerId || this.phase !== 'playing') return;
      setTarget(e.clientX);
    });
    const up = (e: PointerEvent) => {
      if (this.activePointer === e.pointerId) this.activePointer = null;
    };
    this.canvas.addEventListener('lostpointercapture', up);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', () => {
      this.activePointer = null;
      this.keyLeft = this.keyRight = false;
    });
    window.addEventListener('keydown', (e) => {
      if (this.phase !== 'playing' || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyLeft = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyRight = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyLeft = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyRight = false;
    });
  }

  // ---------------- test bridge ----------------

  snapshot() {
    const strike = this.boss?.strike;
    const from = rankInfo(this.openingMerit);
    const to = rankInfo(this.save.growth.merit);
    const bounds = this.movementBounds();
    return {
      growth: {
        ...to, merit: Math.floor(this.save.growth.merit),
        startLevel: from.level,
        damageGain: (rankDamage(to.level+to.fraction) / rankDamage(from.level+from.fraction) - 1) * 100,
        gained: Math.floor(this.save.growth.merit) - Math.floor(this.openingMerit),
        capacity: this.capacity, cleared: this.save.growth.cleared, startCleared: this.openingCleared,
        front: this.origin / FRONT_SIZE, stage: this.stage, revived: this.revived,
        supplyBonus: Math.floor(this.supplyBonus * this.boosts.gold),
        seconds: Math.floor(this.save.growth.seconds), forge: { ...this.save.growth.forge },
      },
      volleys: this.volleys, attackCooldown: this.fireTimer,
      shots: this.arrows.filter(a => a.ally && !a.reflected).length,
      combo: this.combo, comboLeft: this.comboLeft, bestCombo: this.bestCombo, frenzyLeft: this.frenzyLeft,
      wave: this.wave,
      visibleEnemies: this.squads.reduce((total,s) => total + (!s.dead && s.y > 0 ? s.count : 0), 0),
      seed: this.seed,
      tactic: this.tactic,
      relics: { ...this.relics },
      bosses: this.bosses,
      nextBossAt: this.nextBossAt,
      gatesPassed: this.gatesPassed,
      skillCharge: this.skillCharge,
      skillLeft: this.skillLeft,
      melee: { ...roster(this.army), attacks: this.meleeAttacks, parries: this.parries, cooldown: this.meleeCd },
      rocks: this.boss?.rocks.filter((r) => !r.landed).map((r) => ({
        x: Math.round(r.targetX), radius: ROCK_RADIUS * this.k, parryRadius: PARRY_RADIUS * this.k, parry: this.canParry(r.targetX, r.dur - r.t), secondsLeft: r.dur - r.t,
      })) ?? [],
      strike: strike && strike.t < strike.dur && this.army > 0 ? {
        kind: strike.kind,
        safeLeft: Math.max(bounds.left, this.cx + strike.safeLeft * this.k),
        safeRight: Math.min(bounds.right, this.cx + strike.safeRight * this.k),
        safe: inSafeLane(strike, (this.armyX - this.cx) / this.k),
        secondsLeft: strike.dur - strike.t,
      } : null,
      lanes: this.gates.filter((g) => !g.passed).map((g) => ({
        x: Math.round(g.x), y: Math.round(g.y), good: g.effect.good, label: g.effect.label,
      })),
      phase: this.phase,
      distance: Math.floor(this.distance),
      army: Math.ceil(this.army),
      gold: Math.floor(this.gold),
      kills: this.kills,
      gates: this.gates.length,
      gateLabels: this.gates.map((g) => g.effect.label),
      enemies: this.squads.length,
      boss: this.boss ? { index: this.boss.index, variant: this.boss.index % 4 + (this.boss.index >= 48 ? 4 : 0), hp: Math.round(this.boss.hp), max: Math.round(this.boss.maxHp), dead: this.boss.dead, breaks: this.boss.breaks } : null,
      eliteMul: this.eliteMul,
      rateLeft: this.rateLeft,
      shieldLeft: this.shieldLeft,
      gateBuffs: { ...this.gateBuffs },
      rallyKills: this.rallyKills,
      king: this.save.king, kingStars: this.save.stars[this.save.king],
      upgrades: { ...this.save.levels },
      road: Math.round(this.roadW),
      armyX: Math.round(this.armyX),
      targetX: Math.round(this.targetX),
      size: { w: Math.round(this.w), h: Math.round(this.h) },
      fps: Math.round(this.fps),
      renderMs: Math.round(this.renderMs * 10) / 10,
    };
  }

  step(ms: number) {
    if (this.phase !== 'playing' && this.phase !== 'dying') return;
    const total = Math.max(0, Math.min(20000, ms));
    let left = total;
    while (left > 0 && (this.phase === 'playing' || this.phase === 'dying')) {
      const dt = Math.min(0.016, left / 1000);
      this.time += dt;
      this.update(dt);
      left -= dt * 1000;
    }
    this.render();
    this.emitHud();
    this.emitBoss();
  }

  setSeed(seed: number) {
    this.fixedSeed = true;
    this.seed = seed;
    this.rng = mulberry32(seed);
  }

  resetForTest() {
    this.startRun(this.seed);
  }

  /** Force a gate row for deterministic tests. */
  forceGate(kind: 'good' | 'bad' = 'good') {
    const effect = this.rollGate(kind === 'good');
    this.gates.push({
      id: ++this.gateId,
      x: this.armyX,
      w: 120 * this.k,
      y: this.armyY - 12 * this.k,
      effect,
      passed: false,
      flash: 0,
      seed: 1,
    });
  }
}
