// 几个小工具：建 DOM、弹提示、底部抽屉、通用的小部件。

import { content } from './content.js';

/** h('div', { class: 'x', onclick: fn }, child, '文字', ...) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v; // 只用于本项目里的静态 SVG 字符串
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

let toastTimer = 0;

export function toast(msg, ms = 1800) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** 底部抽屉。build(body, close) 往 body 里放内容。返回 close。 */
export function openSheet(title, build) {
  const body = h('div', { class: 'sheet-body' });
  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  const backdrop = h(
    'div',
    { class: 'sheet-backdrop', onclick: (e) => { if (e.target === backdrop) close(); } },
    h(
      'div',
      { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'sheet-grip' }),
      h(
        'div',
        { class: 'sheet-head' },
        h('h2', {}, title),
        h('button', { class: 'sheet-x', type: 'button', 'aria-label': '关闭', onclick: close }, '×'),
      ),
      body,
    ),
  );
  build(body, close);
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
  return close;
}

/** 页头：一条胶带 + 标题 + 副标题 */
export function header(title = content.title, sub = content.tagline, tape = '') {
  return h(
    'header',
    { class: 'title' },
    h('span', { class: 'tape ' + tape }),
    h('h1', {}, title),
    h('p', {}, sub),
  );
}

/** 卡片：胶带 + 虚线缝线。cls 是额外样式，比如 'days' */
export function card(tape, cls, ...children) {
  return h('section', { class: 'card ' + cls }, h('span', { class: 'tape ' + tape }), ...children);
}

/** 贴纸按钮 */
export function btn(label, onclick, cls = '') {
  return h('button', { type: 'button', class: 'sticker ' + cls, onclick }, label);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return false;
  }
}

/** 剪贴板用不了时，退回到让用户手动复制 */
export function showCopyFallback(title, hint, text) {
  openSheet(title, (body) => {
    const area = h('textarea', { class: 'field', readonly: true }, text);
    body.append(h('p', { class: 'hint' }, hint), area);
    area.focus();
    area.select();
  });
}

export function fmtBytes(n) {
  if (n == null || !Number.isFinite(n)) return '未知';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
