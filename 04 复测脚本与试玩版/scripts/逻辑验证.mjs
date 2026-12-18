import * as lib from './模拟环境.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {start,keys,defaultSave,boosts,trainCamp,UPGRADES,progression,summon,KINGS,spendShards,addScore}=lib
const out={}
function t(i,v,...s){out[i]=[v?'通过':'失败',s.join(' ')];console.log(i,...out[i])}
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
function atBoss(tactic, size) {
  const g = start(tactic, 42, size);
  g.distance = g.nextBossAt;
  g.step(16);
  return g;
}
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
let g=start(),key=(k,down=true)=>keys.get(down?'keydown':'keyup')({key:'Arrow'+k,preventDefault(){}})
key('Right');g.step(100);g.pause();key('Right',false);g.resume();g.step(700);let x=g.armyX;g.step(150)
t(3,!g.keyRight&&Math.abs(x-g.armyX)<1,'松键后位置',x.toFixed(2),g.armyX.toFixed(2))
key('Left');g.step(120);t(4,g.armyX<x,'向左至',g.armyX.toFixed(1))
g.step(1000);let {left,right}=g.movementBounds();t(5,g.armyX>=left&&g.armyX-left<1,'左限',left,'中心',g.armyX.toFixed(2))
key('Left',false);key('Right');g.step(1800);t(6,g.armyX<=right&&right-g.armyX<1,'右限',right,'中心',g.armyX.toFixed(2))
g=start('guard',1);g.gatesPassed=g.gateRows=1;g.spawnGateRow();g.updateGates(2);g.armyX=g.gates[0].x
t(7,g.gateHint()&&g.gatesPassed===1,'预览',g.gateHint(),'通过数',g.gatesPassed)
let r=g.gates.at(-1),effects=[],apply=g.applyGate.bind(g);g.applyGate=e=>{effects.push(e);apply(e)};g.armyX=r.x;g.updateGates(1.05)
t(8,effects.length===1&&effects[0]===r.effect,'结算',effects.length,'次',effects[0]?.label)
g=start();g.spawnSquad(0,g.h*.25);g.spawnSquad(0,g.h*.48);let [far,near]=g.squads;g.fireVolley(10,1,false);g.updateArrows(.45)
t(9,near.hp===near.maxHp-10&&far.hp===far.maxHp,'前后排损伤',near.maxHp-near.hp,far.maxHp-far.hp)
g=start();g.step(220);let arrow=g.arrows.find(a=>!a.magic),sx=arrow.sx;g.firePointer('pointerdown',1,0);g.step(110);t(10,g.armyX<g.cx&&arrow.sx===sx&&g.arrows.includes(arrow),'箭起点',sx,arrow.sx,'军团横坐标',Math.round(g.armyX))
g=start();g.skillCharge=1;let a=g.castSkill(),b=g.castSkill();t(11,a&&!b,'两次释放返回',a,b);g.step(150);let c=g.castSkill();t(12,!c&&g.skillCharge<1,'能量',g.skillCharge,'释放',c)
for(let i of [13,14]){g=windUp('smash');let s=g.snapshot().strike;if(i===13)g.firePointer('pointerdown',1,(s.safeLeft+s.safeRight)/2);g.step(1350);let hp=g.army;g.step(200);t(i,hp===(i===13?120:86)&&hp===g.army,'人数 120 →',hp,'→',g.army)}
let size={width:1024,height:600},normal=windUp('smash').snapshot().strike.secondsLeft;g=windUp('smash',1,size,'guard',true);let rage=g.snapshot().strike.secondsLeft;t(15,rage<normal,'预警秒数',normal,'→',rage)
g.pause();Object.assign(size,{width:240,height:660});g.resize();g.step(3000);let s=g.snapshot().strike;g.resume();g.firePointer('pointerdown',1,(s.safeLeft+s.safeRight)/2);g.step(1250);t(16,g.army===120&&!g.snapshot().strike,'安全区宽',Math.round(s.safeRight-s.safeLeft),'剩余',g.army)
g=atBoss('guard');g.boss.hp=1;g.step(5000);let snap=JSON.stringify(g.snapshot());g.step(5000);t(17,g.phase==='reward'&&snap===JSON.stringify(g.snapshot()),'静置5秒快照一致',snap===JSON.stringify(g.snapshot()))
x=g.power;a=g.claimRelic('ruby');b=g.claimRelic('ruby');t(18,a&&!b&&g.power===x*1.15,'领取',a,b,'倍率',g.power/x)
g=veteran(120);g.army=0;g.step(16);t(19,g.revived&&g.army===Math.ceil(g.capacity*.35),'复活人数',g.army);g.army=0;g.step(1500);t(20,g.phase==='over','再次全灭状态',g.phase)
let save=defaultSave(),id=WEAPONS[0].id,N=forgeQuote(0,1).cost;save.gold=N-1;t(21,!forgeWeapon(save,id,1)&&save.gold===N-1&&!save.growth.forge[id],id,'价格',N,'余额',save.gold);save.gold=N;save=forgeWeapon(save,id,1);t(22,save.gold===0&&save.growth.forge[id]===1,'余额',save.gold,'等级',save.growth.forge[id])
g=start();g.army=119;for(let v of [1,3]){g.applyGate({kind:'add',value:v,good:true,label:'+'+v});t(v===1?23:24,g.army===120&&g.gold===(v===1?0:1),'人数',g.army,'金币',g.gold)}
save={...defaultSave(),gold:3600};let tiers=[];for(let i=1;i<=60;i++){let {next,pulls}=summon(save,1,()=>.9);save=next;tiers.push(pulls[0].king.tier);if(i===59)t(25,!tiers.includes(3)&&save.pity===59,'最高稀有度',Math.max(...tiers),'计数',save.pity);if(i===60)t(26,tiers[59]===3&&save.stars.cosmos===1,'传奇星数',save.stars.cosmos,'计数',save.pity)}
save=defaultSave();let k=KINGS.find(k=>k.tier===1&&k.id!=='heart'&&k.id!=='moon');save.shards={moon:100,[k.id]:19};t(27,!spendShards(save,k),'19片未解锁',k.id);save.shards[k.id]++;save=spendShards(save,k);t(28,save.stars[k.id]===1&&save.shards.moon===100&&!save.shards[k.id],'目标星级',save.stars[k.id],'其他碎片',save.shards.moon)
function win(){g.distance=g.nextBossAt;g.step(16);let bank=g.save.gold;g.damageTarget(g.boss,g.boss.hp,'#fff');g.step(2200);let delta=g.save.gold-bank;g.claimRelic('ruby');return delta}
g=start();let [perk,gain]=progression.STANDARDS[0],val=()=>boosts(g.save).perks[perk],base=val();for(let i=0;i<4;i++)win();t(29,val()===base+gain,perk,base,'→',val());g.quitRun();g.save.growth.front=0;g.startRun(42);for(let i=0;i<4;i++)win();t(30,val()===base+gain,'重打后',perk,val())
g=veteran(32,0,7);g.startRun(12,true);let deltas=[win(),win(),win()];t(31,deltas.every((v,i)=>v===(17+i)*90),'前三胜入账',deltas);let delta=win(),bank=g.save.gold;g.pause();g.checkpoint();g.resume();g.checkpoint();t(32,delta===3600&&g.save.gold===bank,'第四胜',delta,'再次保存余额',bank,g.save.gold)
let u=UPGRADES.find(u=>u.advanced);save=defaultSave();save.gold=1e8;save.levels[u.id]=u.max-1;let single=trainCamp(save,u,1),batch=trainCamp(save,u,10);t(45,batch.gold===single.gold&&batch.levels[u.id]===u.max,'单次与批量扣款',save.gold-single.gold,save.gold-batch.gold);let bal=batch.gold;t(46,!trainCamp(batch,u,1)&&batch.gold===bal,'满级余额',bal,batch.gold)
save=defaultSave();let score=dist=>addScore(save,{dist,name:'测试',date:1,kills:0});for(let i=1;i<=10;i++)score(i);score(11);let list=()=>save.scores.map(s=>s.dist).join(',');t(47,list()==='11,10,9,8,7,6,5,4,3,2','前十',list());let old=list();score(1);t(48,list()===old,'追加低分后',list())
fs.writeFileSync('逻辑实测.json',JSON.stringify(out,null,2))
