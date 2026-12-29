// 入口：把四个标签页装起来。

import { initState, state, go } from './state.js';
import { h, toast } from './ui.js';
import { registerSW } from './pwa.js';
import { homeView } from './planet.js';
import { lettersView, unread } from './letters.js';
import { matchView } from './match.js';
import { settingsView } from './settings.js';

const main = document.getElementById('main');
const tabsBar = document.getElementById('tabs');

const TABS = [
  { id: 'planet', icon: '🪐', label: '星球' },
  { id: 'play', icon: '🎮', label: '玩耍' },
  { id: 'letters', icon: '📮', label: '回忆' },
  { id: 'settings', icon: '⚙️', label: '设置' },
];

const VIEWS = { planet: homeView, play: matchView, letters: lettersView, settings: settingsView };

function render() {
  const y = window.scrollY;
  main.replaceChildren(...VIEWS[state.tab]().flat(Infinity).filter(Boolean));

  const mail = unread().length;
  tabsBar.replaceChildren(
    ...TABS.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: 'tab' + (t.id === state.tab ? ' active' : ''),
          'aria-current': t.id === state.tab ? 'page' : null,
          onclick: () => go(t.id),
        },
        h('span', { class: 'ico' }, t.icon),
        h('span', {}, t.label),
        t.id === 'letters' && mail ? h('span', { class: 'badge' }, String(mail)) : null,
      ),
    ),
  );
  window.scrollTo(0, y);
}

const loaded = initState();
state.render = render;
render();

if (loaded.broken) {
  toast('存档读不出来，已先备份原存档并新建了一个', 4000);
}

registerSW(() => {
  toast('游戏更新了，正在重新载入…');
  setTimeout(() => location.reload(), 600);
});

// 能申请持久化存储就申请一下，减少系统清理的机会
navigator.storage?.persist?.().catch(() => {});
