export const CFG = {
  pxPerMeter: 12,
  baseSpeed: 200,
  speedPerBoss: 0.05,
  armyBase: 12,
  armyPerLevy: 5,
  baseDps: 2.6,
  volleyRate: 2.4,
  enemyEvery: 1.06,
  frenzyEvery: 40,
  comboWindow: 2.15,
  frenzyDuration: 3,
  gateEvery: 4.8,
  bossEvery: 450,
  bossHpBase: 1750,
  bossHpPerArmy: 40,
  bossEnrageRatio: 0.5,
  squadHpBase: 4.5,
  squadHpPerMeter: 0.049,
  clashLoss: 0.56,
  archerLoss: 0.06,
  startGold: 0,
};

export const GROUPS = ['基础','军阵','远射','战技','军旗','远征'] as const;
export const CAMP_MAX = 100;
export const COMMAND_STEP = 0.4;
export const ADVANCED = [
  ['command','王者号令','crown','全军伤害',COMMAND_STEP,'%'],
  ['ranks','扩编军团','army','兵力上限',1,'人'],
  ['cadence','连弩操练','bow','弓手射速',0.15,'%'],
  ['resilience','钢铁意志','shield','受到的战损',-0.1,'%'],
  ['assault','先锋战旗','banner','对敌群伤害',0.4,'%'],
  ['lastStand','背水一战','banner','兵力不足一半时增伤',0.6,'%'],
  ['sunshot','破晓箭','bow','敌方半血以上时箭伤',0.35,'%'],
  ['echo','回响法阵','star','法术溅射伤害',0.6,'%'],
  ['battlecry','战魂军旗','flag','狂热期间增伤',0.35,'%'],
  ['execution','屠龙誓言','helm','对狂暴首领增伤',0.45,'%'],
  ['surge','魔力灌注','shard','战技伤害',1.2,'%'],
  ['shatter','碎甲咒','sword','破甲追加伤害',2,'%'],
] as const;

export function campPower(level: number) {
  return level + 5 * Math.floor(level / 25);
}

// Each row describes one additive bonus in the units shown to the player.
export const TRAINING = [
  ['cleave', '破阵重击', 'sword', '骑士反击伤害', 6, '%'],
  ['push', '盾墙推进', 'shield', '反击击退距离', 10, '%'],
  ['reflect', '镜光盾', 'star', '反弹投石伤害', 8, '%'],
  ['contact', '密集阵列', 'army', '近战碰撞战损', -4, '%'],
  ['rock', '重甲卫队', 'helm', '投石战损', -5, '%'],
  ['cover', '防箭阵', 'shield', '敌箭战损', -6, '%'],

  ['arrow', '精铁箭头', 'bow', '弓箭伤害', 5, '%'],
  ['spell', '奥术研习', 'star', '法师普攻伤害', 6, '%'],
  ['haste', '迅捷咏唱', 'star', '法师攻击间隔', -0.07, '秒'],
  ['blast', '扩散法阵', 'star', '法术爆炸半径', 4, '%'],
  ['splash', '魔力余波', 'sword', '法术溅射伤害', 6, '%'],
  ['flight', '破风之翼', 'bow', '友方弹道速度', 8, '%'],

  ['opening', '出征号角', 'flag', '初始战技能量', 5, '%'],
  ['recharge', '冥想之泉', 'star', '自然充能速度', 5, '%'],
  ['focus', '以战养战', 'sword', '击溃敌群回能', 0.2, '%'],
  ['skill', '战技精通', 'crown', '战技伤害', 5, '%'],
  ['victory', '凯旋战鼓', 'flag', '击败首领回能', 5, '%'],
  ['frenzy', '狂热战歌', 'bow', '狂热持续时间', 0.4, '秒'],

  ['recruit', '援军集结', 'army', '增援旗额外兵力', 2, '人'],
  ['trap', '斥候侦察', 'helm', '陷阱旗战损', -8, '%'],
  ['wind', '长风战旗', 'bow', '疾风持续时间', 1, '秒'],
  ['ward', '坚守战旗', 'shield', '军盾持续时间', 1, '秒'],
  ['elite', '精锐教官', 'sword', '精锐旗伤害加成', 3, '%'],
  ['bounty', '黄金商队', 'coin', '金币旗收益', 12, '%'],

  ['boss', '巨魔克星', 'sword', '对首领伤害', 5, '%'],
  ['tribute', '王室悬赏', 'coin', '每位首领奖励', 10, '金'],
  ['horn', '边境援军', 'army', '援军号角兵力', 2, '人'],
  ['ruby', '宝石切割', 'star', '每颗宝石伤害加成', 2, '%'],
  ['glass', '星砂提纯', 'star', '每个漏斗充能加成', 4, '%'],
  ['combo', '追击号令', 'banner', '连斩衔接时间', 0.2, '秒'],
  ...ADVANCED,
] as const;
export type PerkId = typeof TRAINING[number][0];
export type UpgradeId = 'levy' | 'blade' | 'rapid' | 'banner' | 'purse' | 'iron' | PerkId;

export function amountText(amount: number, unit: string) {
  return `${amount < 0 ? '' : '+'}${Number(amount.toFixed(2))}${unit}`;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  tagline: string;
  desc: (level: number) => string;
  cost: (level: number) => number;
  max: number;
  advanced?: boolean;
  bonus?: (level: number) => string;
}

export function campQuote(def: UpgradeDef, level: number, count: number) {
  if (![1,5,10].includes(count) || !Number.isInteger(level) || level < 0 || level >= def.max) {
    return { cost: 0, end: level };
  }
  const end = Math.min(def.max, level + (def.advanced ? count : 1));
  let cost = 0;
  for (let i = level; i < end; i++) cost += def.cost(i);
  return { cost, end };
}

const costs = (arr: number[]) => (level: number) => arr[Math.min(level, arr.length - 1)];

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'levy',
    name: '征兵令',
    icon: 'i-flag',
    tagline: '每次远征多带些人',
    desc: (l) => `初始军团 ${CFG.armyBase + CFG.armyPerLevy * l} 人（下一级 +${CFG.armyPerLevy}）`,
    cost: costs([55, 110, 200, 340, 540]),
    max: 5,
  },
  {
    id: 'blade',
    name: '锻刃',
    icon: 'i-sword',
    tagline: '刀锋更利，箭矢更狠',
    desc: (l) => `全军伤害 +${Math.round((1 + 0.12 * l) * 100 - 100)}%（下一级 +12%）`,
    cost: costs([70, 140, 250, 400, 620]),
    max: 5,
  },
  {
    id: 'rapid',
    name: '疾射',
    icon: 'i-bow',
    tagline: '缩短齐射间隔',
    desc: (l) => `射速 +${Math.round((1 + 0.07 * l) * 100 - 100)}%（下一级 +7%）`,
    cost: costs([85, 170, 300, 480]),
    max: 4,
  },
  {
    id: 'banner',
    name: '军旗',
    icon: 'i-banner',
    tagline: '军旗上的祝福更盛',
    desc: (l) => `军旗增益 +${Math.round((1 + 0.1 * l) * 100 - 100)}%（下一级 +10%）`,
    cost: costs([95, 190, 330, 520]),
    max: 4,
  },
  {
    id: 'purse',
    name: '钱袋',
    icon: 'i-coin',
    tagline: '从战场上多捡一点',
    desc: (l) => `金币获取 +${Math.round((1 + 0.15 * l) * 100 - 100)}%（下一级 +15%）`,
    cost: costs([65, 130, 230, 380]),
    max: 4,
  },
  {
    id: 'iron',
    name: '铁壁',
    icon: 'i-shield',
    tagline: '少流一点血',
    desc: (l) => `战损 -${Math.round((1 - Math.pow(0.94, l)) * 100)}%（下一级 -6%）`,
    cost: costs([75, 150, 260, 430]),
    max: 4,
  },
  ...TRAINING.map(([id, name, icon, label, step, unit], index) => {
    const price = 65 + Math.floor(index / 6) * 10 + (index % 3) * 10;
    if (index >= TRAINING.length - ADVANCED.length) {
      const bonus = (level: number) => level ? amountText(campPower(level) * step, unit) : '0' + unit;
      return {
        id, name, icon: 'i-' + icon, tagline: label, max: CAMP_MAX, advanced: true, bonus,
        desc: (level: number) => label + ' ' + bonus(level),
        cost: (level: number) => 350 + 90 * level + 4 * level ** 2 + Math.round(0.24 * level ** 3),
      };
    }
    return {
      id, name, icon: 'i-' + icon, tagline: label,
      desc: (level: number) => `${label} ${level ? amountText(level * step, unit) : '0' + unit}（下一级 ${amountText(step, unit)}）`,
      cost: costs([price, price * 2, price * 4]), max: 3,
    };
  }),
];

// Keep purchase IDs and simulation order stable when moving cards between tabs.
const additions: Record<typeof GROUPS[number], readonly (typeof ADVANCED[number][0])[]> = {
  基础: ['command', 'ranks'],
  军阵: ['resilience', 'lastStand'],
  远射: ['cadence', 'sunshot'],
  战技: ['echo', 'surge'],
  军旗: ['assault', 'battlecry'],
  远征: ['execution', 'shatter'],
};

export const CAMP_GROUPS = GROUPS.map((name, i) => [
  ...UPGRADES.slice(i * 6, i * 6 + 6),
  ...additions[name].map(id => UPGRADES.find(def => def.id === id)!),
]);
