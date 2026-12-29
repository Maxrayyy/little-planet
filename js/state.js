// 全局状态：当前存档、当前标签页、统一的「改完存档后重画」。
// 各个页面模块都从这里拿 save，不要各自再存一份。

import { loadSave, persist } from './store.js';
import { toast } from './ui.js';

export const state = {
  save: null,
  tab: 'planet',
  render: () => {},
};

/** 存档有改动时调用：写入 localStorage，然后重画当前页面。 */
export function commit() {
  const r = persist(state.save);
  if (!r.ok) toast('存档写入失败：' + r.error, 3000);
  state.render();
  return r;
}

export function go(tab) {
  state.tab = tab;
  window.scrollTo(0, 0);
  state.render();
}

export function initState() {
  const loaded = loadSave();
  state.save = loaded.save;
  return loaded;
}
