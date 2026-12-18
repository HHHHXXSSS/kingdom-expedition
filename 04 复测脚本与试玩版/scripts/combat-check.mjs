// Run from the project root with node scripts/combat-check.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keys, start, boosts, defaultSave, loadSave, persist, KINGS, summon, spendShards, kingBonus, UPGRADES, TRAINING } from './simulation.mjs';

test('Legacy progress, new unlocks, backup recovery and newer save protection', () => {
  const key = 'kingdom-expedition.v1';
  const fixture = { v: 1, gold: 669, levels: { levy: 2, blade: 4 }, best: 900,
    name:'天际', muted:true, tactic:'nova', scores:[{name:'天际',dist:900,kills:500,date:123}] };
  const store = new Map([[key, JSON.stringify(fixture)]]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem: k => store.get(k), setItem: (k,v) => store.set(k,v),
  }});
  try {
    const old = loadSave();
    assert.equal(old.gold, 669);
    assert.equal(old.levels.levy, 2);
    assert.equal(old.levels.blade, 4);
    assert.equal(old.levels.boss, 0);
    assert.deepEqual(old.scores, fixture.scores);
    assert.ok(old.freeDraw);
    assert.deepEqual(old.shards, {});
    const v2 = { ...fixture, v:2, stars:{heart:1, wolf:4}, king:'wolf', pity:26, freeDraw:false };
    store.set(key, JSON.stringify(v2));
    assert.deepEqual(loadSave(), { ...old, v:4, stars:v2.stars, king:'wolf', pity:26, freeDraw:false });
    store.set(key, JSON.stringify({...v2, v:3, shards:{moon:8.9, wolf:15, heart:10, sun:-7, missing:5}}));
    assert.deepEqual(loadSave().shards, {moon:8, wolf:15});
    const { next, pulls } = summon(old, 1, () => 0.03);
    assert.equal(pulls[0].kind, 'king');
    next.king = pulls[0].king.id;
    next.shards = { moon:5, [next.king]:15 };
    next.pity = 59;
    next.levels.boss = 2;
    assert.ok(persist(next));
    assert.deepEqual(loadSave(), next);
    assert.ok(persist({...next,gold:600}));
    store.set(key, '{');
    assert.deepEqual(loadSave(), next);
    store.set(key, JSON.stringify({...next,v:5}));
    loadSave();
    assert.equal(persist(old), false);
    assert.equal(JSON.parse(store.get(key)).v, 5);
    store.clear();
    loadSave();
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
});

test('Free draw, insufficient funds and duplicate conversion including at five stars', () => {
  const save = defaultSave();
  assert.equal(summon(save,10),undefined);
  const { next, pulls } = summon(save,1,()=>0.9);
  const id = pulls[0].king.id;
  assert.equal(next.gold,0);
  assert.equal(next.freeDraw,false);
  assert.equal(next.stars[id],1);
  assert.equal(summon(next,1),undefined);
  assert.deepEqual(save,defaultSave());
  next.gold = 60;
  next.shards[id] = 5;
  for (const stars of [1, 5]) {
    next.stars[id] = stars;
    const batch = summon(next,1,()=>0.9);
    assert.equal(batch.pulls[0].kind, 'duplicate');
    assert.equal(batch.pulls[0].shards, 10);
    assert.equal(batch.next.shards[id], 15);
    assert.equal(batch.next.stars[id], stars);
    assert.equal(batch.next.gold, 0);
    assert.equal(next.shards[id], 5);
  }
});

test('Shard drops do not unlock a king and only matching shards can be spent', () => {
  const save = { ...defaultSave(), freeDraw:false, gold:360 };
  const first = summon(save, 1, () => 0.1);
  const k = first.pulls[0].king;
  assert.equal(first.pulls[0].kind, 'shards');
  assert.deepEqual(first.next.shards, { [k.id]:5 });
  assert.deepEqual(first.next.stars, save.stars);
  assert.equal(spendShards(first.next, k), undefined);
  const second = summon(first.next, 1, () => 0.1).next;
  assert.equal(spendShards(second, KINGS[1]), undefined);
  assert.equal(spendShards(second, KINGS[0]), undefined);
  assert.equal(spendShards(second, k), undefined);
  let collected = second;
  for (let i = 0; i < 4; i++) collected = summon(collected, 1, () => 0.1).next;
  const recruited = spendShards(collected, k);
  assert.equal(recruited.stars[k.id], 1);
  assert.equal(recruited.gold, 0);
  assert.equal(recruited.king, 'heart');
  assert.deepEqual(recruited.shards, {});
  assert.equal(second.shards[k.id], 10);
  assert.equal(second.stars[k.id], undefined);
  const rolls = [0.1, 0.1, 0.8];
  const direct = summon(first.next, 1, () => rolls.shift()).next;
  assert.equal(direct.stars[k.id], 1);
  assert.equal(direct.shards[k.id], 5);
});

test('Each rarity has separate recruitment and upgrade thresholds, including exact balances', () => {
  const costs = [[], [20,10,15,25,40], [30,15,25,40,60], [40,20,30,50,80]];
  for (const k of KINGS.slice(1)) {
    let save = defaultSave();
    const other = k.id === 'moon' ? 'sun' : 'moon';
    save.shards[other] = 100;
    for (const [level, cost] of costs[k.tier].entries()) {
      save.shards[k.id] = cost - 1;
      assert.equal(spendShards(save, k), undefined);
      save.shards[k.id] = cost;
      assert.equal(spendShards(save, k).shards[k.id], undefined);
      save.shards[k.id] += 5;
      const next = spendShards(save, k);
      assert.equal(save.shards[k.id], cost + 5);
      assert.equal(next.shards[k.id], 5);
      assert.equal(next.shards[other], 100);
      assert.equal(next.stars[k.id], level + 1);
      assert.equal(next.king, save.king);
      if (level) assert.ok(Math.abs(boosts(next).perks[k.perk]) > Math.abs(boosts(save).perks[k.perk]));
      next.king = k.id;
      save = next;
    }
    save.shards[k.id] = 100;
    assert.equal(spendShards(save, k), undefined);
  }
});

test('Four and five stars increase the talent gain, keeping recruitment in whole troops', () => {
  const curve = id => [1,2,3,4,5].map(n => kingBonus(KINGS.find(k => k.id === id), n));
  assert.deepEqual(curve('sun'), [16,20,24,28.8,34.4]);
  assert.deepEqual(curve('pine'), [2,3,4,5,7]);
  assert.deepEqual(curve('stone'), [-6,-7.5,-9,-10.8,-12.9]);
});

test('Base rolls split into 73% rare, 25% epic and 2% legendary with half whole cards', () => {
  const save = {...defaultSave(), freeDraw:false, gold:60};
  const cards = [0,0,0,0], shards = [0,0,0,0];
  for (let i = 0; i < 100; i++) {
    for (const form of [0.25,0.75]) {
      const rolls = [i/100, 0.5, form];
      const [pull] = summon(save, 1, () => rolls.shift()).pulls;
      (pull.kind === 'king' ? cards : shards)[pull.king.tier]++;
    }
  }
  assert.deepEqual(cards, [0,73,25,2]);
  assert.deepEqual(shards, cards);
});

test('The 30th draw is ordinary and the 60th is a guaranteed legendary whole card', () => {
  let save = {...defaultSave(), gold:3600};
  for (let i = 1; i <= 60; i++) {
    const {next, pulls} = summon(save, 1, () => 0.9);
    assert.equal(pulls[0].king.tier, i === 60 ? 3 : 1);
    assert.equal(next.pity, i % 60);
    save = next;
  }
  assert.equal(save.stars.cosmos, 1);
});

test('Ten-pull floor and legendary counter include free pulls and persist between batches', () => {
  const save = defaultSave();
  save.gold = 540;
  const ten = summon(save,10,()=>0.8);
  assert.equal(ten.pulls.length,10);
  assert.equal(ten.pulls[9].king.tier,2);
  assert.equal(ten.next.pity,10);
  assert.equal(ten.next.gold,0);
  assert.equal(ten.pulls[0].kind, 'king');
  assert.equal(ten.next.stars[ten.pulls[0].king.id], 1);
  assert.equal(ten.next.shards[ten.pulls[0].king.id], 80);
  assert.equal(ten.pulls.filter(p => p.kind === 'duplicate').length, 8);
  assert.equal(ten.next.freeDraw,true);
  save.pity = 59;
  const free = summon(save,1,()=>0.9);
  assert.equal(free.pulls[0].king.tier,3);
  assert.equal(free.next.pity,0);
  save.pity = 54;
  const batch = summon(save,10,()=>0.9);
  assert.equal(batch.pulls[5].king.tier,3);
  assert.equal(batch.next.pity,4);
});

test('Legendary and epic shards do not satisfy card guarantees, duplicate whole cards do', () => {
  const save = { ...defaultSave(), freeDraw:false, gold:540, pity:58 };
  const shard = summon(save, 1, () => 0.01);
  assert.equal(shard.pulls[0].king.tier, 3);
  assert.equal(shard.pulls[0].kind, 'shards');
  assert.equal(shard.next.pity, 59);
  const guaranteed = summon(shard.next, 1, () => 0.4);
  assert.equal(guaranteed.pulls[0].king.tier, 3);
  assert.equal(guaranteed.pulls[0].kind, 'king');
  assert.equal(guaranteed.next.pity, 0);
  const epic = summon({...save, pity:0}, 10, () => 0.1);
  assert.equal(epic.pulls.filter(p => p.kind === 'shards').length, 9);
  assert.equal(epic.pulls[9].king.tier, 2);
  assert.equal(epic.pulls[9].kind, 'king');
  assert.equal(epic.next.shards[epic.pulls[9].king.id], 45);
  const double = summon({...save, pity:50, stars:{heart:1, sun:1}}, 10, () => 0.4);
  assert.equal(double.pulls[9].kind, 'duplicate');
  assert.equal(double.next.shards.sun, 10);
  assert.equal(double.next.pity, 0);
});

test('All 48 camp IDs are unique and all 12 obtainable kings grant increasing bonuses', () => {
  assert.equal(new Set(UPGRADES.map(u=>u.id)).size,48);
  assert.equal(TRAINING.length,42);
  assert.equal(KINGS.length,13);
  const baseline = boosts(defaultSave());
  for (const def of UPGRADES) {
    const save = defaultSave();
    save.levels[def.id] = 1;
    assert.notDeepEqual(boosts(save),baseline,def.id);
    assert.ok(def.cost(0) > 0 && def.cost(def.max - 1) > def.cost(0));
  }
  for (const k of KINGS.slice(1)) {
    assert.match(k.name,/^..国王$/u);
    const save = defaultSave();
    save.king = k.id;
    for (let i=1; i<=5; i++) {
      save.stars[k.id]=i;
      const v = boosts(save).perks[k.perk];
      assert.equal(v,kingBonus(k,i));
      assert.ok(Math.abs(v) > (i===1 ? 0 : Math.abs(kingBonus(k,i-1))));
    }
  }
});

test('An equipped king stacks with training on the road, on banners and at boss rewards', () => {
  const g = start();
  const save = defaultSave();
  save.king = 'cosmos';
  save.stars.cosmos = 2;
  Object.assign(save.levels,{opening:1,wind:2,ward:3,boss:2,tribute:1,horn:3,combo:1,arrow:1});
  g.setSave(save,boosts(save));
  g.startRun(77);
  assert.equal(g.skillCharge,0.75);
  g.applyGate(g.rollGate(true,.75));
  g.applyGate(g.rollGate(true,.85));
  assert.equal(g.rateLeft,14);
  assert.equal(g.shieldLeft,17);
  g.recordKills(1);
  assert.equal(g.comboLeft,2.35);
  g.startBoss();
  g.damageTarget(g.boss,100,'#fff');
  assert.equal(g.boss.hp,g.boss.maxHp-110);
  g.damageTarget(g.boss,99999,'#fff');
  g.step(2500);
  assert.equal(g.gold,100);
  assert.ok(g.claimRelic('horn'));
  assert.equal(g.army,42);
});

function atBoss(tactic, size) {
  const g = start(tactic, 42, size);
  g.distance = g.nextBossAt;
  g.step(16);
  return g;
}

test('Automatic fire needs no target or input. Movement affects only the next volley', () => {
  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    const g = start('guard', 42, size);
    g.enemyTimer = 10;
    g.step(220);
    const first = g.arrows.map(a => [a, a.sx]);
    assert.ok(first.some(([a]) => a.magic) && first.some(([a]) => !a.magic));
    assert.equal(g.snapshot().volleys, 1);
    g.firePointer('pointerdown', 1, 0);
    g.step(110);
    assert.ok(g.armyX < g.cx);
    for (const [a, x] of first) {
      assert.ok(g.arrows.includes(a));
      assert.equal(a.sx, x);
      assert.equal(a.tx, x);
    }
    g.step(320);
    assert.equal(g.snapshot().volleys, 2);
    assert.ok(g.arrows.length > 0 && g.arrows.every(a => a.sx === a.tx && a.tx < g.cx));
  }
});

test('A pack leaving the firing line evades both arrows and magic', () => {
  const g = start();
  g.spawnSquad(0, g.h * 0.35);
  const s = g.squads[0];
  g.updateFiring(0.21);
  assert.ok(g.arrows.some(a => a.magic) && g.arrows.some(a => !a.magic));
  g.updateArrows(0.05);
  s.x = g.cx + 160 * g.k;
  g.updateArrows(0.6);
  assert.equal(g.arrows.length, 0);
  assert.equal(s.hp, s.maxHp);
  assert.equal(g.kills, 0);
});

test('A shot hits the nearest pack entering its path, even across a long frame', () => {
  const g = start();
  g.spawnSquad(0, g.h * 0.25);
  g.spawnSquad(-150, g.h * 0.48);
  const [far, near] = g.squads;
  g.fireVolley(10, 1, false);
  g.updateArrows(0.05);
  near.x = g.cx;
  g.updateArrows(0.4);
  assert.equal(near.hp, near.maxHp - 10);
  assert.equal(far.hp, far.maxHp);
  assert.equal(g.arrows.length, 0);
});

test('Each arrow carries its share of damage and magic splashes only at impact', () => {
  const g = start();
  for (const lane of [0, 102, -175]) g.spawnSquad(lane, g.h * 0.4);
  const [direct, nearby, outside] = g.squads;
  g.fireVolley(12, 4, false);
  assert.deepEqual(g.arrows.map(a => a.damage), [3, 3, 3, 3]);
  g.arrows = [];
  g.fireVolley(10, 1, true);
  g.updateArrows(0.1);
  assert.equal(nearby.hp, nearby.maxHp);
  g.updateArrows(0.48);
  assert.equal(direct.hp, direct.maxHp - 10);
  assert.ok(Math.abs(nearby.maxHp - nearby.hp - 7.2) < 1e-6);
  assert.equal(outside.hp, outside.maxHp);
});

test('A missed boss takes no damage until the legion lines up. Both reinforcement waves fire once', () => {
  const g = atBoss('guard', {width: 1280, height: 720});
  g.armyX = g.targetX = g.movementBounds().left;
  g.step(2300);
  assert.ok(g.snapshot().volleys > 0);
  assert.equal(g.boss.hp, g.boss.maxHp);
  g.targetX = g.cx;
  g.step(950);
  assert.ok(g.boss.hp < g.boss.maxHp);
  for (const [hp, wave] of [[0.67, 1], [0.31, 2]]) {
    g.boss.hp = hp * g.boss.maxHp;
    g.updateBoss(0.016);
    g.updateBoss(0.016);
    assert.equal(g.squads.length, 2 * wave);
    assert.ok(g.squads.some(s => s.x < g.cx) && g.squads.some(s => s.x > g.cx));
  }
});

test('Opening choices, shared lane edges and screen widths', () => {
  for (const width of [320, 390, 820, 1366]) {
    const g = start('guard', width, { width, height: 760 });
    g.step(450);
    assert.deepEqual(g.gates.map(gate => gate.effect.kind).sort(), ['add', 'elite', 'mul']);
    const [left] = g.gates;
    g.armyX = g.targetX = left.x + left.w / 2;
    g.step(3500);
    assert.equal(g.gatesPassed, 1);
    g.step(1800);
    assert.equal(g.gates.filter(gate => gate.effect.good).length, 2);
    assert.equal(new Set(g.gates.map(gate => gate.effect.label)).size, 3);
  }
});

const specials = ['aegis', 'charge', 'frost', 'pierce', 'rally', 'split'];

function specialEffects(g) {
  return Object.fromEntries(specials.map(() => {
    const effect = g.specialGate();
    return [effect.kind, effect];
  }));
}

test('The same cadence offers all six special banners once per eligible rotation', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = start('guard', seed);
    g.enemyTimer = 60;
    g.step(400);
    assert.equal(g.gates.length, 3);
    assert.ok(g.gateTimer > 4.2 && g.gateTimer < 5.2);
    const seen = [];
    for (let row = 0; row < specials.length; row++) {
      g.spawnGateRow();
      const effects = g.gates.slice(-3).map(f => f.effect);
      assert.equal(effects.filter(e => e.good).length, 2);
      assert.equal(new Set(effects.map(e => e.kind)).size, 3);
      seen.push(effects.find(e => specials.includes(e.kind)).kind);
    }
    assert.deepEqual(seen.sort(), specials);
    g.army = 120;
    g.skillCharge = 1;
    g.gateBuffs.aegis = 1;
    for (let i = 0; i < 12; i++) {
      assert.ok(['pierce','frost','split'].includes(g.specialGate().kind));
    }
  }
});

test('Banner preview follows the legion and clears on crossing without applying anything early', () => {
  const g = start('guard', 1);
  g.gatesPassed = g.gateRows = 1;
  g.spawnGateRow();
  assert.equal(g.gateHint(), '');
  g.updateGates(2);
  for (const gate of g.gates) {
    g.armyX = gate.x;
    const hint = g.gateHint();
    if (!gate.effect.good) assert.match(hint, /陷阱/);
    else assert.ok(hint.includes(gate.effect.label) || hint.includes('金币'));
    assert.equal(g.gatesPassed, 1);
  }
  g.updateGates(1.05);
  assert.equal(g.gateHint(), '');
  assert.equal(g.gatesPassed, 2);
});

test('Piercing arrows damage only the first two distinct ranks, even in one long frame', () => {
  for (const dt of [0.016, 0.5]) {
    const g = start();
    g.applyGate(specialEffects(g).pierce);
    for (const y of [0.2, 0.4, 0.6]) g.spawnSquad(0, g.h * y);
    g.fireVolley(10, 1, false);
    for (let elapsed = 0; elapsed < 0.6; elapsed += dt) g.updateArrows(dt);
    assert.deepEqual(g.squads.map(s => s.maxHp - s.hp), [0, 6, 10]);
    assert.equal(g.arrows.length, 0);
  }
});

test('Split volleys keep one normal orb and two weaker flanking orbs until expiration', () => {
  const g = start('nova');
  g.gateTimer = g.enemyTimer = 60;
  g.applyGate(specialEffects(g).split);
  g.updateFiring(0.2);
  const [main, left, right] = g.arrows.filter(a => a.magic);
  assert.ok(left.sx < main.sx && main.sx < right.sx);
  assert.equal(left.damage, main.damage * 0.45);
  assert.equal(right.damage, left.damage);
  g.step(8100);
  g.arrows = [];
  g.mageCd = 0;
  g.updateFiring(0.016);
  assert.equal(g.arrows.filter(a => a.magic).length, 1);
});

test('Frost stops enemy movement and incoming shots, and pauses preserve its timer', () => {
  const g = start();
  g.gateTimer = g.enemyTimer = 60;
  g.spawnSquad(180, g.h * 0.2);
  const s = g.squads[0];
  const y = s.y;
  g.fireEnemyArrow(s);
  const arrow = g.arrows[0];
  g.applyGate(specialEffects(g).frost);
  g.step(1500);
  assert.equal(s.y, y);
  assert.equal(arrow.t, 0);
  const before = g.snapshot().gateBuffs;
  g.pause();
  g.step(3000);
  assert.deepEqual(g.snapshot().gateBuffs, before);
  g.resume();
  g.step(1100);
  assert.ok(s.y > y && arrow.t > 0);
});

test('Drums cap at full energy and blessings only block two damaging attacks, never traps', () => {
  const g = start();
  const effects = specialEffects(g);
  g.applyGate(effects.charge);
  assert.equal(g.skillCharge, 0.75);
  g.skillCharge = 0.9;
  g.applyGate(effects.charge);
  assert.equal(g.skillCharge, 1);
  g.applyGate(effects.aegis);
  g.castSkill();
  g.takeHit(6, g.cx, g.armyY);
  assert.equal(g.gateBuffs.aegis, 2);
  g.applyGate(g.rollGate(false, 0.2));
  assert.equal(g.army, 6);
  g.skillLeft = 0;
  for (const remaining of [6, 6, 4]) {
    g.takeHit(2, g.cx, g.armyY);
    assert.equal(g.army, remaining);
  }
});

test('Rally counts new kills in tens, respects the army cap and resets on restart', () => {
  const g = start();
  const effects = specialEffects(g);
  g.recordKills(9);
  g.applyGate(effects.rally);
  g.recordKills(8);
  assert.equal(g.army, 12);
  g.recordKills(23);
  assert.equal(g.army, 15);
  assert.equal(g.rallyKills, 1);
  g.army = 119;
  g.recordKills(99);
  assert.equal(g.army, 120);
  assert.equal(g.gold, 0);
  g.applyGate(effects.aegis);
  g.applyGate(effects.split);
  g.startRun(42);
  assert.ok(Object.values(g.snapshot().gateBuffs).every(value => value === 0));
  assert.equal(g.offeredGates.size, 0);
  assert.equal(g.rallyKills, 0);
});

test('Skills on a second touch cannot release the movement finger, pausing clears held inputs', () => {
  const g = start();
  g.firePointer('pointerdown', 1, 110);
  g.firePointer('pointerdown', 2, 320);
  keys.get('pointerup')({ pointerId: 2 });
  g.firePointer('pointermove', 1, 98);
  assert.equal(g.targetX, g.movementBounds().left);
  const heldTarget = g.targetX;
  keys.get('keydown')({ key: 'a' });
  assert.ok(g.keyLeft);
  g.pause();
  keys.get('keydown')({ key: 'd' });
  g.resume();
  g.firePointer('pointermove', 1, 302);
  g.step(100);
  assert.equal(g.targetX, heldTarget);
  assert.equal(g.keyLeft || g.keyRight, false);
});

test('Recruitment caps at 120 and pays one coin per three excess troops', () => {
  const g = start();
  g.army = 61;
  g.applyGate(g.rollGate(true, 0.1));
  assert.equal(g.army, 120);
  assert.equal(g.gold, 0);
  g.applyGate(g.rollGate(true, 0.985));
  assert.equal(g.army, 120);
  assert.equal(g.gold, 80);
  const { knights, mages, archers } = g.snapshot().melee;
  assert.equal(knights + mages + archers, 120);
});

test('Boss milestones advance through all four variants and repeat', () => {
  const g = start();
  for (let index = 0; index < 5; index++) {
    assert.equal(g.nextBossAt, (index + 1) * 450);
    g.distance = g.nextBossAt;
    g.step(16);
    assert.equal(g.snapshot().boss.index, index);
    assert.equal(g.snapshot().boss.variant, index % 4);
    g.boss.hp = 1;
    g.step(4400);
    assert.equal(g.bosses, index + 1);
    assert.equal(g.phase, 'reward');
    assert.ok(g.claimRelic('ruby'));
    assert.equal(g.snapshot().relics.ruby, index + 1);
  }
});

test('A melee pack receives one knight counter and knockback', () => {
  const g = start();
  g.spawnSquad();
  const s = g.squads[0];
  Object.assign(s, { x: g.armyX, y: g.frontY - 70 * g.k, hp: 500, maxHp: 500, unitHp: 500 / s.count });
  const before = s.y;
  g.step(48);
  assert.equal(g.snapshot().melee.attacks, 1);
  assert.ok(s.hp < 500 && s.y < before);
  g.step(650);
  assert.equal(g.snapshot().melee.attacks, 1);
});

test('All three skills wait for the boss entrance and cannot be double cast', () => {
  for (const tactic of ['guard', 'volley', 'nova']) {
    const g = atBoss(tactic);
    g.skillCharge = 1;
    assert.equal(g.castSkill(), true);
    assert.equal(g.castSkill(), false);
    g.step(800);
    assert.equal(g.boss.hp, g.boss.maxHp);
    g.step(1200);
    assert.ok(g.boss.hp < g.boss.maxHp);
    if (tactic === 'nova') assert.ok(g.frozen);
    if (tactic === 'guard') {
      const before = g.army;
      g.takeHit(5, g.cx, g.armyY);
      assert.equal(g.army, before);
    }
    g.step(3500);
    assert.equal(g.skillHits, tactic === 'volley' ? 5 : 1);
  }
  const g = start('nova');
  g.skillCharge = 1;
  assert.equal(g.castSkill(), false);
  assert.equal(g.skillCharge, 1);
});

test('Paused resize preserves a falling rock, grazing reflects it, direct hits cost troops', () => {
  for (const offset of [0, 78, 130]) {
    const size = { width: 390, height: 844 };
    const g = atBoss('guard', size);
    g.step(2400);
    assert.equal(g.snapshot().rocks.length, 1);
    const before = g.snapshot();
    g.pause();
    g.step(5000);
    Object.assign(size, { width: 1366, height: 768 });
    g.resize();
    assert.equal(g.snapshot().rocks[0].secondsLeft, before.rocks[0].secondsLeft);
    assert.equal(g.distance, 450);
    g.resume();
    const r = g.boss.rocks[0];
    g.targetX = r.tx + (r.tx > g.cx ? -1 : 1) * offset * g.k;
    g.step(1180);
    assert.equal(g.snapshot().melee.parries, Number(offset === 78));
    assert.equal(g.army < before.army, offset === 0);
    if (offset === 78) {
      const hp = g.boss.hp;
      assert.ok(g.arrows.some(a => a.reflected));
      g.step(540);
      assert.ok(g.boss.hp < hp);
    }
  }
});

test('Golden zones anticipate cooldown and count reflected rocks separately from melee', () => {
  const g = atBoss('guard');
  g.step(2400);
  const r = g.boss.rocks[0];
  g.armyX = g.targetX = r.tx + (r.tx > g.cx ? -1 : 1) * 87 * g.k;
  g.meleeCd = r.dur - r.t + 0.15;
  assert.equal(g.snapshot().rocks[0].parry, false);
  g.meleeCd = r.dur - r.t - 0.1;
  assert.equal(g.snapshot().rocks[0].parry, true);
  g.step(1200);
  assert.equal(g.snapshot().melee.attacks, 0);
  assert.equal(g.snapshot().melee.parries, 1);
});

test('Later waves increase unit health, flank size and pressure after the first boss rotation', () => {
  const wave = (distance, waveIndex) => {
    const g = start();
    g.distance = distance;
    g.bosses = Math.floor(distance / 450);
    g.nextBossAt = (g.bosses + 1) * 450;
    g.wave = waveIndex;
    g.spawnWave();
    return g;
  };
  const early = wave(68, 4);
  const rush = wave(380, 4);
  assert.ok(rush.squads.at(-1).unitHp > early.squads.at(-1).unitHp);
  assert.ok(rush.squads.at(-1).count > early.squads.at(-1).count);
  assert.ok(rush.enemyTimer < early.enemyTimer);
  assert.equal(wave(980, 2).squads.filter(s => s.ranged).length, 2);
  assert.ok(wave(1850, 1).squads.some(s => s.kind === 'orc'));
});

function windUp(kind, side = 1, size, tactic = 'volley', enraged = false) {
  const g = atBoss(tactic, size);
  g.army = 120;
  g.updateFormation();
  g.armyX = g.targetX = g.cx + side * 96 * g.k;
  const b = g.boss;
  b.y = g.bossY;
  b.attackCd = 0;
  b.attackCount = kind === 'smash' ? 1 : 2;
  if (enraged) {
    b.hp = b.maxHp * 0.5;
    b.summoned = [1];
  }
  g.updateBoss(0.016);
  assert.equal(g.snapshot().strike.kind, kind);
  return g;
}

test('Four distinct boss rotations repeat and each strike has a readable, non-overlapping warning', () => {
  const rotations = [];
  for (let index = 0; index < 8; index++) {
    const g = start();
    g.army = 120;
    g.bossIndex = index;
    g.startBoss();
    const b = g.boss;
    b.y = g.bossY;
    assert.equal(b.maxHp, 6550 + index * (3080 + index * 560));
    const order = [];
    for (let tick = 0; tick < 1250 && order.length < 6; tick++) {
      g.updateBoss(0.016);
      const pending = b.rocks.filter(r => !r.landed).length + Number(b.strike && b.strike.t < b.strike.dur);
      assert.ok(pending <= 1);
      if (order.length < b.attackCount) {
        assert.equal(pending, 1);
        order.push(b.strike?.kind ?? 'rock');
        if (b.strike) assert.ok(b.strike.dur >= 1);
      }
    }
    assert.equal(order.length, 6);
    assert.equal(new Set(order).size, 3);
    rotations.push(order.join('-'));
  }
  assert.equal(new Set(rotations.slice(0, 4)).size, 4);
  assert.deepEqual(rotations.slice(4), rotations.slice(0, 4));
});

test('Smash locks the opposite side, spikes leave the middle open, both hit once and cannot be parried', () => {
  for (const kind of ['smash', 'spikes']) for (const side of [-1, 1]) {
    for (const dodge of [false, true]) {
      const g = windUp(kind, side);
      const s = g.snapshot().strike;
      assert.equal(s.safe, false);
      const mid = (s.safeLeft + s.safeRight) / 2;
      assert.equal(Math.sign(mid - g.cx), kind === 'smash' ? -side : 0);
      if (dodge) g.firePointer('pointerdown', 1, mid);
      g.step(800);
      assert.equal(g.army, 120);
      assert.equal(g.snapshot().strike.safe, dodge);
      g.step(550);
      const expected = dodge ? 120 : kind === 'smash' ? 86 : 91;
      assert.equal(g.army, expected);
      assert.equal(g.snapshot().strike, null);
      g.step(200);
      assert.equal(g.army, expected);
      assert.equal(g.parries, 0);
    }
  }
});

test('Enrage speeds up attacks but leaves a reachable lane after a paused resize', () => {
  for (const kind of ['smash', 'spikes']) {
    const size = {width: 1024, height: 600};
    const g = windUp(kind, 1, size, 'guard', true);
    const normal = windUp(kind);
    const before = g.snapshot().strike;
    assert.ok(before.secondsLeft < normal.snapshot().strike.secondsLeft);
    assert.ok(g.boss.attackCd < normal.boss.attackCd);
    g.pause();
    Object.assign(size, {width: 240, height: 660});
    g.resize();
    g.step(3000);
    const s = g.snapshot().strike;
    assert.equal(s.secondsLeft, before.secondsLeft);
    assert.ok(s.safeRight - s.safeLeft > 20);
    g.resume();
    g.firePointer('pointerdown', 1, (s.safeLeft + s.safeRight) / 2);
    g.step(1250);
    assert.equal(g.army, 120);
    assert.equal(g.snapshot().strike, null);
  }
});

test('Guard absorbs ground hits, nova freezes their timers and victory cancels pending damage', () => {
  for (const kind of ['smash', 'spikes']) {
    const guard = windUp(kind, 1, undefined, 'guard');
    guard.skillCharge = 1;
    assert.ok(guard.castSkill());
    guard.step(1520);
    assert.equal(guard.army, 120);
    assert.equal(guard.snapshot().strike, null);
    const nova = windUp(kind, 1, undefined, 'nova');
    nova.skillCharge = 1;
    const before = nova.snapshot().strike;
    assert.ok(nova.castSkill());
    nova.step(1600);
    assert.deepEqual(nova.snapshot().strike, before);
    nova.damageTarget(nova.boss, nova.boss.maxHp, '#fff');
    assert.equal(nova.boss.strike, null);
    nova.step(2500);
    assert.equal(nova.phase, 'reward');
    assert.equal(nova.army, 120);
  }
});

test('Boss reward is paid once, milestones advance, quitting and defeat settle correctly', () => {
  const g = atBoss('volley');
  g.boss.hp = 1;
  g.step(4400);
  assert.equal(g.bosses, 1);
  assert.equal(g.gold, 90);
  assert.equal(g.nextBossAt, 900);
  assert.equal(g.phase, 'reward');
  assert.equal(g.distance, 450);
  assert.ok(g.claimRelic('hourglass'));
  g.step(700);
  assert.ok(g.distance > 450);
  g.pause();
  g.quitRun();
  assert.equal(g.result.reason, 'quit');
  assert.equal(g.result.bosses, 1);
  g.startRun(42);
  assert.equal(g.snapshot().bosses, 0);
  g.takeHit(999, g.cx, g.armyY);
  g.step(1400);
  assert.equal(g.result.reason, 'dead');
  assert.equal(g.phase, 'over');
  assert.equal(g.isRunning, false);
});

test('Spoils freeze the field, apply once, stack through the run and reset on restart', () => {
  for (const id of ['ruby', 'horn', 'hourglass']) {
    const g = atBoss('guard');
    g.army = 111;
    g.boss.hp = 1;
    g.step(5000);
    const before = g.snapshot();
    assert.equal(g.isRunning, false);
    g.step(2000);
    assert.deepEqual(g.snapshot(), before);
    const power = g.power;
    assert.equal(g.claimRelic(id), true);
    assert.equal(g.claimRelic('horn'), false);
    assert.equal(g.power, power * (id === 'ruby' ? 1.15 : 1));
    assert.equal(g.army, id === 'horn' ? 120 : 111);
    assert.equal(g.gold, id === 'horn' ? 95 : 90);
    g.skillCharge = 0;
    g.step(160);
    assert.ok(Math.abs(g.skillCharge - (id === 'hourglass' ? .013 : .01)) < 1e-6);
    g.quitRun();
    g.startRun(7);
    assert.deepEqual(g.snapshot().relics, {horn:0, ruby:0, hourglass:0});
  }
});
