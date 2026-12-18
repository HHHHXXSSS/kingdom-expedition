import { clamp } from './ink';

export type Tactic = 'guard' | 'volley' | 'nova';

export const ARMY_CAP = 120;
export const ROCK_RADIUS = 62;
export const PARRY_RADIUS = 112;
export const RELICS = {
  horn: { name: '援军号角', detail: '立即增援 24 人', note: '每超编 3 人换 1 金' },
  ruby: { name: '赤焰宝石', detail: '全军伤害 +15%', note: '本次远征可叠加' },
  hourglass: { name: '星砂漏斗', detail: '自然充能 +30%', note: '本次远征可叠加' },
} as const;
export type Relic = keyof typeof RELICS;

export const SKILLS = {
  guard: { name: '圣盾冲锋', duration: 4, color: '#ffdf72' },
  volley: { name: '风暴箭雨', duration: 4, color: '#78ffda' },
  nova: { name: '陨星坠落', duration: 2, color: '#e7b5ff' },
} as const;

// Larger armies share sprites, but combat always uses the full troop counts.
export function roster(army: number) {
  const n = Math.ceil(army);
  const knights = Math.round(n * 0.42);
  const mages = n >= 3 ? Math.round(n * 0.22) : 0;
  return { knights, archers: n - knights - mages, mages };
}

export function formation(army: number, k: number, screenHeight: number) {
  const n = clamp(Math.ceil(army), 1, 36);
  const cols = clamp(Math.ceil(Math.sqrt(n * 1.9)), 3, 9);
  const rows = Math.ceil(n / cols);
  const height = Math.min((81 - n * 0.68) * k, screenHeight * 0.215 / (1 + 0.52 * (rows - 1)));
  const spacingX = Math.min(height * 0.74, 253 * k / cols);
  const spacingY = height * 0.52;
  return { n, cols, rows, height, spacingX, spacingY, width: cols * spacingX };
}
