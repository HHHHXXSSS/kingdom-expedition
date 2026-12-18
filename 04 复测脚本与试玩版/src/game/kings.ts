import { amountText, TRAINING, type PerkId } from './config';
import type { SaveData } from './save';

export const RARITIES = ['初始', '稀有', '史诗', '传说'];
// Rows follow RARITIES. Columns are recruitment and upgrades to 2–5 stars.
const SHARD_COSTS = [
  [],
  [20, 10, 15, 25, 40],
  [30, 15, 25, 40, 60],
  [40, 20, 30, 50, 80],
] as const;
const TALENT_PERCENT = [100, 125, 150, 180, 215] as const;
const RECRUIT_EXTRA = [0, 1, 2, 3, 5] as const;
export const STAR_CAP = TALENT_PERCENT.length;
export const SHARD_CHANCE = 0.5;
export const SHARD_DROP = 5;
export const DUPLICATE_SHARDS = 10;
export const GUARANTEE = 60;
const LEGENDARY_RATE = 2;
const EPIC_RATE = 25;
export const TIER_RATES = [0, 100 - EPIC_RATE - LEGENDARY_RATE, EPIC_RATE, LEGENDARY_RATE] as const;

function king<Id extends string>(id: Id, name: string, tier: number, perk: PerkId, value: number) {
  return { id, name: name + '国王', tier, perk, value };
}

export const KINGS = [
  king('heart', '赤心', 0, 'boss', 0),
  king('pine', '苍松', 1, 'recruit', 2),
  king('stone', '岩盾', 1, 'contact', -6),
  king('plume', '赤羽', 1, 'arrow', 6),
  king('amethyst', '紫晶', 1, 'spell', 7),
  king('harvest', '金穗', 1, 'bounty', 24),
  king('tide', '潮汐', 1, 'recharge', 6),
  king('wolf', '白狼', 2, 'cleave', 14),
  king('moon', '霜月', 2, 'blast', 12),
  king('bolt', '雷霆', 2, 'skill', 10),
  king('jade', '翠翼', 2, 'reflect', 18),
  king('sun', '曜阳', 3, 'boss', 16),
  king('cosmos', '星海', 3, 'opening', 16),
];
export type King = typeof KINGS[number];
export function kingById(id: string) {
  return KINGS.find(k => k.id === id) ?? KINGS[0];
}

export function kingBonus(k: King, stars: number) {
  const index = Math.max(1, Math.min(STAR_CAP, stars)) - 1;
  return k.perk === 'recruit' ? k.value + RECRUIT_EXTRA[index] : k.value * TALENT_PERCENT[index] / 100;
}

export function talent(k: King, stars: number) {
  if (!k.tier) return '初始统帅，无额外加成';
  const [, , , label, , unit] = TRAINING.find(row => row[0] === k.perk)!;
  return label + ' ' + amountText(kingBonus(k, stars), unit);
}

export function shardProgress(save: SaveData, k: King) {
  const stars = save.stars[k.id] ?? 0;
  const owned = save.shards[k.id] ?? 0;
  const cost = SHARD_COSTS[k.tier][stars] ?? 0;
  return { stars, owned, cost, ready: cost > 0 && owned >= cost };
}

export function readyKing(save: SaveData) {
  const ready = KINGS.filter(k => shardProgress(save, k).ready);
  return ready.find(k => !save.stars[k.id]) ?? ready[0];
}

export function spendShards(save: SaveData, k: King): SaveData | undefined {
  const { stars, owned, cost, ready } = shardProgress(save, k);
  if (!ready) return;
  const shards = { ...save.shards };
  if (owned === cost) delete shards[k.id];
  else shards[k.id] = owned - cost;
  return { ...save, stars: { ...save.stars, [k.id]: stars + 1 }, shards };
}

export type Pull = { king: King, kind: 'king' | 'shards' | 'duplicate', shards: number };
export function drawPrice(save: SaveData, count: 1 | 10) {
  return count === 10 ? 540 : save.freeDraw ? 0 : 60;
}

// Resolve an entire batch on a copy so a failed save never spends coins.
export function summon(save: SaveData, count: 1 | 10, random = Math.random) {
  const price = drawPrice(save, count);
  if (save.gold < price) return;
  const next = { ...save, stars: { ...save.stars }, shards: { ...save.shards }, gold: save.gold - price };
  if (count === 1) next.freeDraw = false;
  const pulls: Pull[] = [];
  for (let i = 0; i < count; i++) {
    const roll = random() * 100;
    const legendaryDue = next.pity >= GUARANTEE - 1;
    const epicDue = i === 9 && !pulls.some(p => p.kind !== 'shards' && p.king.tier >= 2);
    const tier = legendaryDue || roll < LEGENDARY_RATE ? 3
      : epicDue || roll < LEGENDARY_RATE + EPIC_RATE ? 2 : 1;
    const pool = KINGS.filter(k => k.tier === tier);
    const king = pool[Math.floor(random() * pool.length)];
    // Only whole cards satisfy guarantees, even when converted on receipt.
    const isShards = price > 0 && !legendaryDue && !epicDue && random() < SHARD_CHANCE;
    next.pity = tier === 3 && !isShards ? 0 : next.pity + 1;
    const kind = isShards ? 'shards' : next.stars[king.id] ? 'duplicate' : 'king';
    const shards = kind === 'shards' ? SHARD_DROP : kind === 'duplicate' ? DUPLICATE_SHARDS : 0;
    if (shards) next.shards[king.id] = (next.shards[king.id] ?? 0) + shards;
    else next.stars[king.id] = 1;
    pulls.push({ king, kind, shards });
  }
  return { next, pulls };
}
