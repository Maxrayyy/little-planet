// 玩耍页：先选游戏，再进游戏。

import { content } from './content.js';
import { state } from './state.js';
import { h, header, card, btn } from './ui.js';
import { matchEarnedToday, gooseEarnedToday } from './economy.js';
import { matchView, startMatch, quitMatch } from './match.js';
import { gooseView, startGoose, leaveGoose } from './goose.js';

let mode = 'list'; // list | match | goose

export function playView() {
  if (mode === 'match') {
    return matchView(() => {
      quitMatch();
      mode = 'list';
      state.render();
    });
  }
  if (mode === 'goose') {
    return gooseView(() => {
      leaveGoose();
      mode = 'list';
      state.render();
    });
  }
  return listView();
}

function listView() {
  const save = state.save;
  const eco = content.economy;
  return [
    header('玩耍', '玩小游戏赚金币', 'tape--lav'),
    card(
      'tape--pink',
      '',
      h(
        'div',
        { class: 'game-row' },
        h('span', { class: 'game-ico' }, '🪿'),
        h(
          'div',
          {},
          h('h2', { class: 'sec' }, `抓大鹅 · 第 ${save.goose.level} 关`),
          h('p', { class: 'hint' }, '把锅里的东西三个三个消掉，清空就能抓到大鹅。'),
        ),
      ),
      h(
        'div',
        { class: 'row' },
        btn('开始', () => {
          mode = 'goose';
          startGoose();
        }, 'big'),
        h('span', { class: 'hint' }, `今日 ${gooseEarnedToday()} / ${eco.gooseDailyCap}`),
      ),
    ),
    card(
      'tape--yellow',
      '',
      h(
        'div',
        { class: 'game-row' },
        h('span', { class: 'game-ico' }, '🃏'),
        h(
          'div',
          {},
          h('h2', { class: 'sec' }, '翻牌配对'),
          h('p', { class: 'hint' }, `每配成一对 +${eco.matchPair} 金币，${eco.matchPerfectMoves} 步以内通关再 +${eco.matchPerfect}。`),
        ),
      ),
      h(
        'div',
        { class: 'row' },
        btn('开始一局', () => {
          mode = 'match';
          startMatch();
        }, 'big'),
        h('span', { class: 'hint' }, `今日 ${matchEarnedToday()} / ${eco.matchDailyCap}`),
      ),
    ),
  ];
}
