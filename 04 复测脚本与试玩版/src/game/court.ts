import { getUnitSprite } from './characters';
import { audio } from './audio';
import {
  KINGS, RARITIES, GUARANTEE, STAR_CAP,
  drawPrice, kingById, readyKing, shardProgress, spendShards, summon, talent, type King, type Pull,
} from './kings';
import { persist, type SaveData } from './save';

const byId = (id: string) => document.getElementById(id)!;
const button = (id: string) => byId(id) as HTMLButtonElement;
const icon = (id: string) => `<svg aria-hidden="true" class="ico"><use href="#i-${id}"/></svg>`;
export type CourtView = 'summon' | 'heroes';

function portrait(k: King) {
  const canvas = getUnitSprite('commander', 0, KINGS.indexOf(k));
  const image = document.createElement('canvas');
  image.width = canvas.width;
  image.height = canvas.height;
  image.getContext('2d')!.drawImage(canvas, 0, 0);
  image.setAttribute('aria-hidden','true');
  return image;
}

function stars(n: number) {
  return `<span class="king-stars" role="img" aria-label="${n} 星">${'★'.repeat(n)}<i>${'★'.repeat(STAR_CAP - n)}</i></span>`;
}

function card(k: King, caption: string, badge = '') {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'king-card';
  el.dataset.king = k.id;
  el.dataset.tier = String(k.tier);
  el.innerHTML = `<span class="king-art"><span class="tier">${RARITIES[k.tier]}</span></span>
    <b>${k.name}</b>${caption}
    ${badge ? `<em>${badge}</em>` : ''}`;
  el.querySelector('.king-art')!.append(portrait(k));
  return el;
}

function collectionCard(save: SaveData, k: King) {
  const { stars: n, owned, cost, ready } = shardProgress(save, k);
  let caption = !k.tier ? '<span class="king-stars">初始统帅</span>' : n ? stars(n) : '<small>未获得</small>';
  if (k.tier) {
    const amount = cost ? `${owned} / ${cost}` : `${owned} 片`;
    const label = ready ? n ? '可升星' : '可合成' : amount;
    caption += `<span class="shard-stock${ready ? ' ready' : ''}" aria-label="碎片 ${amount}">${icon('shard')}${label}</span>`;
  }
  return card(k, caption, save.king === k.id ? '上阵中' : '');
}

import { available, quota, watch } from './tap-ads';
const pullTitle = { king: '新获得', shards: '获得碎片', duplicate: '重复转化' };

export function setupCourt(save: SaveData, refresh: () => void, toast: (s: string) => void, back: () => void) {
  const stage = byId('summon-stage');
  const grid = byId('hero-grid');
  const detail = byId('hero-detail');
  const one = button('draw-one');
  const ten = button('draw-ten');
  const swap = button('court-switch');
  let view: CourtView = 'summon';
  let selected = kingById(save.king);
  let results: Pull[] = [];
  let locked = false;

  function updateWallet() {
    const ad = button('ad-draw');
    const left = 5 - quota(save).draw;
    ad.hidden = !available();
    ad.disabled = locked || left <= 0 || save.freeDraw;
    ad.textContent = save.freeDraw ? '先领取免费首抽，再看广告抽卡' : `▶ 看广告免费单抽 · 今日剩余 ${left} 次`;
    byId('court-gold').textContent = save.gold.toLocaleString('zh-CN');
    byId('pity-line').innerHTML = `${icon('crown')} 最多再抽 <b>${GUARANTEE - save.pity}</b> 次必得传说整卡`;
    for (const [el, n] of [[one, 1], [ten, 10]] as const) {
      const price = drawPrice(save, n);
      el.innerHTML = `<span>${n === 1 ? '抽一次' : '十连抽'}</span><small>${price ? icon('coin') + price : '首抽免费'}</small>`;
      el.disabled = price > save.gold || locked;
    }
  }

  function equip(k: King) {
    if (!save.stars[k.id] || k.id === save.king) return;
    const next = { ...save, king: k.id };
    if (!persist(next)) return toast('存档写入失败，请检查浏览器存储');
    save.king = k.id;
    refresh();
    audio.upgrade();
    if (view === 'heroes') renderHeroes();
    else {
      const equipped = stage.querySelector<HTMLButtonElement>('.pull-details button')!;
      equipped.disabled = true;
      equipped.textContent = '已上阵';
    }
  }

  function advance(k: King) {
    const next = spendShards(save, k);
    if (!next) return;
    if (!persist(next)) return toast('无法保存，本次未消耗碎片');
    Object.assign(save, next);
    grid.replaceChildren();
    refresh();
    renderHeroes();
    const n = save.stars[k.id];
    toast(n === 1 ? `合成成功 · ${k.name}` : `${k.name}升至 ${n} 星`);
    if (n === 1 || n === STAR_CAP) audio.victory();
    else audio.upgrade();
    detail.querySelector('.royal-portrait')!.classList.add('promoted');
  }

  function renderHeroes() {
    const k = selected;
    const { stars: n, owned, cost, ready } = shardProgress(save, k);
    const equipped = save.king === k.id;
    detail.dataset.tier = String(k.tier);
    detail.innerHTML = `<div class="royal-portrait"></div>
      <div class="royal-stats">
        <small>${RARITIES[k.tier]} · ${n ? '已获得' : '未获得'}</small>
        <h3>${k.name}</h3>
        ${k.tier ? stars(n) : ''}
        <p>${talent(k, n)}</p>
        ${!n ? '<small>抽取整卡或收集专属碎片合成</small>' : !k.tier ? '' : n === STAR_CAP ? '<small>已达满星</small>' : `<small>下一星　${talent(k,n + 1)}</small>`}
        ${k.tier ? `<div class="shard-meter${ready ? ' ready' : ''}">
          ${icon('shard')}专属碎片 <strong>${owned}${cost ? ' / ' + cost : ''}</strong>
          ${cost ? `<div><i style="width:${Math.min(100, owned / cost * 100)}%"></i></div>` : ''}
        </div>` : ''}
      </div>
      <div class="king-actions">
        <button type="button" class="${cost ? 'sub-btn' : 'big-btn'}" id="equip-king" ${equipped ? 'disabled' : ''}>${equipped ? '已上阵' : n ? '上阵' : '去抽卡'}</button>
        ${cost ? `<button type="button" class="big-btn" id="spend-shards" ${ready ? '' : 'disabled'}>${n ? '升星' : '合成'}</button>` : ''}
      </div>`;
    detail.querySelector('.royal-portrait')!.append(portrait(k));
    button('equip-king').onclick = () => n ? equip(k) : open('summon');
    if (cost) button('spend-shards').onclick = () => advance(k);
    byId('hero-count').textContent = `已收集 ${KINGS.filter(h => save.stars[h.id]).length} / ${KINGS.length}`;
    if (grid.childElementCount && grid.dataset.equipped === save.king) {
      for (const el of grid.querySelectorAll<HTMLButtonElement>('button'))
        el.setAttribute('aria-pressed', String(el.dataset.king === k.id));
      return;
    }
    grid.replaceChildren();
    grid.dataset.equipped = save.king;
    for (const hero of KINGS) {
      const item = collectionCard(save, hero);
      item.setAttribute('aria-pressed', String(hero === selected));
      item.onclick = () => {
        selected = hero;
        audio.click();
        renderHeroes();
        grid.querySelector<HTMLButtonElement>('[aria-pressed=true]')!.focus({preventScroll:true});
      };
      grid.append(item);
    }
  }

  function renderSummon() {
    stage.replaceChildren();
    const banner = document.createElement('h3');
    banner.className = 'summon-heading';
    const deck = document.createElement('div');
    stage.append(banner, deck);
    if (!results.length) {
      banner.textContent = '十二王座';
      deck.className = 'fan';
      for (const id of ['moon', 'sun', 'cosmos']) {
        const k = kingById(id);
        const item = card(k, '');
        item.onclick = () => open('heroes', k);
        deck.append(item);
      }
    } else {
      const single = results.length === 1;
      banner.textContent = single ? pullTitle[results[0].kind] : '十连招募';
      deck.className = single ? 'single-pull' : 'ten-pulls';
      results.forEach(({king:k, kind, shards}, i) => {
        const caption = shards ? `<span class="shard-drop">${icon('shard')}碎片 +${shards}</span>` : stars(1);
        const item = card(k, caption, single || kind === 'shards' ? '' : pullTitle[kind]);
        item.dataset.reward = kind;
        item.style.setProperty('--delay', (i * 55) + 'ms');
        item.onclick = () => open('heroes', k);
        deck.append(item);
      });
      const info = document.createElement('div');
      info.className = 'pull-details';
      if (single) {
        const { king: k, kind } = results[0];
        const { stars: n, owned, cost, ready } = shardProgress(save, k);
        if (kind === 'king') {
          info.innerHTML = `<b>${talent(k,n)}</b><button class="sub-btn" ${save.king === k.id ? 'disabled' : ''}>${save.king === k.id ? '已上阵' : '立即上阵'}</button>`;
          info.querySelector('button')!.onclick = () => equip(k);
        } else {
          const progress = cost ? `${n ? '升星' : '合成'}进度　${owned} / ${cost}` : `已满星 · 持有 ${owned} 片`;
          info.innerHTML = `<b>${progress}</b><button class="sub-btn">${ready ? n ? '去升星' : '去合成' : '查看角色'}</button>`;
          info.querySelector('button')!.onclick = () => open('heroes', k);
        }
      } else {
        info.textContent = '点击卡牌查看角色、合成或升星';
      }
      stage.append(info);
    }
    updateWallet();
  }

  function draw(count: 1 | 10, rewarded = false) {
    if (view !== 'summon' || locked) return;
    const ads = quota(save);
    if (rewarded && (ads.draw >= 5 || save.freeDraw || count !== 1)) return;
    const batch = summon(rewarded ? {...save,gold:save.gold + drawPrice(save,1)} : save, count);
    if (!batch) return toast('金币不足');
    if (rewarded) batch.next.ads = {...ads,draw:ads.draw+1};
    if (!persist(batch.next)) return toast('无法保存，本次抽卡未扣费');
    Object.assign(save, batch.next);
    grid.replaceChildren();
    results = batch.pulls;
    locked = true;
    refresh();
    renderSummon();
    if (results.some(p => p.king.tier === 3)) audio.victory();
    else audio.upgrade();
    window.setTimeout(() => {
      locked = false;
      updateWallet();
    }, count === 1 ? 460 : 1000);
  }

  function open(mode: CourtView, focusKing = readyKing(save) ?? kingById(save.king)) {
    view = mode;
    selected = focusKing;
    byId('summon').hidden = mode !== 'summon';
    byId('heroes').hidden = mode !== 'heroes';
    byId('court-title').textContent = mode === 'summon' ? '国王召唤' : '角色';
    swap.innerHTML = mode === 'summon' ? icon('crown') + '角色' : icon('cards') + '抽卡';
    byId('court').scrollTop = 0;
    updateWallet();
    if (view === 'heroes') {
      renderHeroes();
      const active = grid.querySelector<HTMLButtonElement>('[aria-pressed=true]')!;
      if (grid.parentElement!.scrollHeight > grid.parentElement!.clientHeight) active.scrollIntoView({block:'nearest'});
    } else renderSummon();
    button('court-back').focus({preventScroll:true});
  }
  one.onclick = () => draw(1);
  button('ad-draw').onclick = () => watch(toast,()=>draw(1,true));
  ten.onclick = () => draw(10);
  swap.onclick = () => open(view === 'heroes' ? 'summon' : 'heroes');
  button('court-back').onclick = back;
  return {
    show(mode: CourtView) {
      results = [];
      open(mode);
    },
    current: () => view,
  };
}
