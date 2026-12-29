import { content } from './content.js';
import {
  loadSave, persist, defaultSave, dayKey, shiftDay, daysBetween,
  exportText, toCode, parseImport, backup, restoreBackup, sizeOf,
} from './store.js';
import { h, toast, openSheet, fmtBytes } from './ui.js';
import { registerSW, checkUpdate, isIOS, isStandalone, diagnostics } from './pwa.js';

const main = document.getElementById('main');
const tabsBar = document.getElementById('tabs');

const TABS = [
  { id: 'home', icon: '🏠', label: '小家' },
  { id: 'memories', icon: '📮', label: '回忆' },
  { id: 'settings', icon: '⚙️', label: '设置' },
];

const loaded = loadSave();
let save = loaded.save;
let tab = 'home';

// ---------- 通用 ----------

function commit() {
  const r = persist(save);
  if (!r.ok) toast('存档写入失败：' + r.error, 3000);
  render();
}

function go(id) {
  tab = id;
  window.scrollTo(0, 0);
  render();
}

function btn(label, onclick, cls = '') {
  return h('button', { type: 'button', class: 'sticker ' + cls, onclick }, label);
}

function header(title = content.title, sub = content.tagline, tape = '') {
  return h(
    'header',
    { class: 'title' },
    h('span', { class: 'tape ' + tape }),
    h('h1', {}, title),
    h('p', {}, sub),
  );
}

function card(tape, cls, ...children) {
  return h('section', { class: 'card ' + cls }, h('span', { class: 'tape ' + tape }), ...children);
}

function render() {
  const y = window.scrollY;
  const view = tab === 'home' ? homeView() : tab === 'memories' ? memoriesView() : settingsView();
  main.replaceChildren(...view.flat().filter(Boolean));
  tabsBar.replaceChildren(
    ...TABS.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: 'tab' + (t.id === tab ? ' active' : ''),
          'aria-current': t.id === tab ? 'page' : null,
          onclick: () => go(t.id),
        },
        h('span', { class: 'ico' }, t.icon),
        h('span', {}, t.label),
      ),
    ),
  );
  window.scrollTo(0, y);
}

// ---------- 小家 ----------

const PLANET_SVG = `
<svg viewBox="0 0 320 220" role="img" aria-label="小星球插画">
  <defs><clipPath id="pc"><circle cx="160" cy="128" r="70"/></clipPath></defs>
  <path class="twinkle" d="M48 43q0 9 9 9q-9 0-9 9q0-9-9-9q9 0 9-9z" fill="#f2c14e"/>
  <path class="twinkle" d="M273 58q0 7 7 7q-7 0-7 7q0-7-7-7q7 0 7-7z" fill="#9fd3b6"/>
  <path class="twinkle" d="M72 98q0 4 4 4q-4 0-4 4q0-4-4-4q4 0 4-4z" fill="#a9cdf0"/>
  <g class="float">
    <path d="M64.9 158.9A100 26-18 0 1 255.1 97.1" fill="none" stroke="#f6d27a" stroke-width="10" stroke-linecap="round"/>
    <circle cx="160" cy="128" r="70" fill="#ea8f90"/>
    <circle cx="146" cy="114" r="70" fill="#f4a9a8" clip-path="url(#pc)"/>
    <g clip-path="url(#pc)" fill="#f9c9c6">
      <circle cx="132" cy="180" r="7"/><circle cx="190" cy="172" r="6"/><circle cx="206" cy="90" r="6"/><circle cx="112" cy="98" r="5"/>
    </g>
    <g fill="#4b4036"><circle cx="138" cy="106" r="4"/><circle cx="182" cy="106" r="4"/></g>
    <path d="M150 114q10 9 20 0" fill="none" stroke="#4b4036" stroke-width="3" stroke-linecap="round"/>
    <g fill="#f08a93" opacity=".65"><ellipse cx="125" cy="116" rx="8" ry="5"/><ellipse cx="195" cy="116" rx="8" ry="5"/></g>
    <g stroke="#4b4036" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M146 61v-15h28v15z" fill="#fffaf0"/>
      <path d="M140 47l20-16 20 16z" fill="#e8747c"/>
      <path d="M156 61v-10h8v10z" fill="#b9d6f2"/>
    </g>
    <path d="M64.9 158.9A100 26-18 0 0 255.1 97.1" fill="none" stroke="#f6d27a" stroke-width="10" stroke-linecap="round"/>
  </g>
  <path d="M0 4C-8-1-6-8-2.5-8C-1-8 0-7 0-5.5C0-7 1-8 2.5-8C6-8 8-1 0 4Z" fill="#e8747c" transform="translate(206 34) rotate(14)"/>
  <path d="M0 4C-8-1-6-8-2.5-8C-1-8 0-7 0-5.5C0-7 1-8 2.5-8C6-8 8-1 0 4Z" fill="#f6b8b8" transform="translate(226 14) rotate(-10) scale(.7)"/>
</svg>`;

// 微信、飞书、钉钉等 App 内置的浏览器：没有 Safari 的分享按钮，也不能添加到主屏幕
const IN_APP = /MicroMessenger|Feishu|Lark|DingTalk|QQ\/|Weibo|Quark|UCBrowser|baiduboxapp|aweme/i.test(
  navigator.userAgent,
);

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
        '现在是在别的 App 里打开的，这里没有分享按钮，也不能添加到主屏幕。点右上角「⋯」→「在默认浏览器中打开」，再用 Safari 的分享按钮 → 添加到主屏幕。',
      ),
      h('div', { class: 'row' }, btn('🔗 复制链接', copyLink, 'plain')),
    );
  }

  if (!save.hints.install) return null;
  const ios = isIOS();
  return h(
    'aside',
    { class: 'notice' },
    h('b', {}, ios ? '📲 把小星球放到主屏幕' : '📲 怎么装到 iPhone'),
    h(
      'p',
      {},
      ios
        ? '点 Safari 底部的「分享」按钮 → 往下滑找到「添加到主屏幕」→ 点右上角「添加」。装好后从桌面图标打开：第一次需要联网，之后断网也能玩。'
        : '这是电脑上的预览。用 iPhone 的 Safari 打开游戏链接，再「分享 → 添加到主屏幕」。',
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'link',
        onclick: () => {
          save.hints.install = false;
          commit();
        },
      },
      '知道了',
    ),
  );
}

function homeView() {
  const since = save.togetherSince || content.togetherSince;
  const days = since ? daysBetween(since) : null;
  const today = dayKey();
  const checked = save.checkIn.last === today;
  const nextStreak = save.checkIn.last === shiftDay(today, -1) ? save.checkIn.streak + 1 : 1;
  const reward = 10 + Math.min(nextStreak - 1, 6) * 5;

  const notice = installNotice();

  return [
    // 在 App 内置浏览器里，安装引导必须第一眼就看到，所以放最上面
    ...(IN_APP ? [notice] : []),
    header(),
    card(
      'tape--mint',
      'days',
      days
        ? [
            h('p', { class: 'days-label' }, '我们在一起的第'),
            h('p', { class: 'days-num' }, String(days)),
            h('p', { class: 'days-sub' }, `从 ${since} 那天算起`),
          ]
        : [
            h('p', { class: 'days-label' }, '还没设置纪念日'),
            h('p', { class: 'hint', style: { margin: '6px 0 12px' } }, '去「设置」里选一下在一起的日子，首页就会显示第几天。'),
            btn('📅 去设置', () => go('settings')),
          ],
    ),
    h('div', { class: 'planet', html: PLANET_SVG }),
    card(
      'tape--yellow',
      '',
      h(
        'div',
        { class: 'actions' },
        h('div', { class: 'coins' }, h('i', { class: 'coin' }), h('b', {}, String(save.coins)), h('span', {}, '金币')),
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
  const today = dayKey();
  if (save.checkIn.last === today) return;
  const streak = save.checkIn.last === shiftDay(today, -1) ? save.checkIn.streak + 1 : 1;
  const reward = 10 + Math.min(streak - 1, 6) * 5;
  save.checkIn = { last: today, streak };
  save.coins += reward;
  commit();
  toast(`签到成功 +${reward} 金币`);
}

// ---------- 回忆 ----------

function memoriesView() {
  return [
    header('回忆', '照片、留言和纪念日惊喜', 'tape--sky'),
    card(
      'tape--pink',
      '',
      h('h2', { class: 'sec' }, '回忆相册'),
      h('p', { class: 'empty' }, '还是空的'),
      h('p', { class: 'hint' }, '以后这里会放你们的照片、留言和纪念日惊喜。现在先把交付方式验证好。'),
    ),
  ];
}

// ---------- 设置 ----------

function settingsView() {
  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json,text/plain',
    class: 'hidden',
    onchange: onImportFile,
  });

  return [
    header('设置', '存档、纪念日、自检', 'tape--lav'),
    card(
      'tape--mint',
      '',
      h('h2', { class: 'sec' }, '纪念日'),
      h('p', { class: 'hint' }, '在一起的日子。填好后首页显示「第 N 天」，当天算第 1 天。'),
      h('input', {
        type: 'date',
        class: 'field',
        value: save.togetherSince || '',
        max: dayKey(),
        onchange: (e) => {
          save.togetherSince = e.target.value || null;
          commit();
          toast('纪念日已保存');
        },
      }),
    ),
    card(
      'tape--yellow',
      '',
      h('h2', { class: 'sec' }, '存档'),
      h('p', { class: 'hint' }, '进度自动存在这台手机上。换手机、或者怕丢，就导出一份存到「文件」里。'),
      h('div', { class: 'row' }, btn('📤 导出存档', exportFile), btn('📋 复制存档码', copyCode)),
      h('div', { class: 'row' }, btn('📥 从文件导入', () => fileInput.click()), btn('📝 粘贴存档码', pasteCode)),
      h('div', { class: 'row' }, btn('↩️ 撤销上次导入', undoImport, 'plain'), btn('🗑️ 清空存档', confirmReset, 'plain')),
      fileInput,
    ),
    card(
      'tape--sky',
      '',
      h('h2', { class: 'sec' }, '安装与更新'),
      h('p', { class: 'hint' }, `现在是在${isStandalone() ? '主屏图标打开的独立窗口' : '浏览器标签页'}里运行。`),
      h(
        'div',
        { class: 'row' },
        btn('🔄 检查更新', async () => {
          const r = await checkUpdate().catch(() => 'none');
          if (r === 'updating') toast('有新版本，正在更新…');
          else if (r === 'latest') toast('已经是最新版本');
          else toast('还没法检查更新');
        }),
        btn('🔍 自检', showDiagnostics),
      ),
    ),
    h('p', { class: 'foot' }, content.version),
  ];
}

async function exportFile() {
  const now = new Date();
  const stamp = `${dayKey(now)}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const name = `little-planet-${stamp}.json`;
  const file = new File([exportText(save)], name, { type: 'application/json' });

  // iPhone 上优先走系统分享面板：可以直接「存储到文件」或发给别人
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '小星球存档' });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('已导出，记得存到「文件」里');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return false;
  }
}

/** 剪贴板用不了时，退回到让用户手动复制 */
function showCopyFallback(title, hint, text) {
  openSheet(title, (body) => {
    const area = h('textarea', { class: 'field', readonly: true }, text);
    body.append(h('p', { class: 'hint' }, hint), area);
    area.focus();
    area.select();
  });
}

async function copyCode() {
  const code = toCode(save);
  if (await copyText(code)) toast('存档码已复制');
  else showCopyFallback('存档码', '全选复制，存到备忘录里。', code);
}

async function copyLink() {
  const url = location.origin + location.pathname;
  if (await copyText(url)) toast('链接已复制，粘贴到 Safari 打开');
  else showCopyFallback('游戏链接', '复制这个链接，粘贴到 Safari 的地址栏打开。', url);
}

function applyImport(text) {
  const r = parseImport(text);
  if (!r.ok) {
    toast('导入失败：' + r.error, 3000);
    return false;
  }
  backup(save);
  save = r.save;
  persist(save);
  render();
  toast('导入成功（导入前的存档可以在设置里撤销）', 2600);
  return true;
}

async function onImportFile(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  applyImport(await file.text());
}

function pasteCode() {
  openSheet('粘贴存档码', (body, close) => {
    const area = h('textarea', {
      class: 'field',
      placeholder: '把存档码（LP1. 开头）或整段存档内容粘贴到这里',
    });
    body.append(
      h('p', { class: 'hint' }, '导入会覆盖这台手机上现在的进度，之前的存档会先留一份备份。'),
      area,
      h(
        'div',
        { class: 'row' },
        btn('导入', () => {
          if (applyImport(area.value)) close();
        }),
        btn('取消', close, 'plain'),
      ),
    );
  });
}

function undoImport() {
  const r = restoreBackup();
  if (!r.ok) {
    toast(r.error);
    return;
  }
  save = r.save;
  render();
  toast('已恢复到导入前的存档');
}

function confirmReset() {
  openSheet('清空存档？', (body, close) => {
    body.append(
      h('p', { class: 'hint' }, '金币、签到和纪念日都会清掉，这一步撤不回来。建议先导出一份。'),
      h(
        'div',
        { class: 'row' },
        btn('清空', () => {
          backup(save);
          save = defaultSave();
          persist(save);
          close();
          render();
          toast('已清空');
        }),
        btn('取消', close, 'plain'),
      ),
    );
  });
}

async function showDiagnostics() {
  let body;
  openSheet('自检', (el) => {
    body = el;
  });
  const paint = (rows) => {
    body.replaceChildren(
      h('dl', { class: 'kv' }, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      h('div', { class: 'row' }, btn('🔄 刷新', run, 'plain')),
    );
  };
  const run = async () => {
    paint([['状态', '检查中…']]);
    const d = await diagnostics();
    paint([
      ['运行方式', d.standalone ? '主屏 App（独立窗口）' : '浏览器标签页'],
      ['设备', d.ios ? 'iPhone / iPad' : '其他'],
      ['网络', d.online ? '在线' : '离线'],
      ['Service Worker', d.swVersion ? `${d.swState} · ${d.swVersion}` : d.swState],
      [
        '预缓存',
        d.assetCount
          ? `${d.assetCount - d.missing.length}/${d.assetCount}` + (d.missing.length ? `，缺：${d.missing.join('、')}` : '，全部就绪')
          : '未知（刷新页面后可见）',
      ],
      ['缓存', d.caches.map((c) => `${c.name}（${c.count} 个文件）`).join('，') || '无'],
      [
        '存储',
        `${fmtBytes(d.storage.usage)} / 配额 ${fmtBytes(d.storage.quota)}` +
          (d.storage.persisted == null ? '' : d.storage.persisted ? ' · 已持久化' : ' · 未持久化'),
      ],
      ['存档', `版本 ${save.v} · ${fmtBytes(sizeOf(save))} · 最后保存 ${new Date(save.updatedAt).toLocaleString('zh-CN')}`],
      ['屏幕', `${d.viewport} · 安全区 上 ${d.safe.top} / 下 ${d.safe.bottom}`],
      ['UA', d.ua],
    ]);
  };
  run();
}

// ---------- 启动 ----------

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
