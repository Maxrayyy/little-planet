// 设置页：纪念日、存档导出导入、安装与更新、自检。

import { content } from './content.js';
import {
  dayKey, defaultSave, exportText, toCode, parseImport, backup, restoreBackup, sizeOf,
} from './store.js';
import { state, commit } from './state.js';
import { h, header, card, btn, toast, openSheet, copyText, showCopyFallback, fmtBytes } from './ui.js';
import { checkUpdate, isStandalone, diagnostics } from './pwa.js';
import { forgetKey, hasBundle } from './vault.js';
import { setSound, play } from './sfx.js';

export function settingsView() {
  const save = state.save;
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
      h('p', { class: 'hint' }, '在一起的日子。填好后星球页显示「第 N 天」，当天算第 1 天。'),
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
      'tape--pink',
      '',
      h('h2', { class: 'sec' }, '暗号锁'),
      h(
        'p',
        { class: 'hint' },
        hasBundle() ? '已经解锁。锁上之后，下次打开要重新输暗号。' : '还没有加密的私密包，所以不用输暗号。',
      ),
      hasBundle()
        ? h(
            'div',
            { class: 'row' },
            btn('🔒 锁上', () => {
              forgetKey();
              location.reload();
            }, 'plain'),
          )
        : null,
    ),
    card(
      'tape--lav',
      '',
      h('h2', { class: 'sec' }, '声音'),
      h(
        'div',
        { class: 'row' },
        btn(
          save.settings.sound ? '🔔 声音：开' : '🔕 声音：关',
          () => {
            save.settings.sound = !save.settings.sound;
            setSound(save.settings.sound);
            commit();
            play('pop');
          },
          'plain',
        ),
      ),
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
  const file = new File([exportText(state.save)], name, { type: 'application/json' });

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

async function copyCode() {
  const code = toCode(state.save);
  if (await copyText(code)) toast('存档码已复制');
  else showCopyFallback('存档码', '全选复制，存到备忘录里。', code);
}

function applyImport(text) {
  const r = parseImport(text);
  if (!r.ok) {
    toast('导入失败：' + r.error, 3000);
    return false;
  }
  backup(state.save);
  state.save = r.save;
  commit();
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
  state.save = r.save;
  state.render();
  toast('已恢复到导入前的存档');
}

function confirmReset() {
  openSheet('清空存档？', (body, close) => {
    body.append(
      h('p', { class: 'hint' }, '金币、地块、信和贴纸都会清掉，这一步撤不回来。建议先导出一份。'),
      h(
        'div',
        { class: 'row' },
        btn('清空', () => {
          backup(state.save);
          state.save = defaultSave();
          commit();
          close();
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
      ['存档', `版本 ${state.save.v} · ${fmtBytes(sizeOf(state.save))} · 最后保存 ${new Date(state.save.updatedAt).toLocaleString('zh-CN')}`],
      ['屏幕', `${d.viewport} · 安全区 上 ${d.safe.top} / 下 ${d.safe.bottom}`],
      ['UA', d.ua],
    ]);
  };
  run();
}
