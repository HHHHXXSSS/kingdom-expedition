export type GateBuffs = {
  pierce: number;
  split: number;
  frost: number;
  aegis: number;
  rally: number;
};
export type SpecialGate = keyof GateBuffs | 'charge';
export type GateKind = 'mul' | 'add' | 'div' | 'sub' | 'elite' | 'rate' | 'shield' | 'gold' | SpecialGate;

export interface GateEffect {
  kind: GateKind;
  value: number;
  label: string;
  good: boolean;
  color: string;
  deep: string;
  note: string;
}

export interface Gate {
  id: number;
  x: number;
  w: number;
  y: number;
  effect: GateEffect;
  passed: boolean;
  flash: number;
  seed: number;
}

export type EnemyKind = 'goblin' | 'orc' | 'skeleton';

export interface Squad {
  id: number;
  elite?: 'raider' | 'warden';
  countered?: boolean;
  kind: EnemyKind;
  x: number;
  y: number;
  count: number;
  maxCount: number;
  hp: number;
  maxHp: number;
  unitHp: number;
  speed: number;
  ranged: boolean;
  fireCd: number;
  bob: number;
  dead: boolean;
  flash: number;
}

export interface Boss {
  breaks: number;
  wounds: number;
  supportAfter: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  t: number;
  attackCd: number;
  attackCount: number;
  strike: BossStrike | null;
  rocks: BossRock[];
  dead: boolean;
  flash: number;
  summoned: number[];
  club: number;
  index: number;
}

// Safe interval in road units relative to the centre. Resizing never moves the lane.
export interface BossStrike {
  kind: 'smash' | 'spikes' | 'sand';
  safeLeft: number;
  safeRight: number;
  t: number;
  dur: number;
}

export interface BossRock {
  x: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  landed: boolean;
  targetX: number;
}

export interface Arrow {
  flame?: boolean;
  damage?: number;
  pierce?: boolean;
  fullPierce?: boolean;
  piercedId?: number;
  sideOrb?: boolean;
  magic?: boolean;
  reflected?: boolean;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  ally: boolean;
  arc: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'spark' | 'ring' | 'leaf' | 'coin' | 'dust';
  rot: number;
  vr: number;
  gravity: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
  vy: number;
}
