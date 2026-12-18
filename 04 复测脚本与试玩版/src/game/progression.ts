import type { SaveData } from './save';
import { ARMY_CAP } from './legion';
import { amountText, TRAINING, type PerkId } from './config';

// Only combat produces merit. After the opening ranks, the interval plateaus,
// so levelling never slows to a crawl, even after the last awakening.
export const BASE_MERIT = 8;
export const ACTIVE_MERIT = 4;
const MAX_STEPS = 130;
const LAST_COST = 180 + MAX_STEPS * 22;

export function meritFor(level: number) {
  const n = Math.max(0, level - 1);
  const ramp = Math.min(n, MAX_STEPS);
  return ramp * (180 + 11 * (ramp - 1)) + (n - ramp) * LAST_COST;
}

export function rankAt(merit: number) {
  const excess = merit - meritFor(MAX_STEPS + 1);
  if (excess >= 0) return MAX_STEPS + 1 + Math.floor(excess / LAST_COST);
  return 1 + Math.floor((Math.sqrt(169 ** 2 + 44 * merit) - 169) / 22);
}

export function rankInfo(merit: number) {
  const level = rankAt(merit);
  const floor = meritFor(level);
  const needed = meritFor(level + 1) - floor;
  return { level, earned: Math.floor(merit - floor), needed, fraction: (merit - floor) / needed };
}

export function rankDamage(level: number) {
  // Use a linear tail for extremely old saves. No overflow or hard level cap.
  return 1.0125 ** Math.min(419, level - 1) * (1 + Math.max(0, level - 420) * 0.0125);
}

export const AWAKENINGS = [
  [3, '先锋盾', 'shield', '出征时获得 1 次圣佑，抵挡一次攻击'],
  [8, '集结令', 'army', '释放战技立即补充兵力上限的 4%'],
  [16, '凯旋', 'flag', '击败首领后补充兵力上限的 12%'],
  [26, '战意', 'sword', '狂热期间全军伤害额外提高 25%'],
  [38, '贯穿箭', 'bow', '弓手每齐射 4 轮，第 4 轮自带穿云'],
  [50, '双子星', 'star', '法师每普攻 3 次，第 3 次自带分裂'],
  [65, '回震', 'shield', '骑士反击和反弹的冷却缩短至 0.95 秒'],
  [82, '禁卫军', 'helm', '精锐伤害上限从 +105% 提高到 +150%'],
  [100, '乘风', 'banner', '每次释放战技获得至少 5 秒疾风'],
  [120, '不屈', 'crown', '每局首次全灭时恢复 35% 兵力，获得 2 次圣佑'],
  [140, '碎甲', 'sword', '反弹投石伤害翻倍，命中后冰封 1.5 秒'],
  [160, '冬幕', 'shard', '每穿过 5 面增益旗，冰封敌军 2 秒'],
  [180, '圣火', 'star', '释放战技时同时获得 1 次圣佑，最多积攒 3 次'],
  [200, '群星', 'star', '法师每次普攻都带分裂，穿过分裂旗后侧球伤害提高至 80%'],
  [220, '决胜', 'sword', '首领生命低于 12% 时，下一次命中直接斩杀'],
  [240, '神速', 'bow', '狂热期间弓手额外增加 35% 射速'],
  [260, '御林军', 'army', '每击破 100 名敌人补充兵力上限的 2%'],
  [280, '长虹', 'bow', '每轮齐射都能穿云，穿过穿云旗后次击伤害提高至 100%'],
  [300, '永昼', 'shield', '首领入场时获得至少 8 秒军盾'],
  [320, '王者之师', 'crown', '每次击败首领额外获得一颗赤焰宝石'],
  [340, '破晓', 'banner', '战技伤害额外提高 50%，释放时冰封敌军 1 秒'],
] as const;

export const WEAPONS = [
  { id: 'bow', name: '逐日长弓', icon: 'bow', stat: '弓箭伤害', step: 3, trait: '烈焰箭', effect: (n:number) => `每 ${BOW_PERIOD[n]} 轮齐射打出双倍伤害` },
  { id: 'wand', name: '月泉法杖', icon: 'star', stat: '法术伤害', step: 3, trait: '星涌', effect: (n:number) => `法术爆炸半径 +${n*10}%` },
  { id: 'sword', name: '狮心战刃', icon: 'sword', stat: '反击与反弹', step: 5, trait: '重铠', effect: (n:number) => `近战碰撞战损 -${n*6}%` },
  { id: 'drum', name: '雷鸣战鼓', icon: 'banner', stat: '战技伤害', step: 4, trait: '振奋', effect: (n:number) => `自然充能 +${n*12}%` },
  { id: 'spear', name: '破城长枪', icon: 'helm', stat: '对首领伤害', step: 3, trait: '破阵', effect: (n:number) => `对狂暴首领额外增伤 ${n*12}%` },
  { id: 'flag', name: '王城军旗', icon: 'flag', stat: '兵力上限', step: 1, trait: '募兵', effect: (n:number) => `每面增益旗再补充 ${n*2} 人` },
] as const;
export type WeaponId = typeof WEAPONS[number]['id'];
export const TEMPER = [10, 40, 80, 120];
export const FORGE_MAX = 150;
export const FRONT_SIZE = 4;

export const BOW_PERIOD = [0, 8, 6, 5, 4];

export interface Growth {
  merit: number;
  seconds: number;
  forge: Record<WeaponId, number>;
  cleared: number; // Highest boss actually beaten, independent of distance.
  front: number;
}

export function growthFrom(data?: Partial<Growth>): Growth {
  function valid(n: unknown, max: number) {
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0,n)) : 0;
  }
  const cleared = Math.floor(valid(data?.cleared, 10000));
  const forge = Object.fromEntries(WEAPONS.map(w =>
    [w.id, Math.floor(valid(data?.forge?.[w.id], FORGE_MAX))])) as Growth['forge'];
  return {
    merit: valid(data?.merit, 1e12), seconds: valid(data?.seconds, 1e11), forge, cleared,
    front: Math.floor(valid(data?.front, Math.floor(cleared / FRONT_SIZE))),
  };
}

export function traits(level: number) {
  return TEMPER.filter(t => level >= t).length;
}

export function forgeCost(level: number) {
  return 180 + 44 * level + 3 * level * level + 30 * Math.max(0, level - 80) ** 2;
}

// Quote and purchase share exactly the same calculation, including a partial
// batch at the cap. Never take the player's last coins for a smaller batch.
export function forgeQuote(level: number, count: number) {
  const end = Math.min(FORGE_MAX, level + count);
  let cost = 0;
  for (let n = level; n < end; n++) cost += forgeCost(n);
  return { cost, end };
}

export function forgeWeapon(save: SaveData, id: WeaponId, count: number): SaveData | undefined {
  if (!WEAPONS.some(w => w.id === id) || ![1,5,10].includes(count)) return;
  const { forge } = save.growth;
  const { cost, end } = forgeQuote(forge[id], count);
  if (!cost || save.gold < cost) return;
  return { ...save, gold: save.gold - cost, growth: { ...save.growth, forge: { ...forge, [id]: end } } };
}

export function equipment(growth: Growth, level: number) {
  const f = growth.forge;
  return {
    capacity: ARMY_CAP + Math.floor((level - 1) / 3) + f.flag,
    recruits: Math.floor((level - 1) / 4) + Math.floor(f.flag / 2),
    flameEvery: BOW_PERIOD[traits(f.bow)],
    closeArmor: 1 - traits(f.sword) * 0.06,
    enraged: 1 + traits(f.spear) * 0.12,
    flagMen: traits(f.flag) * 2,
  };
}

// These are world milestones, never functions of player power. Old battlefields
// stay easy when the legion comes back stronger.
export const FRONTS = [
  ['翠叶边境', '新兵从林间大道出发', '#4d9363'],
  ['金穗丘陵', '先锋队突入前排', '#c47738'],
  ['星河渡口', '游弋首领开始横移', '#5865ad'],
  ['霜雪关隘', '盾卫抵御远程攻击', '#387e9c'],
  ['赤枫要塞', '骷髅弓手散射', '#b64840'],
  ['幽兰峡谷', '首领施展流沙陷阱', '#904e9d'],
  ['翡翠古道', '突击队与盾卫混编', '#248779'],
  ['落日荒原', '首领横移加快', '#b25731'],
  ['暮光密林', '弓手齐射更频繁', '#474a8c'],
  ['极光雪线', '盾卫加固护甲', '#37748b'],
  ['龙焰山口', '狂暴后援军增多', '#af4245'],
  ['永夜王庭', '首领连用流沙陷阱', '#693b91'],
  ['青藤王陵', '远古禁卫镇守王陵', '#437454'],
  ['麦浪要冲', '两翼突击队夹击', '#a36728'],
  ['银月渡口', '游弋首领掩护弓手', '#485aa7'],
  ['白熊雪径', '重甲盾卫拦路', '#47739d'],
  ['丹霞战场', '骷髅弓手交叉射击', '#a73e48'],
  ['昏星神殿', '流沙封锁行军路线', '#84469b'],
  ['碧鳞泽国', '远古禁卫再度集结', '#257769'],
  ['鎏金高地', '突击队掩护盾卫前进', '#ac5938'],
  ['无光海岸', '游弋首领召来援兵', '#454987'],
  ['寒星堡垒', '骷髅弓手两翼散射', '#386583'],
  ['赤龙熔炉', '狂暴首领增派援军', '#a72e3f'],
  ['天穹王座', '击破王座，开启深渊战线', '#662b86'],
] as const;

// Four victories recover one permanent standard. Deriving ownership from the
// frontier record makes replay, reload and migration all idempotent.
export const STANDARDS: readonly (readonly [PerkId,number])[] = [
  ['arrow',10], ['spell',12], ['reflect',25], ['boss',12],
  ['skill',15], ['recharge',8], ['cleave',20], ['wind',2],
  ['blast',8], ['contact',-4], ['focus',0.4], ['ruby',2],
  ['splash',18], ['recruit',6], ['victory',10], ['cover',-8],
  ['arrow',25], ['ward',3], ['spell',30], ['glass',6],
  ['skill',30], ['rock',-8], ['cleave',40], ['boss',35],
];

export function standardText(index: number) {
  const entry = STANDARDS[index];
  if (!entry) return '';
  const [id,amount] = entry;
  const [,,,label,,unit] = TRAINING.find(row => row[0] === id)!;
  return label + ' ' + amountText(amount,unit);
}

export function frontName(front: number) {
  return FRONTS[front]?.[0] ?? `深渊战线 ${front - FRONTS.length + 1}`;
}

// A short repeatable objective on easier roads. Keep the chosen campaign
// front intact so the next normal departure immediately returns to it.
export function supplyRoute(front: number) {
  if (front < 1) return;
  const from = front === 1 ? 0 : Math.max(1, front - 3);
  return { from, bonus: 90 * (from + 1) * FRONT_SIZE };
}

export function bossPressure(stage: number) {
  return 1.113 ** Math.min(240, Math.max(0, stage - 8));
}

// The number of enemies, their base HP and the marching speed already rise
// with distance. Squads must stay killable to feed combos and reinforcements.
export function squadPressure(stage: number) {
  return 1.079 ** Math.min(240, Math.max(0, stage - 15));
}
