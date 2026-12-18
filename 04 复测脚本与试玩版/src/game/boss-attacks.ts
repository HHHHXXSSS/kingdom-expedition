import { CFG } from './config';
import type { Boss, BossStrike } from './types';

const rotations = [
  ['rock', 'smash', 'spikes', 'rock'],
  ['smash', 'rock', 'smash', 'spikes'],
  ['spikes', 'rock', 'smash', 'rock'],
  ['smash', 'spikes', 'rock', 'spikes', 'smash', 'rock'],
] as const;

export function nextAttack(b: Boss, armyOnLeft: boolean): BossStrike | null {
  const rotation = rotations[b.index % rotations.length];
  const kind = rotation[b.attackCount++ % rotation.length];
  const enraged = b.hp <= b.maxHp * CFG.bossEnrageRatio;
  const haste = Math.min(0.46, b.index * 0.1) + (enraged ? 0.28 : 0);
  b.attackCd = 2.28 - haste;
  if (b.index >= 20 && b.attackCount % (b.index >= 44 ? 2 : 4) === 1) {
    const center = (b.attackCount + b.index) % 3 === 0 ? 0 : armyOnLeft ? 76 : -76;
    const half = enraged ? 28 : 36;
    return { kind: 'sand', t: 0, dur: 1.24, safeLeft: center - half, safeRight: center + half };
  }
  if (kind === 'rock') return null;

  // Even a full formation on a narrow phone can move at least 106 units
  // each way. Lock the safe side at wind-up, never track movement after it.
  const edge = enraged ? 58 : 46;
  const gap = enraged ? 38 : 50;
  return {
    kind, t: 0, dur: 1.32 - haste * 0.4,
    safeLeft: kind === 'spikes' ? -gap : armyOnLeft ? edge : -225,
    safeRight: kind === 'spikes' ? gap : armyOnLeft ? 225 : -edge,
  };
}

export function inSafeLane(s: BossStrike, offset: number) {
  return offset >= s.safeLeft && offset <= s.safeRight;
}
