import type { Tactic } from './legion';
import { COMMAND_STEP, campPower, campQuote, CFG, TRAINING, UPGRADES, type UpgradeDef, type UpgradeId, type PerkId } from './config';
import { KINGS, GUARANTEE, STAR_CAP, kingById, kingBonus } from './kings';
import { equipment, FRONT_SIZE, growthFrom, rankAt, rankDamage, rankInfo, STANDARDS, traits, WEAPONS, type Growth } from './progression';

export interface ScoreEntry {
  name: string;
  dist: number;
  kills: number;
  date: number;
}

const SAVE_VERSION = 4;

export interface SaveData {
  v: typeof SAVE_VERSION;
  stars: Record<string, number>;
  shards: Record<string, number>;
  king: string;
  freeDraw: boolean;
  pity: number;
  gold: number;
  name: string;
  levels: Record<UpgradeId, number>;
  best: number;
  scores: ScoreEntry[];
  muted: boolean;
  tactic: Tactic;
  growth: Growth;
  ads: { day:string; draw:number; double:number };
}

const KEY = 'kingdom-expedition.v1';
const BACKUP = KEY + '.backup';
export let saveWarning = '';
let readOnly = false;

export function defaultSave(): SaveData {
  return {
    v: SAVE_VERSION,
    stars: { heart: 1 },
    shards: {},
    king: 'heart',
    freeDraw: true,
    pity: 0,
    gold: CFG.startGold,
    name: '无名远征军',
    levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])) as SaveData['levels'],
    best: 0,
    scores: [],
    muted: false,
    tactic: 'guard',
    growth: growthFrom(),
    ads: {day:'',draw:0,double:0},
  };
}

function integer(value: unknown, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;
}

export function loadSave(): SaveData {
  saveWarning = '';
  readOnly = false;
  for (const key of [KEY, BACKUP]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || !data.levels) continue;
      if (data.v > SAVE_VERSION) {
        readOnly = true;
        saveWarning = '存档版本较新，请使用新版游戏。当前进度不会保存。';
        return defaultSave();
      }
      if (key === BACKUP) saveWarning = '已从备份恢复进度';
      const base = defaultSave();
      // V1 used the same key. Its six upgrade IDs stay intact and the new
      // collection starts with the original commander and a free draw.
      if (data.v === 2 || data.v === 3 || data.v === 4) {
        for (const k of KINGS.slice(1)) {
          const stars = integer(data.stars?.[k.id], STAR_CAP);
          if (stars) base.stars[k.id] = stars;
          const shards = data.v >= 3 ? integer(data.shards?.[k.id]) : 0;
          if (shards) base.shards[k.id] = shards;
        }
        const id = kingById(data.king).id;
        if (base.stars[id]) base.king = id;
        base.freeDraw = data.freeDraw === true;
        base.pity = integer(data.pity, GUARANTEE - 1);
      }
      for (const up of UPGRADES) {
        base.levels[up.id] = integer(data.levels[up.id], up.max);
      }
      base.gold = integer(data.gold);
      if (typeof data.ads?.day === 'string') base.ads = {
        day:data.ads.day, draw:integer(data.ads.draw,5), double:integer(data.ads.double,10),
      };
      base.name = typeof data.name === 'string' && data.name.trim() ? data.name.slice(0, 10) : base.name;
      base.best = integer(data.best);
      if (data.v === 4) base.growth = growthFrom(data.growth);
      // Legacy records at an exact boss distance need not be a victory.
      else base.growth.cleared = Math.max(0, Math.min(10000, Math.floor((base.best - 1) / CFG.bossEvery)));
      base.scores = Array.isArray(data.scores)
        ? (data.scores as ScoreEntry[])
            .filter((s) => s && typeof s.name === 'string' && Number.isFinite(s.dist))
            .map((s) => ({
              name: String(s.name).slice(0, 10),
              dist: Math.max(0, Math.floor(Number(s.dist))),
              kills: Math.max(0, Math.floor(Number(s.kills ?? 0))),
              date: Number(s.date ?? Date.now()),
            }))
            .sort((a, b) => b.dist - a.dist)
            .slice(0, 10)
        : [];
      base.muted = Boolean(data.muted);
      if (data.tactic === 'volley' || data.tactic === 'nova') base.tactic = data.tactic;
      return base;
    } catch {
      saveWarning = '无法读取存档，请检查浏览器存储';
    }
  }
  if (saveWarning) readOnly = true;
  return defaultSave();
}

export function persist(save: SaveData) {
  if (readOnly) return false;
  try {
    const previous = localStorage.getItem(KEY);
    if (previous) {
      let valid = false;
      try {
        const prior = JSON.parse(previous);
        if (prior?.v > SAVE_VERSION) return false;
        valid = !!prior?.levels;
      } catch { /* Keep the good backup if the primary was corrupt. */ }
      if (valid) localStorage.setItem(BACKUP, previous);
    }
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export interface Boosts {
  level: number;
  gear: ReturnType<typeof equipment>;
  perks: Record<PerkId, number>;
  startArmy: number;
  damage: number;
  fireRate: number;
  gate: number;
  gold: number;
  armor: number;
}

export function trainCamp(save: SaveData, def: UpgradeDef, count: number) {
  const { cost, end } = campQuote(def, save.levels[def.id], count);
  if (!cost || save.gold < cost) return;
  return { ...save, gold: save.gold - cost, levels: { ...save.levels, [def.id]: end } };
}

export function permanentDamage(save: SaveData) {
  const rank = rankInfo(save.growth.merit);
  return (1 + 0.12 * save.levels.blade) * rankDamage(rank.level + rank.fraction)
    * (1 + campPower(save.levels.command) * COMMAND_STEP / 100);
}

export function boosts(save: SaveData): Boosts {
  const level = rankAt(save.growth.merit);
  const perks = Object.fromEntries(TRAINING.map(([id,,,,step]) =>
    [id, step * campPower(save.levels[id])])) as Boosts['perks'];
  const king = kingById(save.king);
  perks[king.perk] += kingBonus(king, save.stars[king.id]);
  const { forge } = save.growth;
  const gear = equipment(save.growth, level);
  gear.capacity += perks.ranks;
  perks.splash += perks.echo;
  perks.skill += perks.surge;
  for (const [id, amount] of STANDARDS.slice(0, Math.floor(save.growth.cleared / FRONT_SIZE))) {
    perks[id] += amount;
  }
  for (const weapon of WEAPONS) {
    const bonus = forge[weapon.id] * weapon.step;
    switch (weapon.id) {
      case 'bow': perks.arrow += bonus; break;
      case 'wand': perks.spell += bonus; break;
      case 'sword': perks.cleave += bonus; perks.reflect += bonus; break;
      case 'drum': perks.skill += bonus; break;
      case 'spear': perks.boss += bonus; break;
    }
  }
  perks.blast += traits(forge.wand) * 10;
  perks.recharge += traits(forge.drum) * 12;
  return {
    level, gear, perks,
    startArmy: Math.min(gear.capacity, CFG.armyBase + CFG.armyPerLevy * save.levels.levy + gear.recruits),
    damage: permanentDamage(save),
    fireRate: (1 + 0.07 * save.levels.rapid) * (1 + perks.cadence / 100),
    gate: 1 + 0.1 * save.levels.banner,
    gold: 1 + 0.15 * save.levels.purse,
    armor: Math.pow(0.94, save.levels.iron) * (1 + perks.resilience / 100),
  };
}

export function addScore(save: SaveData, entry: ScoreEntry) {
  save.scores.push(entry);
  save.scores.sort((a, b) => b.dist - a.dist);
  save.scores = save.scores.slice(0, 10);
  if (entry.dist > save.best) save.best = entry.dist;
}
