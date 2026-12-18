import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start, defaultSave, loadSave, persist, boosts, progression, UPGRADES, trainCamp, GROUPS, CAMP_GROUPS } from './simulation.mjs';

const { rankAt, rankInfo, meritFor, rankDamage, forgeQuote, forgeWeapon, growthFrom, FORGE_MAX, WEAPONS } = progression;
function veteran(level, forge = 0, front = 0, tactic='volley') {
  const game = start(tactic);
  const save = defaultSave();
  save.growth.merit = meritFor(level);
  save.growth.front = front;
  save.growth.cleared = front * 4;
  for (const w of WEAPONS) save.growth.forge[w.id] = forge;
  game.setSave(save, boosts(save));
  game.startRun(22);
  return game;
}

test('All camp upgrades appear once under the six original tabs with two additions per tab', () => {
  assert.deepEqual(GROUPS,['基础','军阵','远射','战技','军旗','远征']);
  assert.equal(CAMP_GROUPS.length,GROUPS.length);
  for (const [index,group] of CAMP_GROUPS.entries()) {
    assert.equal(group.length,8);
    assert.deepEqual(group.slice(0,6),UPGRADES.slice(index*6,index*6+6));
    assert.ok(group.slice(6).every(u=>u.advanced && u.max===100));
  }
  assert.deepEqual(CAMP_GROUPS.flat().map(u=>u.id).sort(),UPGRADES.map(u=>u.id).sort());
});

test('Advanced camp upgrades match the displayed tiers, price and cap for all batch sizes', () => {
  const advanced = UPGRADES.filter(u => u.advanced);
  assert.equal(advanced.length,12);
  for (const u of advanced) {
    const base=defaultSave();
    assert.equal(u.max,100);
    assert.equal(trainCamp(base,u,1),undefined);
    base.gold=1e8;
    assert.equal(trainCamp(base,u,-1),undefined);
    assert.equal(trainCamp(base,u,100),undefined);
    let single=base, batch=base;
    for (let n=1;n<=100;n++) {
      single=trainCamp(single,u,1);
      if (n%10===0) {
        batch=trainCamp(batch,u,10);
        assert.deepEqual(single,batch);
      }
      if (n===95) {
        assert.deepEqual(trainCamp(single,u,10),trainCamp(single,u,5));
      }
      if (n%25===0) {
        assert.ok(Math.abs(boosts(single).perks[u.id] / boosts(trainCamp(base,u,1)).perks[u.id] - n*1.2)<1e-6);
      }
    }
    assert.equal(base.levels[u.id],0);
    assert.equal(trainCamp(batch,u,1),undefined);
  }
});

test('Commander and magic upgrades affect damage, losses, archery, reserves and boss fights', () => {
  const g=veteran(30);
  const base=g.power;
  for (const u of UPGRADES.filter(u=>u.advanced)) g.save.levels[u.id]=25;
  g.startRun(22);
  assert.equal(g.capacity,120+9+30);
  assert.equal(g.boosts.fireRate,1.045);
  assert.equal(g.boosts.armor,0.97);
  assert.equal(g.perks.skill,36);
  assert.equal(g.perks.splash,18);
  assert.ok(Math.abs(g.power/base-1.12*1.18)<1e-8);
  g.army=g.capacity;
  g.frenzyLeft=1;
  assert.ok(Math.abs(g.power/base-1.12*1.25*1.105)<1e-8);
  g.spawnSquad(0,0,'goblin',10);
  const s=g.squads[0];
  g.arrowHit({damage:10},s);
  assert.ok(Math.abs(s.maxHp-s.hp-10*1.105*1.12)<1e-7);
  g.distance=g.nextBossAt;
  g.step(16);
  const b=g.boss;
  b.hp=b.maxHp/2;
  g.damageTarget(b,100,'#fff');
  assert.ok(Math.abs(b.maxHp/2-b.hp-113.5)<1e-7);
  b.hp=b.maxHp=1e8;
  b.breaks=3;
  g.damageTarget(b,10,'#fff');
  assert.ok(Math.abs(b.maxHp-b.hp-10-g.power*g.army*7*1.25*1.6)<1e-6);
});

test('Rank boundaries have no gaps, including beyond twenty hours', () => {
  for (let level=1; level<1000; level++) {
    const base = meritFor(level);
    assert.equal(rankAt(base),level);
    assert.equal(rankAt(meritFor(level+1)-0.001),level);
    assert.equal(rankInfo(base).earned,0);
    assert.ok(rankDamage(level+.5)>rankDamage(level));
    assert.ok(rankDamage(level+1)>rankDamage(level+.5));
  }
  assert.ok(rankAt(20 * 3600 * 12) > 340);
  assert.ok(Number.isFinite(rankDamage(rankAt(1e12))));
});

test('Short defeats, restarts and partial ranks improve subsequent shots', () => {
  const g = start();
  const initial = g.power;
  g.step(2000);
  assert.ok(g.power > initial);
  const upgraded = g.power;
  g.takeHit(999,g.cx,g.armyY);
  g.step(1500);
  assert.equal(g.phase,'over');
  assert.ok(g.snapshot().growth.gained>0);
  g.startRun(12);
  assert.ok(g.power >= upgraded);
  assert.equal(g.snapshot().growth.gained,0);
  assert.ok(g.save.growth.merit<meritFor(2));
});

test('Crediting on pause, retreat, background and boss rewards is idempotent', () => {
  const g = start();
  g.save.levels.purse = 4;
  g.startRun();
  g.step(1100);
  g.gold = 23;
  g.pause();
  const {gold, growth} = structuredClone(g.save);
  assert.equal(gold, Math.floor(23*1.6));
  g.step(5000);
  g.checkpoint();
  assert.deepEqual(g.save.growth,growth);
  g.resume();
  g.distance = g.nextBossAt;
  g.step(10);
  g.damageTarget(g.boss,g.boss.hp,'#fff');
  g.step(3000);
  assert.equal(g.phase,'reward');
  const before = structuredClone(g.save);
  g.step(5000);
  g.quitRun();
  g.checkpoint();
  assert.equal(g.save.gold,g.result.gold);
  assert.equal(g.save.gold,Math.floor(113*1.6));
  assert.deepEqual(g.save,before);
});

test('Twenty-second marches level up in combat, a missed boss stops merit', () => {
  const g = start();
  g.enemyTimer = g.gateTimer = 999;
  g.save.growth.merit = meritFor(4) - 3;
  g.startRun();
  g.enemyTimer = g.gateTimer = 999;
  g.step(20000);
  assert.equal(g.boosts.level,4);
  assert.equal(g.capacity,121);
  // A single bow has no formation spread to graze the boss.
  g.army = 1;
  g.distance = g.nextBossAt;
  g.step(16);
  g.armyX = g.targetX = g.cx + 139*g.k;
  const merit = g.save.growth.merit;
  g.step(1800);
  assert.equal(g.save.growth.merit,merit);
  g.damageTarget(g.boss,1,'#fff');
  g.step(160);
  assert.ok(g.save.growth.merit>merit);
});

test('Fronts require actual victories, skip no rewards into the wallet, and keep earlier routes open', () => {
  const g = start();
  for (let i=1;i<=4;i++) {
    g.distance = g.nextBossAt;
    g.step(16);
    assert.equal(g.save.growth.cleared,i-1);
    g.damageTarget(g.boss,g.boss.hp,'#fff');
    g.step(2200);
    assert.equal(g.save.growth.cleared,i);
    if (i<4) g.claimRelic('ruby');
  }
  assert.equal(g.save.growth.front,1);
  g.quitRun();
  const before = structuredClone(g.save);
  g.startRun();
  assert.equal(g.distance,1800);
  assert.equal(g.nextBossAt,2250);
  assert.equal(g.army,g.capacity);
  assert.equal(g.bosses,0);
  assert.equal(g.relics.ruby,3);
  g.quitRun();
  assert.equal(g.result.gold,0);
  assert.deepEqual(g.save,before);
  g.save.growth.front=0;
  g.startRun();
  assert.equal(g.distance,0);
  assert.equal(g.army,g.boosts.startArmy);
});

test('All 24 campaign standards stack once and replaying fronts cannot duplicate them', () => {
  const { STANDARDS, FRONTS, FRONT_SIZE, standardText, frontName } = progression;
  const save = defaultSave();
  const expected = boosts(save).perks;
  assert.equal(STANDARDS.length,24);
  assert.equal(FRONTS.length,STANDARDS.length);
  for (const [i,[key,gain]] of STANDARDS.entries()) {
    save.growth.cleared=(i+1)*FRONT_SIZE-1;
    assert.deepEqual(boosts(save).perks,expected);
    save.growth.cleared++;
    expected[key]+=gain;
    assert.deepEqual(boosts(save).perks,expected);
    assert.ok(standardText(i).length);
  }
  save.growth.cleared+=FRONT_SIZE;
  assert.deepEqual(boosts(save).perks,expected);
  assert.equal(standardText(24),'');
  assert.equal(frontName(24),'深渊战线 1');
});

test('Supply trips pay exactly once at four victories and retain the selected forward camp', () => {
  const g=veteran(32,0,7);
  const old=structuredClone(g.save.growth);
  g.startRun(12,true);
  assert.equal(g.distance,4*1800);
  assert.equal(g.gold,0);
  assert.equal(g.snapshot().growth.supplyBonus,1800);
  for (let i=1;i<=5;i++) {
    g.distance=g.nextBossAt;
    g.step(16);
    const bank=g.save.gold;
    g.damageTarget(g.boss,g.boss.hp,'#fff');
    g.step(2200);
    assert.equal(g.save.gold-bank,(16+i)*90+(i===4?1800:0));
    assert.equal(g.save.growth.cleared,old.cleared);
    if (i<5) g.claimRelic('ruby');
  }
  g.quitRun();
  assert.equal(g.save.growth.front,old.front);
  g.startRun(13);
  assert.equal(g.distance,7*1800);
  assert.equal(g.snapshot().growth.supplyBonus,0);
  assert.equal(progression.supplyRoute(0),undefined);
});

test('Beyond 120 troops, power increases without increasing the same boss health', () => {
  const early=veteran(1);
  const late=veteran(340,150);
  early.army=120;
  late.army=late.capacity;
  for (const g of [early,late]) {
    g.distance=g.nextBossAt;
    g.step(16);
  }
  assert.ok(late.army>early.army);
  assert.equal(late.boss.maxHp,early.boss.maxHp);
  assert.ok(late.power>early.power);
  late.boss.hp=late.boss.maxHp*.119;
  late.damageTarget(late.boss,1,'#fff');
  assert.equal(late.boss.dead,true);
});

test('Each weapon affects live combat, costs are additive, caps and failed purchases preserve balances', () => {
  const base = defaultSave();
  for (const {id} of WEAPONS) {
    const price = forgeQuote(0,10).cost;
    const original = {...base,gold:price};
    assert.equal(forgeWeapon({...original,gold:price-1},id,10),undefined);
    const upgraded = forgeWeapon(original,id,10);
    assert.equal(upgraded.gold,0);
    assert.notDeepEqual(boosts(upgraded),boosts(original));
    let singles = original;
    for (let i=0;i<10;i++) singles = forgeWeapon(singles,id,1);
    assert.deepEqual(singles,upgraded);
    assert.equal(original.growth.forge[id],0);
    upgraded.growth.forge[id]=FORGE_MAX-1;
    upgraded.gold=forgeQuote(FORGE_MAX-1,1).cost;
    const final = forgeWeapon(upgraded,id,10);
    assert.equal(final.growth.forge[id],FORGE_MAX);
    assert.equal(final.gold,0);
    assert.equal(forgeWeapon({...final,gold:1e8},id,1),undefined);
  }
  assert.equal(forgeWeapon(base,'unknown',1),undefined);
  assert.equal(forgeWeapon(base,'flag',-5),undefined);
});

test('Breakthroughs, level milestones and active banners stack on projectiles', () => {
  const g = veteran(280,120);
  g.army=100;
  g.volleys=4;
  g.gateBuffs.pierce=5;
  g.fireVolley(40,2,false);
  assert.ok(g.arrows.every(a=>a.pierce && a.flame && a.fullPierce && a.damage===40));
  g.arrows=[];
  g.fireTimer=3;
  g.mageCd=0;
  g.gateBuffs.split=3;
  g.updateFiring(0.016);
  assert.equal(g.arrows.length,3);
  assert.equal(g.arrows[1].damage,g.arrows[0].damage*0.8);
  g.skillCharge=1;
  const before=g.army;
  assert.ok(g.castSkill());
  assert.ok(g.army>before && g.rateLeft===5 && g.gateBuffs.aegis===2);
  const men=g.army;
  for (let i=0;i<5;i++) g.applyGate({kind:'shield',good:true});
  assert.equal(g.army,men+40);
  assert.equal(g.gateBuffs.frost,2);
});

test('A depleted legion revives once, then fully resets for a new run', () => {
  const g = veteran(120);
  g.army=0;
  g.step(16);
  assert.ok(g.revived);
  assert.equal(g.army,Math.ceil(g.capacity*.35));
  assert.equal(g.gateBuffs.aegis,2);
  g.army=0;
  g.step(1500);
  assert.equal(g.phase,'over');
  g.startRun(14);
  assert.ok(!g.revived);
  assert.equal(g.gateBuffs.aegis,1);
});

test('Late bosses move, remain hittable and consume the armor break on one hit only', () => {
  const g=veteran(150,40,5);
  g.distance=g.nextBossAt;
  g.step(1900);
  const b=g.boss;
  assert.notEqual(b.x,g.cx);
  g.weakenArmor(b);g.weakenArmor(b);g.weakenArmor(b);
  assert.equal(b.breaks,3);
  const hp=b.hp;
  g.damageTarget(b,100,'#fff');
  const bonus=hp-b.hp;
  const hp2=b.hp;
  g.damageTarget(b,100,'#fff');
  assert.equal(b.breaks,0);
  assert.ok(bonus>hp2-b.hp && bonus<=(hp2-b.hp)+b.maxHp*.08+0.01);
  b.attackCd=0; b.attackCount=0;
  g.updateBoss(.016);
  const s=g.snapshot().strike;
  assert.equal(s.kind,'sand');
  assert.ok(s.safeRight-s.safeLeft>20);
});

test('V3 migration is conservative and V4 restores merit, upgrades, front and old collection', () => {
  const key = 'kingdom-expedition.v1';
  const data = new Map([[key,JSON.stringify({...defaultSave(),v:3,best:1800,gold:10000,stars:{heart:1,wolf:4},king:'wolf',shards:{sun:13}})]]);
  const original = globalThis.localStorage;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }});
  try {
    let save=loadSave();
    assert.equal(save.growth.cleared,3);
    assert.equal(save.king,'wolf');
    save.growth={...growthFrom(),seconds:2864.3,merit:26400.5,cleared:8,front:2};
    save=forgeWeapon(save,'sword',10);
    assert.ok(persist(save));
    assert.deepEqual(loadSave(),save);
    const bad=growthFrom({front:99999,cleared:8,merit:NaN,forge:{bow:-7,sword:99999}});
    assert.equal(bad.front,2);
    assert.equal(bad.merit,0);
    assert.equal(bad.forge.bow,0);
    assert.equal(bad.forge.sword,FORGE_MAX);
  } finally {
    if (original) Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});
    else delete globalThis.localStorage;
  }
});
