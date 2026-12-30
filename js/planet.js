// 星球页：天数、金币、星球和地块、签到、安装引导。

import { content } from './content.js';
import { dayKey } from './store.js';
import { state, commit, go } from './state.js';
import {
  plotDef, plotLevel, planetLevel, maxPlanetLevel, nextStreak, checkInReward,
  harvestAmount, notesPerDay,
} from './economy.js';
import { daysTogether, unread, nextOccurrence } from './letters.js';
import { pull, collectedCount } from './gacha.js';
import { h, header, card, btn, toast, openSheet, copyText, showCopyFallback } from './ui.js';
import { play } from './sfx.js';
import { isIOS, isStandalone } from './pwa.js';

// ---------- 星球插画：小屋的样子跟着等级变 ----------

const TENT = `
  <g stroke="#4b4036" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M142 63l18-26 18 26z" fill="#b8e0c8"/>
    <path d="M160 37v26"/>
    <path d="M155 63l5-11 5 11z" fill="#4b4036" stroke="none"/>
    <path d="M160 37v-7"/>
    <path d="M160 30l7 2.5-7 2.5z" fill="#e8747c" stroke="none"/>
  </g>`;

const HOUSE = `
  <g stroke="#4b4036" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M146 63v-16h28v16z" fill="#fffaf0"/>
    <path d="M140 48l20-16 20 16z" fill="#e8747c"/>
    <path d="M156 63v-10h8v10z" fill="#b9d6f2"/>
  </g>`;

const HEART = 'M0 4C-8-1-6-8-2.5-8C-1-8 0-7 0-5.5C0-7 1-8 2.5-8C6-8 8-1 0 4Z';

const HOUSE_PLUS = `
  <g stroke="#4b4036" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M168 46v-16h6v16z" fill="#c9a77c"/>
    <path d="M146 63v-16h28v16z" fill="#fffaf0"/>
    <path d="M140 48l20-16 20 16z" fill="#e8747c"/>
    <path d="M156 63v-10h8v10z" fill="#b9d6f2"/>
    <path d="M149 51h5v5h-5z" fill="#f8dc8c" stroke-width="1.5"/>
  </g>
  <path d="${HEART}" fill="#e8747c" transform="translate(173 21) rotate(12)"/>
  <path d="${HEART}" fill="#f6b8b8" transform="translate(187 9) rotate(-10) scale(.7)"/>`;

function sceneSVG(houseLevel) {
  const house = ['', TENT, HOUSE, HOUSE_PLUS][houseLevel] || '';
  return `
<svg viewBox="0 0 320 240" role="img" aria-label="小星球">
  <defs><clipPath id="pc"><circle cx="160" cy="138" r="78"/></clipPath></defs>
  <path class="twinkle" d="M44 50q0 9 9 9q-9 0-9 9q0-9-9-9q9 0 9-9z" fill="#f2c14e"/>
  <path class="twinkle" d="M278 64q0 7 7 7q-7 0-7 7q0-7-7-7q7 0 7-7z" fill="#9fd3b6"/>
  <path class="twinkle" d="M66 106q0 4 4 4q-4 0-4 4q0-4-4-4q4 0 4-4z" fill="#a9cdf0"/>
  <g class="float">
    <path d="M57.3 171.4A108 28-18 0 1 262.7 104.6" fill="none" stroke="#f6d27a" stroke-width="11" stroke-linecap="round"/>
    <circle cx="160" cy="138" r="78" fill="#ea8f90"/>
    <circle cx="144" cy="122" r="78" fill="#f4a9a8" clip-path="url(#pc)"/>
    <g clip-path="url(#pc)" fill="#f9c9c6">
      <circle cx="130" cy="194" r="8"/><circle cx="192" cy="186" r="7"/><circle cx="208" cy="98" r="6"/><circle cx="110" cy="106" r="5"/>
    </g>
    <g fill="#4b4036"><circle cx="138" cy="114" r="4.5"/><circle cx="182" cy="114" r="4.5"/></g>
    <path d="M150 123q10 9 20 0" fill="none" stroke="#4b4036" stroke-width="3" stroke-linecap="round"/>
    <g fill="#f08a93" opacity=".65"><ellipse cx="124" cy="125" rx="9" ry="5.5"/><ellipse cx="196" cy="125" rx="9" ry="5.5"/></g>
    ${house}
    <path d="M57.3 171.4A108 28-18 0 0 262.7 104.6" fill="none" stroke="#f6d27a" stroke-width="11" stroke-linecap="round"/>
  </g>
</svg>`;
}

// ---------- 安装引导 ----------

// 微信、飞书、钉钉等 App 内置的浏览器：没有 Safari 的分享按钮，也不能添加到主屏幕
const IN_APP = /MicroMessenger|Feishu|Lark|DingTalk|QQ\/|Weibo|Quark|UCBrowser|baiduboxapp|aweme/i.test(
  navigator.userAgent,
);

async function copyLink() {
  const url = location.origin + location.pathname;
  if (await copyText(url)) toast('链接已复制，粘贴到 Safari 打开');
  else showCopyFallback('游戏链接', '复制这个链接，粘贴到 Safari 的地址栏打开。', url);
}

function installNotice() {
  if (isStandalone()) return null;

  // 在 App 内置浏览器里：这是硬性前提，所以不给「知道了」，关掉就找不到路了
  if (IN_APP) {
    return h(
      'aside',
      { class: 'notice' },
      h('b', {}, '📲 先到 Safari 里再安装'),
      h(
        'p',
        {},
        '现在是在别的 App 里打开的，这里没有分享按钮，也不能添加到主屏幕。点右上角「⋯」→「在默认浏览器中打开」，再用 Safari 添加到主屏幕。',
      ),
      h('div', { class: 'row' }, btn('🔗 复制链接', copyLink, 'plain')),
    );
  }

  if (!state.save.hints.install) return null;
  const ios = isIOS();
  return h(
    'aside',
    { class: 'notice' },
    h('b', {}, ios ? '📲 把小星球放到主屏幕' : '📲 怎么装到 iPhone'),
    h(
      'p',
      {},
      ios
        ? '点地址栏旁边的「•••」→ 点「分享」→ 往下滑找到「添加到主屏幕」→ 点右上角「添加」。装好后从桌面图标打开：第一次需要联网，之后断网也能玩。'
        : '这是电脑上的预览。用 iPhone 的 Safari 打开游戏链接，再「分享 → 添加到主屏幕」。',
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'link',
        onclick: () => {
          state.save.hints.install = false;
          commit();
        },
      },
      '知道了',
    ),
  );
}

// ---------- 页面 ----------

function dock() {
  return h(
    'div',
    { class: 'dock' },
    content.plots.map((p) => {
      const lv = plotLevel(p.id);
      return h(
        'button',
        { type: 'button', class: 'plot' + (lv ? '' : ' empty'), 'aria-label': `${p.name} Lv${lv}`, onclick: () => openPlot(p.id) },
        h('span', { class: 'plot-sticker' }, lv ? p.emoji : '＋'),
        h('span', { class: 'plot-name' }, p.name),
        h('span', { class: 'plot-pips' }, p.levels.map((_, i) => h('i', { class: i < lv ? 'on' : '' }))),
      );
    }),
  );
}

export function homeView() {
  const save = state.save;
  const days = daysTogether();
  const checked = save.checkIn.last === dayKey();
  const reward = checkInReward(nextStreak());
  const mail = unread();
  const notice = installNotice();

  return [
    // 在 App 内置浏览器里，安装引导必须第一眼就看到，所以放最上面
    ...(IN_APP ? [notice] : []),
    header(),
    h(
      'section',
      { class: 'stats' },
      h(
        'button',
        { type: 'button', class: 'stat', onclick: () => go('settings') },
        h('small', {}, days ? '在一起的第' : '纪念日'),
        h('b', {}, days ? `${days} 天` : '去设置'),
      ),
      h('div', { class: 'stat coins' }, h('small', {}, '金币'), h('b', {}, String(save.coins))),
      h('div', { class: 'stat planet' }, h('small', {}, '星球'), h('b', {}, `Lv ${planetLevel()}/${maxPlanetLevel()}`)),
    ),
    mail.length
      ? h(
          'button',
          { type: 'button', class: 'mail-banner', onclick: () => go('letters') },
          h('span', { class: 'ico' }, '📮'),
          h('b', {}, `信箱里有 ${mail.length} 封新信`),
          h('span', { class: 'go' }, '去拆 ›'),
        )
      : null,
    h('div', { class: 'scene', html: sceneSVG(plotLevel('house')) }),
    dock(),
    card(
      'tape--yellow',
      '',
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: 'sticker big', disabled: checked, onclick: checkIn },
          checked ? '今天已签到 ✓' : `签到 +${reward}`,
        ),
        h(
          'p',
          { class: 'hint' },
          checked
            ? `已经连续签到 ${save.checkIn.streak} 天，明天再来金币更多`
            : '每天来小星球签个到，领金币',
        ),
      ),
    ),
    ...(IN_APP ? [] : [notice]),
    h('p', { class: 'foot' }, content.version),
  ];
}

function checkIn() {
  const save = state.save;
  const t = dayKey();
  if (save.checkIn.last === t) return;
  const streak = nextStreak();
  const reward = checkInReward(streak);
  save.checkIn = { last: t, streak };
  save.coins += reward;
  play('coin');
  commit();
  toast(`签到成功 +${reward} 金币`);
}

// ---------- 地块 ----------

export function openPlot(id) {
  const def = plotDef(id);
  if (!def) return;
  const local = { lastPull: null };
  const body = h('div');
  const close = openSheet(def.name, (el) => el.append(body));
  const refresh = () => body.replaceChildren(...plotPanel(id, refresh, close, local));
  refresh();
}

function plotPanel(id, refresh, close, local) {
  const def = plotDef(id);
  const lv = plotLevel(id);
  const nextLv = def.levels[lv];
  const out = [
    h(
      'div',
      { class: 'plot-head' },
      h('span', { class: 'plot-sticker big' }, def.emoji),
      h('div', {}, h('p', { class: 'lv' }, `Lv ${lv} / ${def.levels.length}`), h('p', { class: 'hint' }, def.desc)),
    ),
  ];

  const extra = plotAction(id, refresh, close, local);
  if (extra) out.push(extra);

  if (nextLv) {
    const short = nextLv.cost - state.save.coins;
    out.push(
      h(
        'div',
        { class: 'next' },
        h('p', { class: 'hint' }, `下一级：${nextLv.text}`),
        h(
          'button',
          { type: 'button', class: 'sticker big', disabled: short > 0, onclick: () => upgrade(id, refresh) },
          short > 0 ? `升级还差 ${short} 金币` : `升级 · ${nextLv.cost} 金币`,
        ),
      ),
    );
  } else {
    out.push(h('p', { class: 'hint maxed' }, '已经是最高级了'));
  }
  return out;
}

/** 观星台今天的星语：按日期轮流，同一天每次打开都一样 */
function notesToday() {
  const n = notesPerDay();
  const len = content.notes.length;
  const dayIndex = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(2026, 0, 1)) / 86400000);
  return Array.from({ length: n }, (_, i) => content.notes[(((dayIndex * n + i) % len) + len) % len]);
}

function plotAction(id, refresh, close, local) {
  const save = state.save;
  const lv = plotLevel(id);
  const t = dayKey();

  if (id === 'house') {
    const n = unread().length;
    return h(
      'div',
      { class: 'row' },
      btn(n ? `📮 拆信（${n} 封未读）` : '📮 打开信箱', () => {
        close();
        go('letters');
      }),
    );
  }

  if (id === 'garden') {
    if (!lv) return null;
    const done = save.harvest.last === t;
    return h(
      'div',
      { class: 'row' },
      h(
        'button',
        {
          type: 'button',
          class: 'sticker',
          disabled: done,
          onclick: () => {
            const amount = harvestAmount();
            save.harvest.last = t;
            save.coins += amount;
            play('coin');
            commit();
            refresh();
            toast(`收到今日花蜜 +${amount} 金币`);
          },
        },
        done ? '今天的花蜜收过了 ✓' : `🌼 收今日花蜜 +${harvestAmount()}`,
      ),
    );
  }

  if (id === 'scope') {
    if (!lv) return null;
    const next = nextOccurrence();
    const countdown = next
      ? next.days === 0
        ? `「${next.title}」就是今天`
        : `距离「${next.title}」还有 ${next.days} 天`
      : '设了纪念日之后，这里会倒数下一个纪念日';
    if (save.note.last === t) {
      return h(
        'div',
        {},
        notesToday().map((line) => h('div', { class: 'note-card' }, line)),
        h('p', { class: 'hint', style: { marginTop: '10px' } }, countdown),
      );
    }
    return h(
      'div',
      {},
      h(
        'div',
        { class: 'row' },
        btn('✨ 看今日星语', () => {
          save.note.last = t;
          play('open');
          commit();
          refresh();
        }),
      ),
      h('p', { class: 'hint', style: { marginTop: '10px' } }, countdown),
    );
  }

  if (id === 'gacha') {
    if (!lv) return null;
    const cost = content.economy.gachaCost;
    const short = cost - save.coins;
    const r = local.lastPull;
    return h(
      'div',
      {},
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            type: 'button',
            class: 'sticker',
            disabled: short > 0,
            onclick: () => {
              const res = pull();
              if (!res.ok) return toast(res.error);
              local.lastPull = res;
              play(res.kind === 'sticker' ? 'pop' : 'coin');
              commit();
              refresh();
            },
          },
          short > 0 ? `扭一次还差 ${short} 金币` : `🪆 扭一次 · ${cost} 金币`,
        ),
      ),
      h('p', { class: 'hint', style: { marginTop: '8px' } }, `已收集贴纸 ${collectedCount()} / ${content.stickers.length}`),
      r
        ? h(
            'div',
            { class: 'gacha-result' },
            r.kind === 'sticker'
              ? [h('div', { class: 'big' }, r.sticker.emoji), h('b', {}, r.isNew ? `抽到新贴纸「${r.sticker.name}」！` : `又是「${r.sticker.name}」，现在有 ${save.stickers[r.sticker.id]} 个`)]
              : [h('div', { class: 'big' }, h('i', { class: 'coin big' })), h('b', {}, `没抽到贴纸，返还 ${r.amount} 金币`)],
          )
        : null,
    );
  }

  return null;
}

function upgrade(id, refresh) {
  const def = plotDef(id);
  const lv = plotLevel(id);
  const nextLv = def.levels[lv];
  const save = state.save;
  if (!nextLv || save.coins < nextLv.cost) return;

  const before = unread().length;
  save.coins -= nextLv.cost;
  save.plots[id] = lv + 1;
  play('build');
  commit();
  refresh();

  const got = unread().length - before;
  toast(
    got > 0 ? `${def.name}升到 Lv${lv + 1}，信箱里多了 ${got} 封新信` : `${def.name}升到 Lv${lv + 1} 了`,
    2400,
  );
}
