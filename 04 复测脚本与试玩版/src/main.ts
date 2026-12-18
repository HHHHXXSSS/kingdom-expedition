import { createCover, portrait } from './game/cover';
import { RELICS, SKILLS, type Relic, type Tactic } from './game/legion';
import { Game, SPECIAL_GATES, type HudState, type RunResult } from './game/game';
import type { GateBuffs } from './game/types';
import { CAMP_GROUPS, campQuote, CFG, GROUPS, UPGRADES, type UpgradeDef } from './game/config';
import { addScore, boosts as computeBoosts, loadSave, persist, saveWarning, trainCamp, type SaveData } from './game/save';
import { KINGS, kingById, readyKing, talent } from './game/kings';
import { setupCourt, type CourtView } from './game/court';
import { audio } from './game/audio';
import { clamp } from './game/ink';
import { AWAKENINGS, FRONT_SIZE, frontName, rankInfo, WEAPONS, FORGE_MAX, forgeCost, standardText, supplyRoute } from './game/progression';
import { setupArmory } from './game/armory';
import { gameBoard } from './game/tap-board';
import { adBusy, available, quota, watch } from './game/tap-ads';


const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('stage');
const save: SaveData = loadSave();
const leaderboard = gameBoard();

const screens = {
  title: $<HTMLDivElement>('title'),
  armory: $<HTMLDivElement>('armory'),
  camp: $<HTMLDivElement>('camp'),
  court: $<HTMLDivElement>('court'),
  board: $<HTMLDivElement>('board'),
  pause: $<HTMLDivElement>('pause'),
  reward: $<HTMLDivElement>('reward'),
  revive: $<HTMLDivElement>('revive'),
  over: $<HTMLDivElement>('over'),
};
const hud = $<HTMLDivElement>('hud');
const hudDist = $<HTMLElement>('hud-dist');
const hudArmy = $<HTMLElement>('hud-army');
const hudGold = $<HTMLElement>('hud-gold');
const hudKills = $<HTMLElement>('hud-kills');
const chain = $<HTMLElement>('streak-chain');
const hudCombo = $<HTMLElement>('hud-combo');
const comboFill = $<HTMLElement>('combo-fill');
const frenzy = $<HTMLElement>('streak-frenzy');
const frenzyFill = $<HTMLElement>('frenzy-fill');
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
const buffbar = $<HTMLDivElement>('buffbar');
const hint = $<HTMLDivElement>('hint');
const toastEl = $<HTMLDivElement>('toast');
const bossbar = $<HTMLDivElement>('bossbar');
const bossFill = $<HTMLElement>('boss-fill');
const bossHp = $<HTMLElement>('boss-hp');
const bossName = $<HTMLElement>('boss-name');
const bossTag = $<HTMLElement>('boss-tag');
const routeFill = $<HTMLElement>('route-fill');
const routeGoal = $<HTMLElement>('route-goal');
const routeRegion = $<HTMLElement>('route-region');
const skillButton = $<HTMLButtonElement>('skill-button');
const skillState = $<HTMLElement>('skill-state');
const skillName = $<HTMLElement>('skill-name');

const TACTICS = {
  guard: { icon: 'i-shield', description: '冲击全场，免伤 4 秒' },
  volley: { icon: 'i-bow', description: '4 秒内降下 5 轮箭雨' },
  nova: { icon: 'i-star', description: '重击全场，冻结 2 秒' },
} as const;
const cover = createCover($<HTMLCanvasElement>('hero-art'));
let selectedTactic: Tactic = save.tactic;
const route = $<HTMLElement>('route-region').closest<HTMLElement>('.route-status')!;
const fieldRank = $('field-rank');
const regions = ['翠叶林海', '琥珀秋谷', '星辉秘林'];

const game = new Game(canvas, save, computeBoosts(save), {
  checkpoint: saveProgress,
  hud: updateHud,
  boss: updateBoss,
  toast: showToast,
  gameOver: onGameOver,
  offerRevive: () => {
    if (!available()) return false;
    hide(hud);
    show(screens.revive);
    audio.duck(0.4);
    return true;
  },
  reward: offerRelics,
});

let toastTimer = 0;
let storageFailed = false;
function saveProgress() {
  const ok = persist(save);
  if (!ok && !storageFailed) showToast('存储不可用，进度暂时只保留在本页');
  storageFailed = !ok;
}
let campReturn: 'title' | 'over' = 'title';
let armoryReturn: 'title' | 'over' = 'title';
let lastBossKey = '';
let campGroup = 0;
let campCount = 1;
let courtOrigin: CourtView = 'summon';
const court = setupCourt(save, refreshMeta, showToast, () => {
  toTitle();
  $('btn-' + courtOrigin).focus({preventScroll:true});
});
function openCourt(view: CourtView) {
  courtOrigin = view;
  hideAllScreens();
  show(screens.court);
  court.show(view);
  audio.unlock();
  audio.click();
}

function show(el: HTMLElement) {
  el.hidden = false;
}
function hide(el: HTMLElement) {
  el.hidden = true;
}
function hideAllScreens() {
  for (const s of Object.values(screens)) hide(s);
  cover.setVisible(false);
  toastEl.classList.remove('show');
}
function fmt(n: number) {
  return Math.max(0, Math.round(n)).toLocaleString('zh-CN');
}

let previousCombo = 0;
function updateStreak(s: HudState) {
  hudKills.textContent = fmt(s.kills);
  chain.hidden = s.combo < 3 || s.comboLeft <= 0;
  if (!chain.hidden) {
    const tier = s.combo >= 50 ? '50' : s.combo >= 25 ? '25' : s.combo >= 10 ? '10' : '3';
    const milestone = chain.dataset.tier !== tier || Math.floor(s.combo / 50) > Math.floor(previousCombo / 50);
    if (s.combo !== previousCombo) {
      chain.dataset.tier = tier;
      hudCombo.textContent = String(s.combo);
      if (!lowMotion.matches) {
        hudCombo.animate(
          [{ transform: milestone ? 'translateY(-4px) scale(1.3)' : 'scale(1.1)' }, { transform: 'none' }],
          { duration: milestone ? 250 : 120, easing: 'ease-out' },
        );
      }
    }
    comboFill.style.transform = `scaleX(${clamp(s.comboLeft / s.comboWindow, 0, 1)})`;
  }
  previousCombo = s.combo;
  frenzy.hidden = s.frenzyLeft <= 0;
  if (!frenzy.hidden) frenzyFill.style.transform = `scaleX(${clamp(s.frenzyLeft / s.frenzyDuration, 0, 1)})`;
}

function activeGates(buffs: GateBuffs) {
  return (Object.keys(buffs) as (keyof GateBuffs)[]).filter(kind => buffs[kind] > 0);
}

function updateHud(s: HudState) {
  let message = s.gateHint;
  if (!message) {
    if (s.gatesPassed === 0 && s.stage === 0) message = '左右拖动选旗，自动向正前方齐射';
    else if (s.distance < 106 && s.skillCharge < 1)
      message = `每 40 连斩，弓手加速齐射 ${+s.frenzyDuration.toFixed(1)} 秒`;
    else if (s.skillCharge >= 1 && s.distance < 185 && s.skillLeft <= 0)
      message = matchMedia('(pointer:coarse)').matches ? '战技就绪，点右下角释放' : '战技就绪，按空格释放';
  }
  if (message && hint.textContent !== message) hint.textContent = message;
  hint.classList.toggle('gone', !message);
  hudDist.textContent = fmt(s.distance);
  hudArmy.textContent = fmt(s.army);
  hudGold.textContent = fmt(s.gold);
  updateStreak(s);
  const elite = s.elite > 1.001;
  const rate = s.rateLeft > 0;
  const shield = s.shieldLeft > 0;
  const activeFlags = activeGates(s.gateBuffs);
  const key = `${s.elite}|${rate}|${shield}|${activeFlags.join(',')}`;
  if (key !== buffbar.dataset.key) {
    buffbar.dataset.key = key;
    buffbar.innerHTML = '';
    if (elite) buffbar.appendChild(buffChip('elite', '精锐', Math.round((s.elite - 1) * 100) + '%'));
    if (rate) buffbar.appendChild(buffChip('rate', '疾风', ''));
    if (shield) buffbar.appendChild(buffChip('shield', '军盾', ''));
    for (const kind of activeFlags) buffbar.appendChild(buffChip(kind, SPECIAL_GATES[kind].label, ''));
  }
  for (const kind of activeFlags) {
    const el = buffbar.querySelector(`.buff.${kind} span`);
    const remaining = kind === 'frost' ? Math.ceil(s.gateBuffs[kind] * 10) / 10 : Math.ceil(s.gateBuffs[kind]);
    if (el) el.textContent = kind === 'aegis' ? `×${remaining}` : `${remaining}s`;
  }
  if (rate) {
    const el = buffbar.querySelector('.buff.rate span');
    if (el) el.textContent = `${Math.ceil(s.rateLeft)}s`;
  }
  if (shield) {
    const el = buffbar.querySelector('.buff.shield span');
    if (el) el.textContent = `${Math.ceil(s.shieldLeft)}s`;
  }

  routeRegion.textContent = regionName(s.stage);
  $('field-level').textContent = `Lv.${s.rank.level}`;
  $('merit-bar').style.transform = `scaleX(${s.rank.fraction})`;
  fieldRank.classList.toggle('inspired', s.inspired);
  $('field-merit').textContent = s.breaks === null ? `军功 ${s.rank.earned}/${s.rank.needed}` :
    `破甲 ${s.breaks}/3${s.wounds ? ' · ' + s.wounds + ' 层' : ''}`;
  const toBoss = Math.max(0, s.nextBossAt - s.distance);
  routeGoal.textContent = toBoss === 0 ? '首领已击败' : `距首领 ${fmt(toBoss)} 米`;
  routeFill.style.width = `${clamp((1 - toBoss / CFG.bossEvery) * 100, 0, 100)}%`;

  const tactic = SKILLS[selectedTactic];
  const fraction = s.skillLeft > 0 ? s.skillLeft / tactic.duration : s.skillCharge;
  skillButton.style.setProperty('--charge', `${Math.floor(fraction * 100)}%`);
  const ready = s.skillCharge >= 1 && s.skillLeft <= 0;
  const active = s.skillLeft > 0;
  skillButton.classList.toggle('ready', ready);
  skillButton.classList.toggle('active', active);
  skillState.textContent = active ? `${Math.ceil(s.skillLeft)}s` : ready ? '释放' : `${Math.floor(s.skillCharge * 100)}%`;
  skillButton.setAttribute('aria-label', active ? `${tactic.name}持续中` : ready ? `释放${tactic.name}` : `${tactic.name}充能${Math.floor(s.skillCharge * 100)}%`);
}

function buffChip(kind: string, label: string, extra: string) {
  const span = document.createElement('span');
  span.className = `buff ${kind}`;
  const icons: Record<string, string> = {
    elite: 'i-sword', rate: 'i-bow', shield: 'i-shield', pierce: 'i-bow',
    split: 'i-star', frost: 'i-shard', aegis: 'i-shield', rally: 'i-army',
  };
  span.innerHTML = `<svg class="ico"><use href="#${icons[kind]}"></use></svg>${label}<span>${extra}</span>`;
  return span;
}

const BOSS_NAMES = ['巨魔督军 · 格罗姆', '碎骨者 · 乌尔卡', '山岭暴君 · 托尔登', '荒原之主 · 莫戈'];
const ANCIENTS = ['古木禁卫', '焚石领主', '流光冰王', '永夜统帅'];
function regionName(stage: number) {
  return stage < FRONT_SIZE ? regions[stage % regions.length] : frontName(Math.floor(stage / FRONT_SIZE));
}

function updateBoss(b: { hp: number; max: number; index: number } | null) {
  route.hidden = !!b;
  const host = b ? bossbar : route;
  if (fieldRank.parentElement !== host) host.appendChild(fieldRank);
  if (!b) {
    bossbar.hidden = true;
    lastBossKey = '';
    return;
  }
  const enraged = b.hp <= b.max * CFG.bossEnrageRatio;
  const key = `${b.index}-${enraged}`;
  if (key !== lastBossKey) {
    lastBossKey = key;
    bossTag.textContent = enraged ? '狂暴' : '首领';
    bossTag.classList.toggle('enraged', enraged);
    const name = b.index >= 48 ? ANCIENTS[b.index % 4] : BOSS_NAMES[b.index % 4].split(' · ')[1];
    bossName.textContent = b.index < 4 ? BOSS_NAMES[b.index] : `第 ${b.index + 1} 关 · ${name}`;
  }
  const pct = clamp((b.hp / b.max) * 100, 0, 100);
  bossFill.style.width = `${pct}%`;
  bossHp.textContent = `${Math.ceil(pct)}%`;
  bossbar.hidden = false;
}

function showToast(text: string) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2100);
}

function refreshMeta() {
  const rank = rankInfo(save.growth.merit);
  $('title-level').textContent = `Lv.${rank.level}`;
  $('title-merit').style.transform = `scaleX(${rank.fraction})`;
  $('btn-armory').classList.toggle('can-forge', WEAPONS.some(({id}) =>
    save.growth.forge[id] < FORGE_MAX && forgeCost(save.growth.forge[id]) <= save.gold));
  $('title-front').textContent = frontName(save.growth.front);
  cover.setCommander(KINGS.indexOf(kingById(save.king)));
  $('free-tag').hidden = !save.freeDraw;
  const ready = readyKing(save);
  $('hero-tag').hidden = !ready;
  $('hero-tag').textContent = ready && !save.stars[ready.id] ? '可合成' : '可升星';
  $<HTMLElement>('best-dist').textContent = fmt(save.best);
  $<HTMLElement>('camp-gold').textContent = fmt(save.gold);
  $<HTMLElement>('camp-gold-2').textContent = fmt(save.gold);
  $<HTMLElement>('board-best').textContent = fmt(save.best);
  $<HTMLInputElement>('name-input').value = save.name;
}

function setMuteIcon() {
  for (const id of ['btn-mute','title-mute']) {
  const btn = $<HTMLButtonElement>(id);
  btn.innerHTML = `<svg class="ico"><use href="#${save.muted ? 'i-mute' : 'i-sound'}"></use></svg>`;
  btn.setAttribute('aria-label', save.muted ? '取消静音' : '静音');
  }
}

function beginRun(resupply = false) {
  audio.unlock();
  audio.duck(1);
  hideAllScreens();
  show(hud);
  game.setSave(save, computeBoosts(save));
  game.setTactic(selectedTactic);
  game.startRun(undefined, resupply);
  if (resupply) showToast('补给战 · 连胜 4 关额外领金币，保留原出征据点');
}

function toTitle() {
  hideAllScreens();
  hide(hud);
  show(screens.title);
  refreshMeta();
  game.phase = 'title';
  cover.setVisible(true);
  audio.duck(1);
}

function openCamp(from: 'title' | 'over') {
  campReturn = from;
  campCount = 1;
  const unfinished = (u: UpgradeDef) => save.levels[u.id] < u.max;
  if (!CAMP_GROUPS[campGroup].some(unfinished)) {
    campGroup = Math.max(0, CAMP_GROUPS.findIndex(group => group.some(unfinished)));
  }
  hideAllScreens();
  hide(hud);
  show(screens.camp);
  screens.camp.scrollTop = 0;
  $('camp-back').focus({preventScroll:true});
  refreshMeta();
  renderUpgrades();
  audio.duck(0.5);
}

const armory = setupArmory(save, () => {
  refreshMeta();
  game.setSave(save, computeBoosts(save));
}, showToast);

function openArmory(from: 'title' | 'over') {
  armoryReturn = from;
  hideAllScreens();
  show(screens.armory);
  armory.open();
  audio.unlock();
  audio.click();
  audio.duck(0.6);
}

function openBoard() {
  leaderboard.open(reason => {
    if (screens.title.hidden) return;
    $('board-status').textContent = reason;
    openLocalBoard();
  });
}

function openLocalBoard() {
  hideAllScreens();
  show(screens.board);
  renderScores();
  audio.duck(0.5);
}

function openPause() {
  if (game.phase !== 'playing') return;
  game.pause();
  toastEl.classList.remove('show');
  const { distance, melee, relics, gateBuffs, rallyKills, growth } = game.snapshot();
  const active = activeGates(gateBuffs);
  $('pause-flags').hidden = !active.length;
  $('pause-flags').textContent = active.map(kind => {
    if (kind === 'aegis') return `圣佑还能抵挡 ${gateBuffs.aegis} 次攻击`;
    const detail = {
      pierce: `穿云箭对第二队造成 ${growth.level >= 280 ? 100 : 60}% 伤害`,
      split: `分裂法球两翼各造成 ${growth.level >= 200 ? 80 : 45}% 伤害`,
      frost: '冰封令敌军和敌方弹道静止',
      rally: `收编还差 ${10 - rallyKills} 次击破可增援 1 人`,
    };
    return `${detail[kind]}（剩余 ${Math.ceil(gateBuffs[kind] * 10) / 10} 秒）`;
  }).join('\n');
  const loot = $<HTMLElement>('pause-relics');
  loot.hidden = !(relics.ruby || relics.hourglass);
  const { perks } = computeBoosts(save);
  const k = kingById(save.king);
  $('pause-king').textContent = k.name + (k.tier ? '　' + talent(k, save.stars[k.id]) : '');
  $('pause-growth').textContent = `军团 Lv.${growth.level} · 本局 +${fmt(growth.gained)} 军功 · 上限 ${growth.capacity} 人` +
    (growth.level >= 120 ? growth.revived ? ' · 不屈已用' : ' · 不屈就绪' : '');
  loot.textContent = `宝物加成　伤害 +${relics.ruby*(15+perks.ruby)}%　充能 +${relics.hourglass*(30+perks.glass)}%`;
  $<HTMLElement>('pause-dist').textContent = fmt(distance);
  $<HTMLElement>('pause-roster').textContent = `骑士 ${melee.knights}　弓手 ${melee.archers}　法师 ${melee.mages}`;
  hide(hud);
  show(screens.pause);
}

function resumeGame() {
  hide(screens.pause);
  show(hud);
  game.resume();
  audio.duck(1);
}

function offerRelics(bosses: number, army: number) {
  $('ad-loot').hidden = !game.canTakeAll || !available();
  hideAllScreens();
  hide(hud);
  show(screens.reward);
  audio.duck(0.45);
  $<HTMLElement>('loot-next').textContent = `挑一件战利品，继续前往${regionName(bosses)}`;
  const { growth, bosses: defeated } = game.snapshot();
  const unlocked = bosses > growth.startCleared && bosses % FRONT_SIZE === 0;
  const standard = unlocked && standardText(bosses/FRONT_SIZE-1);
  $('loot-growth').textContent = standard ? `夺回军旗 · 永久获得${standard}` :
    unlocked ? `新战区已解锁 · ${regionName(bosses)}可直接出征` :
    growth.supplyBonus && defeated <= FRONT_SIZE ? (defeated === FRONT_SIZE ?
      `补给完成 · 已额外获得 ${fmt(growth.supplyBonus)} 金币` :
      `补给战 ${defeated}/${FRONT_SIZE} · 连胜 4 关额外获得 ${fmt(growth.supplyBonus)} 金币`) :
    `军团 Lv.${growth.level}　军功 +${fmt(growth.gained)}　${storageFailed ? '进度未写入' : '已保存'}`;
  const options = $<HTMLElement>('loot-options');
  const { perks } = computeBoosts(save);
  const recruits = 24 + perks.horn;
  options.replaceChildren();
  for (const id of Object.keys(RELICS) as Relic[]) {
    const relic = RELICS[id];
    const button = document.createElement('button');
    const gain = Math.min(growth.capacity - army, recruits);
    const overflow = Math.floor((recruits - gain) / 3);
    const detail = id === 'ruby' ? `全军伤害 +${15 + perks.ruby}%` :
      id === 'hourglass' ? `自然充能 +${30 + perks.glass}%` :
      gain === recruits ? `立即增援 ${gain} 人` :
      [gain ? `增援 ${gain} 人` : '',overflow ? `+${overflow} 金币` : ''].filter(Boolean).join(' ');
    button.dataset.relic = id;
    button.innerHTML = `<svg aria-hidden="true"><use href="#loot-${id}"/></svg><b>${relic.name}</b><strong>${detail}</strong><small>${relic.note}</small>`;
    button.addEventListener('click', () => {
      if (!game.claimRelic(id)) return;
      hide(screens.reward);
      show(hud);
      audio.duck(1);
      showToast(`${relic.name} · ${detail}`);
    });
    options.append(button);
  }
}

function showDepartureOptions() {
  const { front } = save.growth;
  $('btn-again').querySelector('span')!.textContent = front ? `出征 · ${frontName(front)}` : '再次远征';
  const mission = supplyRoute(front);
  const button = $('btn-supply');
  button.hidden = !mission;
  if (mission) {
    button.querySelector('span')!.textContent = `补给战 · ${frontName(mission.from)}`;
    button.querySelector('small')!.textContent = `连胜 4 关额外 +${fmt(Math.floor(mission.bonus * computeBoosts(save).gold))} 金币`;
  }
}

function onGameOver(r: RunResult) {
  hide(hud);
  hint.classList.add('gone');
  save.best = Math.max(save.best, r.distance);
  addScore(save, { name: save.name || '无名远征军', dist: r.distance, kills: r.kills, date: Date.now() });
  saveProgress();
  refreshMeta();
  renderScores();
  $<HTMLElement>('over-dist').textContent = fmt(r.distance);
  $<HTMLElement>('over-kills').textContent = fmt(r.kills);
  $<HTMLElement>('over-bosses').textContent = fmt(r.bosses);
  const { gatesPassed, melee, bestCombo, growth } = game.snapshot();
  const learned = AWAKENINGS.filter(a => a[0] > growth.startLevel && a[0] <= growth.level);
  const goal = AWAKENINGS.find(a => a[0] > growth.level);
  const summary = learned.length ? '觉醒 · ' + learned.map(a => a[1]).join('、') :
    goal ? `下次觉醒 Lv.${goal[0]} · ${goal[1]}` : `军功 ${growth.earned} / ${growth.needed}`;
  $('over-growth').innerHTML = `<span><b>军团 Lv.${growth.startLevel === growth.level ? '' : growth.startLevel + ' → '}${growth.level}</b>
    <em>+${fmt(growth.gained)} 军功</em></span>
    <i><i style="transform:scaleX(${growth.fraction})"></i></i>
    <small>${growth.damageGain <= 0 ? '行军和命中首领可积累军功' : growth.damageGain < 0.01 ? '全军伤害永久提升 &lt;0.01%' : '全军伤害永久 +' + growth.damageGain.toFixed(2) + '%'}</small>
    <small>${storageFailed ? '本地存储不可用，进度未写入' : summary}</small><strong>去锻造 ›</strong>`;
  $<HTMLElement>('over-combo').textContent = fmt(bestCombo);
  $<HTMLElement>('over-summary').textContent = `穿旗 ${gatesPassed} 次　骑士反击 ${melee.attacks} 次　反弹 ${melee.parries} 次`;
  $<HTMLElement>('over-gold').textContent = fmt(r.gold);
  const double = $('ad-double');
  const left = 10 - quota(save).double;
  double.hidden = !r.gold || !left || !available();
  double.textContent = `▶ 看广告金币翻倍 · 再领 ${fmt(r.gold)}（余${left}次）`;
  double.onclick = () => {
    if (double.hidden || screens.over.hidden) return;
    watch(showToast, () => {
      const ads = quota(save);
      if (ads.double >= 10 || double.hidden) return;
      const next = {...save,gold:save.gold+r.gold,ads:{...ads,double:ads.double+1}};
      if (!persist(next)) return showToast('存档失败，未能领取奖励');
      Object.assign(save,next);
      double.hidden = true;
      $('over-gold').textContent = fmt(r.gold*2);
      refreshMeta();
      audio.upgrade();
    });
  };
  $<HTMLElement>('over-title').textContent = r.reason === 'quit' ? '撤回营地' : '军团全灭';
  $<HTMLElement>('over-best').textContent = r.isBest ? '新的最远纪录！' : `最佳纪录 ${fmt(save.best)} 米`;
  showDepartureOptions();
  hideAllScreens();
  show(screens.over);
  audio.duck(0.55);
  leaderboard.submit(r.distance, () => {
    if (!screens.over.hidden) showToast('本次成绩未能同步至 TapTap');
  });
}

// ---------- upgrades ----------

GROUPS.forEach((group, index) => {
  const btn = document.createElement('button');
  btn.textContent = group;
  btn.onclick = () => {
    campGroup = index;
    renderUpgrades();
    screens.camp.scrollTop = 0;
    audio.click();
  };
  $('camp-tabs').append(btn);
});

$('camp-batch').querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
  btn.onclick = () => {
    campCount = Number(btn.dataset.step);
    audio.click();
    renderUpgrades();
  };
});

function renderUpgrades() {
  $('camp-tabs').querySelectorAll('button').forEach((btn, idx) => {
    btn.setAttribute('aria-pressed', String(idx === campGroup));
    btn.classList.toggle('complete', CAMP_GROUPS[idx].every(u => save.levels[u.id] >= u.max));
  });
  const group = CAMP_GROUPS[campGroup];
  const batch = $('camp-batch');
  batch.querySelectorAll('button').forEach(btn =>
    btn.setAttribute('aria-pressed', String(campCount === Number(btn.dataset.step))));
  const list = $<HTMLDivElement>('upgrade-list');
  list.querySelectorAll('.up-card').forEach(card => card.remove());
  for (const def of group) {
    const level = save.levels[def.id];
    const maxed = level >= def.max;
    const { cost, end } = campQuote(def,level,campCount);
    const can = !maxed && save.gold >= cost;
    const card = document.createElement('article');
    card.className = def.advanced ? 'up-card advanced' : 'up-card';
    const upgrade = Math.floor(level / 25) < Math.floor(end / 25);
    const pips = def.advanced ? Array.from({length:4}, (_,i) =>
      `<i class="camp-meter"><i style="width:${clamp(level - i*25,0,25)*4}%"></i></i>`).join('') :
      Array.from({ length: def.max }, (_, i) => `<i class="pip${i < level ? ' on' : ''}"></i>`).join('');
    const desc = def.bonus ? `${def.tagline}<br><b>${def.bonus(level)}</b>${maxed ? '' : ' → <strong>' + def.bonus(end) + '</strong>'}` :
      maxed ? def.desc(level).replace(/（下一级[^）]*）/g, '') : def.desc(level);
    card.innerHTML = `
      <div class="up-icon"><svg class="ico"><use href="#${def.icon}"></use></svg></div>
      <div class="up-main">
        <div class="up-name">${def.name}<small>${maxed ? '已满级' : `Lv.${level}/${def.max}`}</small></div>
        <div class="pips">${pips}</div>
        <p class="up-desc">${desc}</p>
      </div>
      <button class="up-buy" aria-label="${def.name} ${maxed ? '已满级' : '提升' + (end-level) + '级，' + cost + '金币'}" data-id="${def.id}" ${maxed || !can ? 'disabled' : ''}>
        <svg class="ico"><use href="#i-coin"></use></svg>
        <span>${maxed ? '满级' : fmt(cost)}</span>
        ${maxed ? '' : def.advanced ? '<small>' + (upgrade ? '突破' : '强化') + ' +' + (end-level) + '</small>' : '<small>金币</small>'}
      </button>`;
    list.insertBefore(card, def.advanced ? null : batch);
  }
  list.querySelectorAll<HTMLButtonElement>('.up-buy').forEach((btn) => {
    btn.addEventListener('click', () => buyUpgrade(btn.dataset.id as UpgradeDef['id']));
  });
}

function buyUpgrade(id: UpgradeDef['id']) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return;
  const level = save.levels[id];
  if (level >= def.max) return;
  const next = trainCamp(save, def, campCount);
  if (!next) {
    showToast('金币不够，再去远征一趟吧');
    return;
  }
  if (!persist(next)) return showToast('无法保存，本次强化未扣费');
  Object.assign(save, next);
  game.setSave(save, computeBoosts(save));
  refreshMeta();
  renderUpgrades();
  audio.unlock();
  document.querySelector<HTMLButtonElement>(`.up-buy[data-id="${id}"]`)?.focus({preventScroll:true});
  audio.upgrade();
  const breakthrough = Math.floor(level / 25) < Math.floor(next.levels[id] / 25);
  showToast(`${def.name} 提升至 Lv.${next.levels[id]}` + (breakthrough ? ' · 突破！额外获得 5 级效果' : ''));
}

// ---------- scores ----------

function renderScores() {
  const list = $<HTMLOListElement>('score-list');
  list.innerHTML = '';
  const empty = $<HTMLElement>('board-empty');
  if (save.scores.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  save.scores.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = `score-row${i === 0 ? ' top1' : ''}`;
    const rank = document.createElement('span');
    rank.className = 'score-rank';
    rank.textContent = `${i + 1}`;
    const name = document.createElement('span');
    name.className = 'score-name';
    name.textContent = s.name;
    const dist = document.createElement('span');
    dist.className = 'score-dist';
    dist.innerHTML = `${fmt(s.dist)}<small>米</small>`;
    li.append(rank, name, dist);
    list.appendChild(li);
  });
}

function choose(id: Tactic) {
  selectedTactic = id;
  game.setTactic(id);
  cover.choose(id);
  for (const card of document.querySelectorAll<HTMLButtonElement>('.tactic-card')) {
    const active = card.dataset.tactic === id;
    card.classList.toggle('selected', active);
    card.setAttribute('aria-pressed', String(active));
  }
  const skill = SKILLS[id];
  $<HTMLElement>('detail-icon').setAttribute('href', '#' + TACTICS[id].icon);
  $<HTMLElement>('detail-skill').textContent = skill.name;
  $<HTMLElement>('detail-desc').textContent = TACTICS[id].description;
  skillName.textContent = skill.name;
  skillButton.style.setProperty('--skill-color', skill.color);
  skillButton.querySelector('use')?.setAttribute('href', '#' + TACTICS[id].icon);
}

function cast() {
  if (game.phase !== 'playing') return;
  if (!game.castSkill() && !skillButton.classList.contains('ready')) {
    showToast(skillButton.classList.contains('active') ? '战技生效中' : '战技蓄力中，击败敌群可加速');
  }
}

// ---------- wiring ----------
$('btn-summon').onclick = () => openCourt('summon');
$('btn-heroes').onclick = () => openCourt('heroes');
$('btn-armory').onclick = () => openArmory('title');
$('over-growth').onclick = () => openArmory('over');
$('armory-start').onclick = () => beginRun();
$('armory-back').onclick = () => {
  if (armoryReturn === 'over') {
    hide(screens.armory);
    show(screens.over);
    showDepartureOptions();
    $('over-growth').focus({preventScroll:true});
  } else {
    toTitle();
    $('btn-armory').focus({preventScroll:true});
  }
};

$<HTMLButtonElement>('btn-start').addEventListener('click', () => {
  const input = $<HTMLInputElement>('name-input');
  const name = input.value.trim().slice(0, 10) || '无名远征军';
  save.name = name;
  input.value = name;
  persist(save);
  beginRun();
});

document.querySelectorAll<HTMLButtonElement>('.tactic-card').forEach((button) => {
  const id = button.dataset.tactic as Tactic;
  portrait($<HTMLCanvasElement>('tactic-' + id), id);
  button.addEventListener('click', () => {
    choose(id);
    audio.select(id);
    save.tactic = id;
    persist(save);
  });
});

skillButton.addEventListener('click', cast);
$('end-run').onclick = () => game.resolveRevive(false);
$('ad-revive').onclick = () => watch(showToast, () => {
  hide(screens.revive);
  show(hud);
  game.resolveRevive(true);
  audio.duck(1);
  if (document.hidden) openPause();
});
$('ad-loot').onclick = () => watch(showToast, () => {
  if (!game.claimAll()) return;
  hide(screens.reward);
  show(hud);
  audio.duck(1);
  showToast('已获得号角、宝石和漏斗');
  if (document.hidden) openPause();
});
$<HTMLButtonElement>('loot-exit').addEventListener('click', () => game.quitRun());

$<HTMLButtonElement>('btn-camp').addEventListener('click', () => openCamp('title'));
$<HTMLButtonElement>('btn-board').addEventListener('click', openBoard);
$<HTMLButtonElement>('camp-back').addEventListener('click', () => {
  if (campReturn === 'over') {
    hide(screens.camp);
    show(screens.over);
    showDepartureOptions();
  } else {
    toTitle();
  }
});
$<HTMLButtonElement>('board-back').addEventListener('click', toTitle);

$<HTMLButtonElement>('btn-pause').addEventListener('click', openPause);
$<HTMLButtonElement>('btn-resume').addEventListener('click', resumeGame);
$<HTMLButtonElement>('btn-quit').addEventListener('click', () => {
  hide(screens.pause);
  game.quitRun();
});

$('btn-again').onclick = () => beginRun();
$('btn-supply').onclick = () => beginRun(true);
$<HTMLButtonElement>('btn-over-camp').addEventListener('click', () => openCamp('over'));
$<HTMLButtonElement>('btn-over-title').addEventListener('click', toTitle);

for (const id of ['title-mute','btn-mute']) $<HTMLButtonElement>(id).addEventListener('click', () => {
  save.muted = !save.muted;
  audio.unlock();
  audio.setMuted(save.muted);
  persist(save);
  setMuteIcon();
});

$<HTMLInputElement>('name-input').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  save.name = input.value.trim().slice(0, 10) || '无名远征军';
  input.value = save.name;
  persist(save);
});

window.addEventListener('keydown', (e) => {
  if (adBusy()) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
  if (e.code === 'Space' && game.phase === 'playing') {
    e.preventDefault();
    if (!e.repeat) cast();
    return;
  }
  if (e.repeat) return;
  if (e.key === 'Escape' && !screens.armory.hidden) { $('armory-back').click(); return; }
  if (e.key === 'Escape' && !screens.court.hidden) { $('court-back').click(); return; }
  if (e.key === 'Escape' && !screens.camp.hidden) { $<HTMLButtonElement>('camp-back').click(); return; }
  if (e.key === 'Escape' && !screens.board.hidden) { toTitle(); return; }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (game.phase === 'playing') openPause();
    else if (game.phase === 'paused') resumeGame();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'playing') openPause();
});
window.addEventListener('pagehide', () => game.checkpoint());

window.addEventListener('resize', () => game.resize());
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => game.resize()).observe(canvas);
}

// ---------- boot ----------

refreshMeta();
choose(selectedTactic);
setMuteIcon();
renderScores();
renderUpgrades();
audio.setMuted(save.muted);
hideAllScreens();
show(screens.title);
cover.setVisible(true);

if (saveWarning) showToast(saveWarning);

// Playtest bridge: deterministic hooks for automated checks.
(globalThis as unknown as { __OHMYGAME_PLAYTEST__: unknown }).__OHMYGAME_PLAYTEST__ = {
  snapshot: () => ({
    ...game.snapshot(),
    saveGold: save.gold, freeDraw: save.freeDraw, pity: save.pity,
    selectedFront: save.growth.front, permanentDamage: computeBoosts(save).damage,
    collection: { ...save.stars }, shards: { ...save.shards },
    courtView: screens.court.hidden ? null : court.current(),
    best: save.best,
    screen: (Object.keys(screens) as (keyof typeof screens)[]).find((k) => !screens[k].hidden) ?? 'game',
  }),
  reset: () => {
    save.name = save.name || '无名远征军';
    beginRun();
    return game.snapshot();
  },
  setSeed: (seed: number) => {
    game.setSeed(seed);
  },
  step: (ms: number) => {
    game.step(ms);
    return game.snapshot();
  },
  forceGate: (kind: 'good' | 'bad') => {
    game.forceGate(kind);
  },
};
