// 信箱：回忆和惊喜。负责判断「现在能不能拆」、拆信、纪念册和贴纸册。

import { content } from './content.js';
import { dayKey, shiftDay, daysBetween } from './store.js';
import { state, commit } from './state.js';
import { planetLevel, plotLevel, plotDef } from './economy.js';
import { collectedCount } from './gacha.js';
import { h, header, toast } from './ui.js';
import { photoURL } from './vault.js';
import { play } from './sfx.js';

const pad = (n) => String(n).padStart(2, '0');
const today = () => dayKey();
const WINDOW = 3; // 周年和固定日期的惊喜：日子当天起 3 天内都能拆

export const togetherSince = (save = state.save) => save.togetherSince || content.togetherSince;

export const daysTogether = (save = state.save) => {
  const s = togetherSince(save);
  return s ? daysBetween(s) : null;
};

// ---------- 解锁条件 ----------

function needMet(need, save) {
  if (!need) return true;
  if (need.plot) return plotLevel(need.plot, save) >= need.level;
  if (need.planet) return planetLevel(save) >= need.planet;
  return false;
}

function needLabel(need) {
  if (!need) return '';
  if (need.plot) return `${plotDef(need.plot)?.name || need.plot} Lv${need.level} 解锁`;
  if (need.planet) return `星球 Lv${need.planet} 解锁`;
  return '';
}

/** 这个月日最近一次是哪天：今年还没到就是去年 */
function lastOccurrence(m, d, t) {
  const y = +t.slice(0, 4);
  const md = `${pad(m)}-${pad(d)}`;
  return t >= `${y}-${md}` ? `${y}-${md}` : `${y - 1}-${md}`;
}

/** 惊喜的规则。前提不满足（比如没设纪念日）返回 null。 */
function surpriseRule(s, save) {
  if (s.playDays != null) {
    return { due: shiftDay(dayKey(new Date(save.createdAt)), s.playDays), label: `养小星球的第 ${s.playDays} 天` };
  }
  if (s.days != null) {
    const since = togetherSince(save);
    return since ? { due: shiftDay(since, s.days - 1), label: `在一起第 ${s.days} 天` } : null;
  }
  if (s.yearly) {
    const since = togetherSince(save);
    if (!since) return null;
    const [y, m, d] = since.split('-').map(Number);
    return { yearly: { y, m, d }, label: '周年纪念日' };
  }
  if (s.date) {
    const [m, d] = s.date.split('-').map(Number);
    return { fixed: { m, d }, label: '特别的日子' };
  }
  return null;
}

/** 惊喜现在能不能拆 */
function surpriseOpen(s, save) {
  const r = surpriseRule(s, save);
  if (!r) return false;
  const t = today();
  if (r.due) return t >= r.due;
  if (r.yearly) {
    const occ = lastOccurrence(r.yearly.m, r.yearly.d, t);
    if (+occ.slice(0, 4) <= r.yearly.y) return false; // 在一起当年不算周年
    return daysBetween(occ, t) <= WINDOW; // 日子当天起，几天内都能拆
  }
  return daysBetween(lastOccurrence(r.fixed.m, r.fixed.d, t), t) <= WINDOW;
}

/** 下一个还没到的惊喜：{ title, days }，days 是还要等几天（0 = 就是今天） */
export function nextOccurrence(save = state.save) {
  const t = today();
  const y = +t.slice(0, 4);
  let best = null;
  const consider = (due, title) => {
    if (due >= t && (!best || due < best.due)) best = { due, title };
  };
  for (const s of content.surprises) {
    const r = surpriseRule(s, save);
    if (!r) continue;
    if (r.due) {
      consider(r.due, s.title);
    } else if (r.yearly) {
      const md = `${pad(r.yearly.m)}-${pad(r.yearly.d)}`;
      const due = t <= `${y}-${md}` ? `${y}-${md}` : `${y + 1}-${md}`;
      if (+due.slice(0, 4) > r.yearly.y) consider(due, s.title);
    } else if (r.fixed) {
      const md = `${pad(r.fixed.m)}-${pad(r.fixed.d)}`;
      consider(t <= `${y}-${md}` ? `${y}-${md}` : `${y + 1}-${md}`, s.title);
    }
  }
  return best ? { title: best.title, days: daysBetween(t, best.due) - 1 } : null;
}

// ---------- 清单 ----------

/** 信箱里的所有东西。open = 现在能不能拆；没拆过的就是新信。 */
export function allLetters(save = state.save) {
  const out = [];
  for (const m of content.memories) {
    out.push({ ...m, kind: 'memory', key: `m:${m.id}`, open: needMet(m.need, save), hint: needLabel(m.need) });
  }
  for (const s of content.surprises) {
    const r = surpriseRule(s, save);
    if (!r) continue;
    out.push({ ...s, kind: 'surprise', key: `s:${s.id}`, open: surpriseOpen(s, save), hint: r.label });
  }
  return out;
}

export function unread(save = state.save) {
  return allLetters(save).filter((it) => it.open && !save.letters.read[it.key]);
}

// ---------- 拆信 ----------

const HEART = 'M0 4C-8-1-6-8-2.5-8C-1-8 0-7 0-5.5C0-7 1-8 2.5-8C6-8 8-1 0 4Z';

/** 没配照片的信用一张随机小涂鸦代替，同一封信的涂鸦固定不变 */
function doodle(seedStr) {
  let seed = 7;
  for (const ch of seedStr) seed = (seed * 31 + ch.codePointAt(0)) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const bg = ['#fde2e4', '#e2f0cb', '#fff1b8', '#d7e8fb', '#e8dff5', '#ffe5d0'][Math.floor(rnd() * 6)];
  const ink = ['#e8747c', '#f2c14e', '#9fd3b6', '#a9cdf0', '#c9a77c'];
  let shapes = '';
  for (let i = 0; i < 7; i++) {
    const x = (14 + rnd() * 132).toFixed(1);
    const y = (14 + rnd() * 92).toFixed(1);
    const s = 0.6 + rnd() * 1.1;
    const c = ink[Math.floor(rnd() * ink.length)];
    shapes +=
      i % 3 === 2
        ? `<circle cx="${x}" cy="${y}" r="${(5 * s).toFixed(1)}" fill="${c}" opacity=".8"/>`
        : `<path d="${HEART}" fill="${c}" transform="translate(${x} ${y}) rotate(${Math.round(rnd() * 40 - 20)}) scale(${s.toFixed(2)})"/>`;
  }
  return `<svg viewBox="0 0 160 120" role="img" aria-label="小涂鸦"><rect width="160" height="120" fill="${bg}"/>${shapes}</svg>`;
}

function picture(item) {
  const url = item.photo ? photoURL(item.photo) : null;
  return url ? h('img', { src: url, alt: item.title }) : h('div', { html: doodle(item.key) });
}

export function openLetter(item) {
  const isNew = !state.save.letters.read[item.key];
  const backdrop = h('div', { class: 'letter-backdrop' });
  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };

  const letter = () =>
    backdrop.replaceChildren(
      h(
        'article',
        { class: 'letter' },
        h('div', { class: 'photo' }, picture(item)),
        h('h2', {}, item.title, item.placeholder ? h('span', { class: 'tag' }, '占位文案') : null),
        String(item.text || '')
          .split('\n')
          .map((line) => h('p', {}, line || ' ')),
        h('p', { class: 'sign' }, `—— ${content.myName}`),
        h(
          'button',
          {
            type: 'button',
            class: 'sticker',
            onclick: () => {
              if (isNew) {
                state.save.letters.read[item.key] = Date.now();
                play('pop');
                commit();
                toast('已收进纪念册');
              }
              close();
            },
          },
          isNew ? '收好' : '合上',
        ),
      ),
    );

  if (isNew) {
    backdrop.replaceChildren(
      h(
        'button',
        {
          type: 'button',
          class: 'envelope',
          'aria-label': '拆开信封',
          onclick: () => {
            play('open');
            letter();
          },
        },
        h('span', { class: 'seal' }, '♥'),
        h('span', { class: 'tip' }, '轻点拆开'),
      ),
    );
  } else {
    letter();
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
}

// ---------- 页面 ----------

const SEGS = [
  { id: 'mail', label: '信件' },
  { id: 'album', label: '纪念册' },
  { id: 'stickers', label: '贴纸' },
];
let seg = 'mail';

export function lettersView() {
  const items = allLetters();
  const fresh = items.filter((it) => it.open && !state.save.letters.read[it.key]);
  const nav = h(
    'div',
    { class: 'seg' },
    SEGS.map((s) =>
      h(
        'button',
        {
          type: 'button',
          class: s.id === seg ? 'on' : '',
          onclick: () => {
            seg = s.id;
            state.render();
          },
        },
        s.id === 'mail' && fresh.length ? `${s.label} ${fresh.length}` : s.label,
      ),
    ),
  );
  const body = seg === 'mail' ? mailList(fresh) : seg === 'album' ? album(items) : stickerBook();
  return [header('回忆', '信、纪念册和贴纸', 'tape--sky'), nav, ...body];
}

/** 信封上写的是「这封信从哪来」，不是解锁条件 */
function fromLabel(it) {
  if (it.kind === 'surprise') return it.hint;
  const m = /^(.+?) 解锁$/.exec(it.hint);
  return m ? `${m[1]} 的回忆` : '我写给你的';
}

function mailList(fresh) {
  if (!fresh.length) {
    return [
      h(
        'section',
        { class: 'card' },
        h('span', { class: 'tape tape--pink' }),
        h('p', { class: 'empty' }, '信箱里没有新信'),
        h('p', { class: 'hint' }, '升级小屋和星球，或者等到纪念日，信会自己来的。'),
      ),
    ];
  }
  return [
    h(
      'div',
      { class: 'env-list' },
      fresh.map((it) =>
        h(
          'button',
          { type: 'button', class: 'env', onclick: () => openLetter(it) },
          h('span', { class: 'ico' }, '✉️'),
          h('span', {}, h('b', {}, it.kind === 'memory' ? '一封回忆' : '一份惊喜'), h('small', {}, `${fromLabel(it)} · 轻点拆开`)),
        ),
      ),
    ),
  ];
}

function album(items) {
  const save = state.save;
  const read = items.filter((it) => save.letters.read[it.key]);
  const locked = items.filter((it) => !save.letters.read[it.key]);
  return [
    read.length
      ? h(
          'div',
          { class: 'album' },
          read.map((it) =>
            h(
              'button',
              { type: 'button', class: 'polaroid', onclick: () => openLetter(it) },
              h('span', { class: 'pic' }, picture(it)),
              h('span', {}, it.title),
            ),
          ),
        )
      : h('p', { class: 'note-line' }, '纪念册还是空的，去信箱拆一封吧。'),
    locked.length
      ? [
          h('h3', { class: 'sub' }, `还没收到的 ${locked.length} 封`),
          h(
            'div',
            { class: 'album' },
            locked.map((it) =>
              h(
                'div',
                { class: 'polaroid locked' },
                h('span', { class: 'pic' }, '🔒'),
                h('span', {}, it.kind === 'memory' ? it.hint : `${it.hint} · 还没到`),
              ),
            ),
          ),
        ]
      : null,
  ];
}

function stickerBook() {
  const save = state.save;
  return [
    h('p', { class: 'note-line' }, `已收集 ${collectedCount(save)} / ${content.stickers.length}`),
    h(
      'div',
      { class: 'stickers' },
      content.stickers.map((s) => {
        const n = save.stickers[s.id] || 0;
        return h(
          'div',
          { class: 'sticker-cell' + (n ? '' : ' missing') },
          h('span', { class: 'emo' }, n ? s.emoji : '？'),
          h('small', {}, n ? s.name + (n > 1 ? ` ×${n}` : '') : '还没抽到'),
        );
      }),
    ),
  ];
}
