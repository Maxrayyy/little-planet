// 翻牌配对：赚金币的小游戏。

import { content } from './content.js';
import { dayKey } from './store.js';
import { state, commit, go } from './state.js';
import { matchLeft, matchEarnedToday } from './economy.js';
import { h, header, card, btn } from './ui.js';
import { photoURL } from './vault.js';
import { play } from './sfx.js';

const PAIRS = 8;

let game = null; // 当前这一局。离开页面再回来会接着玩；关掉游戏就丢了。

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 一局的 8 种牌面：私密包里有照片就先放照片（最多 8 张），不够再用 emoji 补 */
function pickFaces() {
  const photos = shuffle((content.matchPhotos || []).filter((id) => photoURL(id)))
    .slice(0, PAIRS)
    .map((id) => `@${id}`);
  const emoji = shuffle(content.matchFaces).slice(0, PAIRS - photos.length);
  return shuffle([...photos, ...emoji]);
}

export function startMatch() {
  const faces = pickFaces();
  const deck = shuffle([...faces, ...faces]).map((face, i) => ({ i, face, flipped: false, matched: false }));
  game = { deck, first: null, second: null, lock: false, moves: 0, pairs: 0, phase: 'playing', result: null };
  state.render();
}

export function quitMatch() {
  game = null;
}

function setStatus(g) {
  const el = document.querySelector('.match-status');
  if (el && game === g) el.textContent = `步数 ${g.moves} · 配对 ${g.pairs}/${PAIRS}`;
}

function flip(card, el) {
  const g = game;
  if (!g || g.phase !== 'playing' || g.lock || card.flipped || card.matched) return;
  card.flipped = true;
  el.classList.add('flipped');
  play('tap');
  if (!g.first) {
    g.first = { card, el };
    return;
  }

  const a = g.first;
  const b = { card, el };
  g.second = b;
  g.moves++;
  g.lock = true;
  setStatus(g);

  if (a.card.face === b.card.face) {
    setTimeout(() => {
      if (game !== g) return; // 这一局已经不要了
      a.card.matched = b.card.matched = true;
      play('pop');
      a.el.classList.add('matched');
      b.el.classList.add('matched');
      g.pairs++;
      g.first = g.second = null;
      g.lock = false;
      setStatus(g);
      if (g.pairs === PAIRS) finish(g);
    }, 280);
  } else {
    setTimeout(() => {
      if (game !== g) return;
      a.card.flipped = b.card.flipped = false;
      a.el.classList.remove('flipped');
      b.el.classList.remove('flipped');
      g.first = g.second = null;
      g.lock = false;
    }, 800);
  }
}

function finish(g) {
  const eco = content.economy;
  const save = state.save;
  const perfect = g.moves <= eco.matchPerfectMoves;
  const raw = PAIRS * eco.matchPair + (perfect ? eco.matchPerfect : 0);
  const gain = Math.min(raw, matchLeft(save)); // 每天有上限

  if (save.match.date !== dayKey()) save.match = { date: dayKey(), earned: 0, wins: 0 };
  save.match.earned += gain;
  save.match.wins++;
  save.coins += gain;

  g.phase = 'won';
  g.result = { raw, gain, perfect, capped: gain < raw };
  play('win');
  commit(); // 存档并重画，这一页会变成结算
  document.querySelector('.win')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function cardEl(card) {
  const el = h(
    'button',
    {
      type: 'button',
      class: 'mcard' + (card.flipped || card.matched ? ' flipped' : '') + (card.matched ? ' matched' : ''),
      'data-face': card.face,
      'aria-label': card.matched ? `已配对 ${card.face[0] === '@' ? '照片' : card.face}` : '一张牌',
      onclick: () => flip(card, el),
    },
    h(
      'span',
      { class: 'mcard-inner' },
      h('span', { class: 'mcard-face mcard-back' }, h('i')),
      h(
        'span',
        { class: 'mcard-face mcard-front' },
        card.face[0] === '@' ? h('img', { src: photoURL(card.face.slice(1)), alt: '' }) : card.face,
      ),
    ),
  );
  return el;
}

export function matchView(exit) {
  const eco = content.economy;
  const earned = matchEarnedToday();
  const progress = `今日已赚 ${earned} / ${eco.matchDailyCap}`;

  if (!game) {
    return [
      header('玩耍', '玩小游戏赚金币', 'tape--lav'),
      card(
        'tape--yellow',
        '',
        h('h2', { class: 'sec' }, '翻牌配对'),
        h('p', { class: 'hint' }, `每配成一对 +${eco.matchPair} 金币，${eco.matchPerfectMoves} 步以内通关再 +${eco.matchPerfect}。`),
        h('div', { class: 'bar' }, h('i', { style: { width: `${Math.round((earned / eco.matchDailyCap) * 100)}%` } })),
        h('p', { class: 'hint', style: { marginTop: '6px' } }, progress),
      ),
      h('div', { class: 'row center' }, btn('开始一局', startMatch, 'big')),
    ];
  }

  // 牌局中把说明收成一行，把高度让给牌桌
  const head = [
    header('玩耍', '玩小游戏赚金币', 'tape--lav'),
    h('div', { class: 'mini' }, h('b', {}, '翻牌配对'), h('span', {}, progress)),
  ];

  const board = h('div', { class: 'board' }, game.deck.map(cardEl));

  if (game.phase === 'won') {
    const r = game.result;
    const why = r.capped
      ? r.gain > 0
        ? '今天的金币已经赚满了，多出来的就当纯玩啦。'
        : '今天的金币已经赚满啦，这一局纯玩。'
      : r.perfect
        ? `只用 ${game.moves} 步，完美通关！`
        : `用了 ${game.moves} 步。`;
    return [
      ...head,
      board,
      card(
        'tape--pink',
        '',
        h(
          'div',
          { class: 'actions' },
          h('b', { class: 'win' }, `全部配对！+${r.gain} 金币`),
          h('p', { class: 'hint' }, why),
          h('div', { class: 'row' }, btn('再来一局', startMatch, 'big'), btn('回星球', () => { exit(); go('planet'); }, 'plain')),
        ),
      ),
    ];
  }

  return [
    ...head,
    board,
    h('p', { class: 'match-status' }, `步数 ${game.moves} · 配对 ${game.pairs}/${PAIRS}`),
    h('div', { class: 'row center' }, btn('不玩了', exit, 'plain')),
  ];
}
