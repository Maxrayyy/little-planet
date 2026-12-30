// 抓大鹅：把锅里的东西三个三个消掉，清空就抓到大鹅。

import { content } from './content.js';
import { dayKey } from './store.js';
import { state, commit } from './state.js';
import { gooseEarnedToday } from './economy.js';
import { h, btn, toast } from './ui.js';
import { play } from './sfx.js';
import { SCENE, R, createWorld, addBody, removeBody, step, isFree, wake } from './goose-physics.js';
import { makeLevel, rng } from './goose-level.js';

const DT = 1 / 60;
const TRAY = 7; // 槽位数
const START_POWERS = { out: 2, undo: 2, shuffle: 3 }; // 每局开始时每个道具的次数
const POWER_COST = 20; // 用完了，花金币再要一个
const POWER_NAMES = { out: '移出', undo: '撤回', shuffle: '洗牌' };

// 测试用：网址带 ?seed=123 时每一局都可复现
const seedParam = new URLSearchParams(location.search).get('seed');

let g = null; // 这一局
let world = null;
let els = new Map(); // 球 id → 页面元素
let raf = 0;
let lastT = 0;
let acc = 0;
let nextId = 1;

// ---------- 开局 / 离开 ----------

export function startGoose() {
  const level = state.save.goose.level;
  const rand = rng(seedParam == null ? null : Number(seedParam) * 1000 + level);
  g = {
    level,
    rand,
    phase: 'pouring', // pouring → playing → won / lost
    queue: makeLevel(level, rand),
    spawnT: 0,
    tray: [],
    busy: 0, // 正在等「三个消掉」的动画
    powers: { ...START_POWERS },
    result: null,
  };
  world = createWorld();
  nextId = 1;
  state.render();
}

export function leaveGoose() {
  g = null;
  world = null;
  els = new Map();
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}

// ---------- 物理循环 ----------

function ensureLoop() {
  if (raf || !g || !world) return;
  lastT = -1;
  acc = 0;
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!g || !world || !document.querySelector('.pot-items')) return; // 页面不在眼前就暂停
  // 时间只用 rAF 给的时间戳，两帧之间最多补 0.05 秒（切走再回来不会一口气算很多步）
  acc += lastT < 0 ? 0 : Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  while (acc >= DT) {
    simulate();
    acc -= DT;
  }
  paint();
  if (g && world && (!world.asleep || g.queue.length)) raf = requestAnimationFrame(tick);
}

function simulate() {
  if (g.phase === 'pouring' && g.queue.length && g.spawnT++ % 3 === 0) {
    const type = g.queue.shift();
    addBody(world, nextId++, type, SCENE.xmin + R + g.rand() * (SCENE.xmax - SCENE.xmin - 2 * R), -R, 0, 120);
  }
  step(world, DT);
  if (g.phase === 'pouring' && !g.queue.length && world.asleep) {
    g.phase = 'playing'; // 全倒进去、也都落稳了，可以开始点
    state.render();
  }
}

/** 把世界里的球摆到页面上：新球建元素，挪位置的改坐标，亮着的/被压着的换样式 */
function paint() {
  const box = document.querySelector('.pot-items');
  if (!box || !world) return;
  const alive = new Set();
  for (const b of world.items) {
    alive.add(b.id);
    let el = els.get(b.id);
    if (!el) {
      el = h('button', { type: 'button', class: 'g-item', 'data-type': b.type, onclick: () => pick(b) }, b.type);
      els.set(b.id, el);
      box.append(el);
      b.free = undefined; // 新建的元素先把亮/暗刷上
    }
    el.style.left = `${(((b.x - b.r) / SCENE.W) * 100).toFixed(2)}%`;
    el.style.top = `${(((b.y - b.r) / SCENE.H) * 100).toFixed(2)}%`;
    const free = isFree(world, b);
    if (free !== b.free) {
      b.free = free;
      el.classList.toggle('blocked', !free);
      el.dataset.free = free ? '1' : '0';
    }
  }
  for (const [id, el] of els) {
    if (!alive.has(id)) {
      el.remove();
      els.delete(id);
    }
  }
}

// ---------- 点球、槽位 ----------

function pick(b) {
  if (!g || g.phase !== 'playing' || g.busy) return;
  const el = els.get(b.id);
  if (!b.free) {
    // 被压着的：晃一下表示点不动
    if (el) {
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    }
    play('nope');
    return;
  }
  play('tap');
  const from = el.getBoundingClientRect();
  removeBody(world, b.id);
  els.delete(b.id);
  el.remove();
  addToTray(b.type, from);
  setStatus();
  ensureLoop();
}

function addToTray(type, from) {
  const at = g.tray.map((x) => x.type).lastIndexOf(type) + 1; // 挨着同类的放
  fly(from, type, at);
  g.tray.splice(at, 0, { id: nextId++, type });
  paintTray();

  if (g.tray.filter((x) => x.type === type).length < 3) {
    afterPick();
    return;
  }

  // 凑够三个：等飞进槽里，再消掉。整个过程都不让再点，免得槽位在动画期间变了
  const me = g;
  g.busy++;
  setTimeout(() => {
    if (g !== me) return;
    const end = g.tray.map((x) => x.type).lastIndexOf(type);
    const slots = document.querySelectorAll('.tray-slot');
    for (let i = end - 2; i <= end; i++) slots[i]?.classList.add('pop');
    play('pop');
    setTimeout(() => {
      if (g !== me) return;
      g.tray.splice(end - 2, 3);
      g.busy--;
      paintTray();
      afterPick();
    }, 260);
  }, 230);
}

function afterPick() {
  if (!g || g.phase !== 'playing') return;
  const potEmpty = !world.items.length;
  if (g.tray.length >= TRAY || (potEmpty && g.tray.length)) {
    // 槽满了；或者锅里空了、槽里还剩凑不成三个的（正常不会出现，兜底免得卡住）
    play('lose');
    g.phase = 'lost';
    state.render();
  } else if (potEmpty) {
    win();
  }
}

function win() {
  const save = state.save;
  const eco = content.economy;
  if (save.goose.date !== dayKey()) save.goose = { ...save.goose, date: dayKey(), earned: 0 };
  const gain = Math.min(eco.gooseWin, Math.max(0, eco.gooseDailyCap - save.goose.earned));
  save.goose.earned += gain;
  save.goose.wins++;
  save.coins += gain;
  save.goose.level = g.level + 1;
  g.result = { gain, capped: gain < eco.gooseWin };
  g.phase = 'won';
  play('win');
  commit();
}

function setStatus() {
  const el = document.querySelector('.match-status');
  if (!el || !g) return;
  el.textContent = g.phase === 'pouring' ? '东西正在倒进锅里…' : `锅里还剩 ${world ? world.items.length : 0} 个`;
}

function paintTray() {
  if (!g) return;
  document.querySelectorAll('.tray-slot').forEach((slot, i) => {
    const it = g.tray[i];
    const type = it ? it.type : '';
    if (slot.dataset.type !== type) {
      slot.textContent = type;
      slot.dataset.type = type;
    }
    slot.className = it ? 'tray-slot filled' : 'tray-slot'; // 顺带把上一轮「消掉」的动画类清掉
  });
}

/** 一个球从锅里飞到槽位上 */
function fly(from, type, slotIndex) {
  const slot = document.querySelectorAll('.tray-slot')[slotIndex];
  if (!slot) return;
  const to = slot.getBoundingClientRect();
  const ghost = h('span', { class: 'g-fly' }, type);
  ghost.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
  document.body.append(ghost);
  requestAnimationFrame(() => {
    ghost.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px)`;
  });
  setTimeout(() => ghost.remove(), 260);
}

// ---------- 道具 ----------

function dropBack(type, i) {
  addBody(
    world,
    nextId++,
    type,
    SCENE.xmin + R + 8 + g.rand() * (SCENE.xmax - SCENE.xmin - 2 * R - 16),
    -R - i * 2.2 * R,
    0,
    80,
  );
}

function usePower(name) {
  if (!g || g.phase !== 'playing' || g.busy) return;

  if (g.powers[name] <= 0) {
    if (state.save.coins < POWER_COST) return toast(`金币不够，再要一个要 ${POWER_COST} 金币`);
    state.save.coins -= POWER_COST;
    g.powers[name] = 1;
  }

  if (name === 'out') {
    if (!g.tray.length) return toast('槽里是空的');
    g.powers.out--;
    g.tray.splice(0, 3).forEach((it, i) => dropBack(it.type, i)); // 移出：槽里最前面的三个放回锅里
  } else if (name === 'undo') {
    if (!g.tray.length) return toast('槽里是空的');
    g.powers.undo--;
    dropBack(g.tray.pop().type, 0); // 撤回：刚拿的那个放回去
  } else if (name === 'shuffle') {
    if (!world.items.length) return;
    g.powers.shuffle--;
    const types = world.items.map((b) => b.type);
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(g.rand() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    world.items.forEach((b, i) => {
      b.type = types[i];
      b.vx = (g.rand() - 0.5) * 160; // 顺便颠一下锅
      b.vy = -g.rand() * 120;
    });
    wake(world);
  }
  play('tap');
  commit(); // 金币可能变了，重画；画完会重新把球摆上去
}

// ---------- 页面 ----------

const POT_SVG = `
<svg viewBox="0 0 340 330" aria-hidden="true">
  <g class="goose">
    <path d="M284 150C294 112 310 98 298 60" fill="none" stroke="#4b4036" stroke-width="31" stroke-linecap="round"/>
    <path d="M284 150C294 112 310 98 298 60" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"/>
    <circle cx="296" cy="52" r="20" fill="#fff" stroke="#4b4036" stroke-width="2.5"/>
    <path d="M313 48l22 6-22 9z" fill="#f2a23a" stroke="#4b4036" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="302" cy="47" r="3.2" fill="#4b4036"/>
    <ellipse cx="291" cy="60" rx="5.5" ry="3.2" fill="#f6b8b8" opacity=".85"/>
  </g>
  <path d="M30 110V250Q30 304 84 304H256Q310 304 310 250V110Z" fill="#fff3dc"/>
  <path d="M30 110V250Q30 304 84 304H256Q310 304 310 250V110" fill="none" stroke="#4b4036" stroke-width="17" stroke-linecap="round" opacity=".28"/>
  <path d="M30 110V250Q30 304 84 304H256Q310 304 310 250V110" fill="none" stroke="#e9a9a0" stroke-width="12" stroke-linecap="round"/>
</svg>`;

function overlay(exit) {
  const won = g.phase === 'won';
  const r = g.result;
  const text = won
    ? r.capped
      ? r.gain > 0
        ? `+${r.gain} 金币。今天的已经赚满，多的算纯玩。`
        : '今天的金币已经赚满啦，这一关纯玩。'
      : `+${r.gain} 金币`
    : '差一点就抓到了，再来一次？';
  return h(
    'div',
    { class: 'pot-overlay' },
    h(
      'div',
      { class: 'result' },
      h('div', { class: 'emo' }, won ? '🪿' : '😵'),
      h('b', {}, won ? '抓到大鹅啦！' : '槽位满了'),
      h('p', { class: 'hint' }, text),
      h('div', { class: 'row' }, btn(won ? '下一关' : '再来一次', startGoose, 'big'), btn('返回', exit, 'plain')),
    ),
  );
}

export function gooseView(exit) {
  const eco = content.economy;
  const playing = !!g && g.phase === 'playing';

  const top = h(
    'div',
    { class: 'goose-top' },
    btn('‹ 返回', exit, 'plain'),
    h('b', {}, `抓大鹅 · 第 ${g ? g.level : state.save.goose.level} 关`),
    h('span', {}, `今日 ${gooseEarnedToday()} / ${eco.gooseDailyCap}`),
  );

  const pot = h('div', { class: 'pot' }, h('div', { class: 'pot-art', html: POT_SVG }), h('div', { class: 'pot-items' }));
  if (g && (g.phase === 'won' || g.phase === 'lost')) pot.append(overlay(exit));

  const tray = h(
    'div',
    { class: 'tray' },
    Array.from({ length: TRAY }, () => h('span', { class: 'tray-slot' })),
  );

  const powers = h(
    'div',
    { class: 'powers' },
    Object.keys(START_POWERS).map((name) => {
      const n = g ? g.powers[name] : 0;
      const free = n > 0;
      const cant = !playing || (!free && state.save.coins < POWER_COST);
      return h(
        'button',
        { type: 'button', class: 'sticker plain', disabled: cant, onclick: () => usePower(name) },
        free ? `${POWER_NAMES[name]} ×${n}` : `${POWER_NAMES[name]} · ${POWER_COST}金币`,
      );
    }),
  );

  const status = h(
    'p',
    { class: 'match-status' },
    !g ? '' : g.phase === 'pouring' ? '东西正在倒进锅里…' : `锅里还剩 ${world ? world.items.length : 0} 个`,
  );

  // 页面是重画的：等它挂上去，再把这一局的球和槽位摆好
  requestAnimationFrame(() => {
    // 物理循环可能已经往新页面里放了一部分球，先清掉再全部重摆，免得留下孤儿
    document.querySelector('.pot-items')?.replaceChildren();
    els = new Map();
    paint();
    paintTray();
    ensureLoop();
  });

  return [top, pot, tray, powers, status];
}
