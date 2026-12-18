import { audio } from './audio';
import { CFG } from './config';
import { boosts, persist, type SaveData } from './save';
import {
  AWAKENINGS, FORGE_MAX, FRONT_SIZE, FRONTS, TEMPER, WEAPONS,
  forgeQuote, forgeWeapon, frontName, rankInfo, standardText, traits,
} from './progression';
import { weaponArt } from './armory-art';

const el = (id: string) => document.getElementById(id)!;
const icon = (id: string) => `<svg class="ico" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const num = (v: number) => v.toLocaleString('zh-CN');
const distance = (front: number) => num(front * CFG.bossEvery * FRONT_SIZE);
type Page = 'forge' | 'awaken' | 'front';

export function setupArmory(save: SaveData, changed: () => void, toast: (s: string) => void) {
  const tabs = el('armory-tabs');
  const content = el('armory-content');
  const frame = el('armory');
  let page: Page = 'forge';
  let count = 1;

  function drawSummary() {
    const g = save.growth;
    const b = boosts(save);
    const { level, earned, needed, fraction } = rankInfo(g.merit);
    const next = AWAKENINGS.find(a => a[0] > level);
    const hours = Math.floor(g.seconds / 3600);
    const minutes = Math.floor(g.seconds / 60) % 60;
    el('armory-gold').textContent = num(save.gold);
    el('legion-overview').innerHTML = `
      <div class="rank-crest">${icon('crown')}<b>Lv.${level}</b></div>
      <div class="merit-line">
        <div><span>升级军功</span><strong>${num(earned)} / ${num(needed)}</strong></div>
        <i><i style="transform:scaleX(${fraction})"></i></i>
        <small>${next ? `Lv.${next[0]} 觉醒「${next[1]}」` : '已全部觉醒，军功继续提升伤害'}</small>
      </div>
      <div class="legion-figures">
        <div>全军伤害<b>×${b.damage.toFixed(3)}</b></div>
        <div>兵力上限<b>${num(b.gear.capacity)}</b></div>
        <div>战斗时长<b>${hours}时${minutes}分</b></div>
      </div>`;
    el('armory-start').innerHTML = `${icon('flag')}<span>出征 · ${frontName(g.front)}</span>`;
  }

  function permanentStats() {
    const { damage, perks, gear, startArmy } = boosts(save);
    const stats = [
      ['弓手齐射',perks.arrow], ['法师普攻',perks.spell], ['战技',perks.skill],
      ['骑士反击',perks.cleave], ['反弹投石',perks.reflect],
    ] as const;
    return `<details id="power-stats" ${el('power-stats')?.hasAttribute('open') ? 'open' : ''}>
      <summary>查看各兵种伤害与战技加成</summary>
      <div>${stats.map(([label,value]) => `<span>${label}<b>×${(damage * (1 + value / 100)).toFixed(2)}</b></span>`).join('')}
        <span>对首领额外<b>+${+perks.boss.toFixed(2)}%</b></span>
        <span>战技充能<b>+${+perks.recharge.toFixed(2)}%</b></span>
        <span>出征兵力<b>${save.growth.front ? gear.capacity : startArmy} 人</b></span></div>
      <p>倍率以初始军团为基准，计入等级、营地、上阵国王、军械和首通奖励。同样兵力下比较，战术、觉醒和战场临时效果另计。</p>
    </details>`;
  }

  function forgeList() {
    const cards = WEAPONS.map(w => {
      const level = save.growth.forge[w.id];
      const { end, cost } = forgeQuote(level,count);
      const tier = traits(level);
      const effect = (n:number) => '+' + (w.step * n) + (w.id === 'flag' ? '人' : '%');
      const info = tier ? w.trait + ' · ' + w.effect(tier) : 'Lv.10 解锁' + w.trait + ' · ' + w.effect(1);
      const unlocks = traits(end) > tier;
      return `<article class="gear-piece" data-gear="${w.id}">
        <div class="weapon">${weaponArt(w.id)}
          <small>${TEMPER.map(t => `<i class="${level >= t ? 'lit' : ''}"></i>`).join('')}</small>
        </div>
        <div class="gear-info">
          <h3>${w.name} <small>Lv.${level}</small></h3>
          <div>${w.stat} <b>${effect(level)}</b>${cost ? ` → <strong>${effect(end)}</strong>` : ''}</div>
        </div>
        <button data-forge="${w.id}" ${cost && save.gold >= cost ? '' : 'disabled'} aria-label="${w.name} ${cost ? '锻造 ' + (end-level) + ' 级，消耗 ' + cost + ' 金币' : '已满级'}">
          ${cost ? `<span>锻造 +${end-level}</span><small>${icon('coin')}${num(cost)}</small>` : '已满级'}
        </button>
        <p class="${tier || unlocks ? 'learned' : ''}">${icon('star')}
          ${unlocks ? '本次突破 · ' + w.effect(traits(end)) : info}
          ${tier && tier < TEMPER.length && !unlocks ? `<small>Lv.${TEMPER[tier]} 进阶</small>` : ''}
        </p>
      </article>`;
    });
    return `<div class="armory-tools"><span>锻造永久生效，每件最高 ${FORGE_MAX} 级</span>
      <div role="group" aria-label="锻造等级">${[1,5,10].map(n =>
        `<button data-count="${n}" aria-pressed="${count===n}">+${n}</button>`).join('')}</div></div>
      <div class="gear-grid">${cards.join('')}</div>
      ${permanentStats()}
      <p class="arsenal-note">军械在 10、40、80、120 级突破。王城军旗每 2 级还会让边境出征多带 1 人。</p>`;
  }

  function awakenList() {
    const { level } = rankInfo(save.growth.merit);
    const learned = AWAKENINGS.filter(a => a[0] <= level).length;
    // Keep the next reward visible even for a very advanced legion.
    const ordered = [...AWAKENINGS.slice(learned), ...AWAKENINGS.slice(0, learned).reverse()];
    return `<p class="arsenal-note">行军或命中首领可得军功，击破敌人、穿增益旗、施放战技和反弹会加速获取。每点军功都提升伤害，每升 3 级增加 1 人上限。觉醒自动生效。</p>
      <div class="armory-tools"><span>觉醒进度　${learned} / ${AWAKENINGS.length}</span><span>累计 ${num(Math.floor(save.growth.merit))} 军功</span></div>
      <div class="talent-grid">${ordered.map(([at,name,id,desc],i) =>
        `<article class="${at<=level?'obtained':i===0?'upcoming':''}">${icon(id)}
          <div><h3>${name} <small>${at<=level?'已觉醒':i===0?'即将觉醒':'待觉醒'} · Lv.${at}</small></h3>
          <p>${desc}</p></div></article>`).join('')}</div>`;
  }

  function frontList() {
    const { front, cleared } = save.growth;
    const last = Math.floor(cleared / FRONT_SIZE);
    const order = Array.from({length:Math.max(FRONTS.length,last+2)}, (_,i) => i);
    if (last > 1) order.unshift(...order.splice(last-1,3));
    return `<p class="arsenal-note">每 4 关解锁下一据点，前 ${FRONTS.length} 个战区首通各获一面永久军旗。前线据点提供满编、满精锐和赤焰宝石。跳过的路段不发奖励。</p>
      <div class="armory-tools"><span>${cleared ? `已攻克第 ${cleared} 关` : '尚未击败首领'}</span><span>下一据点　${cleared%FRONT_SIZE} / ${FRONT_SIZE}</span></div>
      <div class="front-grid">${order.map(n => {
        const unlocked = n <= last;
        const [,desc,color] = FRONTS[n] ?? ['','深渊军团持续增援','#643c7b'];
        const bonus = standardText(n);
        return `<button data-front="${n}" style="--realm:${color}" ${unlocked?'':'disabled'} aria-pressed="${front === n}">
          <span>${icon(front === n ? 'flag' : unlocked ? 'banner' : 'shield')}${n+1}</span>
          <div><h3>${frontName(n)}<small>${distance(n)} 米</small></h3><p>${desc}</p>
          ${bonus ? `<p class="standard">${n < last ? '已获得' : '首通'} · ${bonus}</p>` : ''}</div>
          <b>${front === n ? '已选' : unlocked ? '选择' : '第'+n*FRONT_SIZE+'关'}</b></button>`;
      }).join('')}</div>`;
  }

  function draw(focus?:string) {
    drawSummary();
    for (const button of tabs.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(page === button.dataset.tab));
    }
    content.innerHTML = page === 'forge' ? forgeList() : page === 'awaken' ? awakenList() : frontList();
    if (focus) content.querySelector<HTMLButtonElement>(focus)?.focus({preventScroll:true});
  }

  tabs.addEventListener('click', e => {
    const tab = (e.target as HTMLElement).closest('button')?.dataset.tab as Page;
    if (!tab) return;
    page = tab;
    audio.click();
    draw();
    frame.scrollTop = 0;
  });

  content.addEventListener('click', e => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button || button.disabled || !button.isConnected) return;
    const { count: batch, forge, front } = button.dataset;
    if (batch) {
      count = Number(batch);
      audio.click();
      draw(`[data-count="${count}"]`);
    } else if (forge) {
      if (e.detail > 1) return;
      const w = WEAPONS.find(w => w.id === forge);
      if (!w) return;
      const next = forgeWeapon(save,w.id,count);
      if (!next) return;
      if (!persist(next)) return toast('无法保存，未扣除金币');
      const upgrade = traits(save.growth.forge[w.id]) < traits(next.growth.forge[w.id]);
      Object.assign(save,next);
      changed();
      draw(`[data-forge="${w.id}"]`);
      audio.upgrade();
      const level = save.growth.forge[w.id];
      toast(w.name + ' Lv.' + level + (upgrade ? ' · ' + w.trait + '突破' : ' · ' + w.stat + '提升'));
    } else if (front !== undefined) {
      const n = Number(front);
      if (!Number.isInteger(n) || n < 0 || n * FRONT_SIZE > save.growth.cleared || n === save.growth.front) return;
      const next = { ...save, growth: { ...save.growth, front:n } };
      if (!persist(next)) return toast('无法保存出征位置');
      save.growth = next.growth;
      changed();
      draw(`[data-front="${n}"]`);
      audio.click();
      toast('下次从' + frontName(n) + '出发');
    }
  });

  return { open() {
    page = 'forge';
    count = 1;
    draw();
    frame.scrollTop = 0;
    el('armory-back').focus({preventScroll:true});
  } };
}
