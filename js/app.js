// 入口：先看有没有加密的私密包（暗号锁），再把四个标签页装起来。

import { content } from './content.js';
import { initState, state, go } from './state.js';
import { h, header, card, toast } from './ui.js';
import { registerSW, swSettled } from './pwa.js';
import {
  fetchBundle, unlockWithCode, unlockWithKey, rememberKey, rememberedKey, forgetKey, applyPrivate, setBundled,
} from './vault.js';
import { setSound } from './sfx.js';
import { homeView } from './planet.js';
import { lettersView, unread } from './letters.js';
import { playView } from './play.js';
import { settingsView } from './settings.js';

const app = document.getElementById('app');
const main = document.getElementById('main');
const tabsBar = document.getElementById('tabs');

const TABS = [
  { id: 'planet', icon: '🪐', label: '星球' },
  { id: 'play', icon: '🎮', label: '玩耍' },
  { id: 'letters', icon: '📮', label: '回忆' },
  { id: 'settings', icon: '⚙️', label: '设置' },
];

const VIEWS = { planet: homeView, play: playView, letters: lettersView, settings: settingsView };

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

/** 进门：私密内容已经解开（或者根本没有加密包），把游戏装起来 */
function start(data) {
  if (data) applyPrivate(content, data);
  const loaded = initState();
  setSound(state.save.settings.sound);
  state.render = render;
  app.classList.remove('locked');
  render();
  if (loaded.broken) {
    toast('存档读不出来，已先备份原存档并新建了一个', 4000);
  }
}

function lockView(bundle) {
  const input = h('input', {
    type: 'text',
    class: 'field lock-input',
    placeholder: '暗号',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    enterkeyhint: 'go',
  });
  const msg = h('p', { class: 'hint lock-msg' }, content.lockHint || '');
  const open = h('button', { type: 'button', class: 'sticker big', onclick: submit }, '开门');

  async function submit() {
    const code = input.value.trim();
    if (!code) return input.focus();
    open.disabled = true;
    open.textContent = '正在开门…';
    const r = await unlockWithCode(code, bundle);
    if (r.ok) {
      rememberKey(r.key);
      start(r.data);
      return;
    }
    open.disabled = false;
    open.textContent = '开门';
    msg.textContent = '暗号不对，再想想';
    msg.classList.add('bad');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
    input.select();
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });

  const panel = card(
    'tape--pink',
    '',
    h(
      'div',
      { class: 'actions' },
      h('div', { class: 'lock-ico' }, '🔒'),
      h('h2', { class: 'sec' }, '小星球锁着呢'),
      h('p', { class: 'hint' }, '输入暗号才能进来。'),
      input,
      open,
      msg,
    ),
  );
  return [header(), panel];
}

async function boot() {
  app.classList.add('locked'); // 锁着的时候不显示底部导航
  main.replaceChildren(header(), h('p', { class: 'note-line' }, '正在打开小星球…'));

  registerSW(() => {
    toast('游戏更新了，正在重新载入…');
    setTimeout(() => location.reload(), 600);
  });
  // 能申请持久化存储就申请一下，减少系统清理的机会
  navigator.storage?.persist?.().catch(() => {});

  // 等 Service Worker 接管，这样私密包直接读缓存，不会下两遍
  await swSettled();
  const bundle = await fetchBundle();
  setBundled(!!bundle);
  if (!bundle) return start(); // 没有加密包：开发模式，直接进

  const saved = rememberedKey();
  if (saved) {
    const r = await unlockWithKey(saved, bundle);
    if (r.ok) return start(r.data);
    forgetKey(); // 包换过暗号了
  }
  main.replaceChildren(...lockView(bundle));
  document.querySelector('.lock-input')?.focus();
}

boot();
