// npm run growth -- [hours] [balanced|casual|rank|frontier|camp] [seed]
// Exercise the actual game with browser input and deterministic seeds. Only
// rendering, audio, storage and the time spent reading menus are omitted.
import assert from 'node:assert/strict';
import { start, boosts, defaultSave, UPGRADES, progression, trainCamp } from './simulation.mjs';

const { WEAPONS, forgeWeapon, forgeCost, FORGE_MAX, FRONT_SIZE, AWAKENINGS } = progression;
const hours = Number(process.argv[2] ?? 20);
const mode = process.argv[3] ?? 'balanced';
const firstSeed = Number(process.argv[4] ?? 77);
assert.ok(hours > 0 && hours <= 200 && ['balanced','casual','rank','frontier','camp'].includes(mode));
const save = defaultSave();
const width = mode === 'casual' ? 1280 : 390;
const g = start('guard', firstSeed, {width, height:width === 390 ? 844 : 720});
const stepMs = mode === 'casual' ? 320 : 160;
const ranking = ['levy','blade','purse','rapid','iron','banner','arrow','boss','spell','skill','elite'];
const advanced = UPGRADES.filter(u=>u.advanced);
const training = UPGRADES.filter(u=>!u.advanced).sort((a,b) => {
  const priority = u => ranking.includes(u.id) ? ranking.indexOf(u.id) : 30;
  return priority(a) - priority(b);
});

function invest() {
  if (mode === 'rank') return;
  for (const u of training) {
    while (save.levels[u.id] < u.max && u.cost(save.levels[u.id]) <= save.gold) {
      save.gold -= u.cost(save.levels[u.id]++);
    }
  }
  // Pick the least expensive piece next. All purchases use the same prices
  // as the player, with no starting gold or free draws.
  for (;;) {
    const f = save.growth.forge;
    const w = WEAPONS.reduce((a,b) => f[a.id] <= f[b.id] ? a : b);
    const u = advanced.reduce((a,b) => save.levels[a.id] <= save.levels[b.id] ? a : b);
    const campPrice = save.levels[u.id] < u.max ? u.cost(save.levels[u.id]) : Infinity;
    const forgePrice = mode !== 'camp' && f[w.id] < FORGE_MAX ? forgeCost(f[w.id]) : Infinity;
    if (Math.min(campPrice,forgePrice) > save.gold) break;
    const bought = campPrice <= forgePrice ? trainCamp(save,u,1) : forgeWeapon(save,w.id,1);
    assert.ok(bought);
    Object.assign(save, bought);
  }
}

function steer() {
  const strike = g.boss?.strike;
  if (strike && strike.t >= 0.2 && strike.t < strike.dur) {
    return g.cx + (Math.max(-110, strike.safeLeft) + Math.min(110, strike.safeRight)) * g.k / 2;
  }
  const rock = g.boss?.rocks.find(r => !r.landed && r.t >= 0.2);
  if (rock) return rock.targetX + (rock.targetX > g.cx ? -86 : 86) * g.k;
  if (g.boss) return g.boss.x;
  const flags = g.gates.filter(f => !f.passed && f.effect.good && f.y >= g.armyY - 0.62*g.laneSpeed*g.speedMul);
  const score = {mul:12,add:11,elite:10,aegis:9,split:8,shield:7,rate:6,pierce:5,rally:4,frost:3,charge:2,gold:1};
  const flag = flags.sort((a,b) => score[b.effect.kind] - score[a.effect.kind])[0];
  if (flag) return flag.x;
  if (mode === 'casual') return g.cx;
  return g.squads.filter(s => !s.dead && s.y>0).sort((a,b) => b.y-a.y)[0]?.x ?? g.cx;
}

let runs = 0, bosses = 0, deaths = 0, now = 0, lastUpgrade = 0, gap = 0;
const fights = [];
let fighting = 0, retreats = 0, errors = 0, resupply = false, supplies = 0;
const samples = [];
function sample() {
  const b = boosts(save);
  const f = Object.values(save.growth.forge);
  samples.push({
    hours: +(save.growth.seconds / 3600).toFixed(2), runs, deaths, bosses,
    highest:save.growth.cleared, level:b.level, capacity:b.gear.capacity,
    // Average damage from one archer in a normal volley, relative to a new legion.
    base:+b.damage.toFixed(3),
    arrow:+(b.damage * (1+b.perks.arrow/100)).toFixed(2),
    skills:AWAKENINGS.filter(a => a[0]<=b.level).length,
    camp:Object.values(save.levels).reduce((a,b) => a+b,0),
    advanced:advanced.reduce((a,u)=>a+save.levels[u.id],0),
    forge:f.reduce((a,b)=>a+b,0), min:Math.min(...f), max:Math.max(...f),
    spareGold:save.gold, gap:Math.ceil(gap),
  });
}
const times = [...new Set([0,60,300,900,1800,...Array.from({length:Math.floor(hours)},(_,i)=>(i+1)*3600),hours*3600])].sort((a,b)=>a-b);
sample();
times.shift();
while (now < hours*3600) {
  g.setSave(save,boosts(save));
  g.setTactic(['volley','nova','guard'][runs%3]);
  g.startRun(firstSeed + runs++, resupply);
  if (resupply) supplies++;
  let holding = false;
  const started = now;
  while (g.phase !== 'over' && now < hours*3600) {
    if (g.phase === 'reward') {
      fights.push(fighting);
      fighting = 0;
      bosses++;
      holding = false;
      // Let the player finish the current four-boss front before returning
      // to the forge. Quitting after 3 slow bosses would hide a reachable 4th.
      if (g.bosses >= FRONT_SIZE) { g.quitRun(); break; }
      assert.ok(g.claimRelic(g.army < g.capacity * 0.54 ? 'horn' : 'ruby'));
    }
    if (g.phase === 'playing' && !g.boss?.dead) {
      // The slower player occasionally stays on target instead of evading.
      const skip = mode === 'casual' && g.boss && (g.boss.attackCount + runs) % 4 === 2;
      g.firePointer(holding ? 'pointermove' : 'pointerdown',1,skip ? g.boss.x : steer());
      if (skip) errors++;
      holding = true;
      if (g.skillCharge >= 1 && (g.boss ? g.boss.y >= g.bossY : g.squads.some(s=>!s.dead && s.y>0))) g.castSkill();
    }
    const level = g.boosts.level;
    if (g.boss && !g.boss.dead) fighting += stepMs / 1000;
    g.step(stepMs);
    now = save.growth.seconds;
    assert.ok(Number.isFinite(g.army) && g.army <= g.capacity && Number.isFinite(g.gold));
    gap = Math.max(gap, now - lastUpgrade);
    if (level !== g.boosts.level) lastUpgrade = now;
    if (now >= times[0]) { sample(); times.shift(); }
    if (fighting > 240 || now - started >= 1100) { retreats++; g.quitRun(); }
  }
  if (g.phase === 'over') {
    fighting = 0;
    if (g.result.reason === 'dead') deaths++;
    resupply = (mode === 'balanced' || mode === 'casual' || mode === 'camp') && save.growth.front > 0 &&
      !resupply && g.result.reason === 'dead';
    invest();
  }
}
console.log('Mode',mode,'seed',firstSeed,'max forge levels',WEAPONS.length*FORGE_MAX, 'missed dodge inputs',errors,'supply runs',supplies);
console.table(samples);
fights.sort((a,b)=>a-b);
console.log('Boss seconds (median / 95% / max)',[0.5,0.95,1].map(q=>Math.round(fights[Math.floor((fights.length-1)*q)])), 'boss timeouts',retreats);
if (hours >= 20) {
  const hourly = samples.filter(s => Number.isInteger(s.hours));
  assert.ok(hourly.length >= 21);
  for (let i=1;i<hourly.length;i++) {
    assert.ok(hourly[i].level > hourly[i-1].level && hourly[i].arrow > hourly[i-1].arrow);
  }
  assert.ok(hourly[20].forge < WEAPONS.length * FORGE_MAX);
  assert.ok(hourly[20].gap <= 390);
  if (mode !== 'rank') {
    for (let i=1;i<=20;i++) assert.ok(hourly[i].advanced > hourly[i-1].advanced, 'No advanced training at hour '+i);
    assert.ok(hourly[20].advanced < advanced.reduce((sum,u)=>sum+u.max,0));
    if (mode !== 'camp') assert.ok(hourly[20].forge > hourly[19].forge);
    assert.ok(hourly[20].highest > hourly[15].highest);
  }
}
