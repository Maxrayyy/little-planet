// PWA 相关：注册 Service Worker、判断是否主屏运行、网络探测、自检。

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandalone = () =>
  window.navigator.standalone === true ||
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: fullscreen)').matches;

let swState = '未注册';
const hadController = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;

/**
 * 注册 Service Worker。页面加载时已有旧版 SW 接管，说明这次是更新：
 * 新版接管后整页重载一次，保证 JS 和资源都是新的。
 */
export function registerSW(onUpdate) {
  if (!('serviceWorker' in navigator)) {
    swState = '这个浏览器不支持';
    return;
  }
  navigator.serviceWorker
    .register('sw.js')
    .then((reg) => {
      swState = reg.active ? '已激活' : '安装中';
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed') swState = '已激活';
          if (w.state === 'redundant' && !reg.active) swState = '安装失败（资源没下全？）';
        });
      });
    })
    .catch((e) => {
      swState = '注册失败：' + e.message;
    });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) onUpdate?.();
  });
}

/** 等 Service Worker 装好并接管页面（最多等 timeout 毫秒）。返回是否接管了。 */
export function swSettled(timeout = 6000) {
  if (!('serviceWorker' in navigator)) return Promise.resolve(false);
  const ready = navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller);
  const timer = new Promise((resolve) => setTimeout(() => resolve(false), timeout));
  return Promise.race([ready, timer]);
}

/** 手动查更新。返回 'updating' | 'latest' | 'none' | 'unsupported'。 */
export async function checkUpdate() {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return 'none';
  await reg.update();
  return reg.installing || reg.waiting ? 'updating' : 'latest';
}

/** 真的去网络上探一下。带 ?ping 的请求 Service Worker 不走缓存。 */
export async function probeOnline() {
  if (!navigator.onLine) return false;
  try {
    const res = await fetch('manifest.webmanifest?ping=' + Date.now(), { cache: 'no-store' });
    return res.ok;
  } catch (e) {
    return false;
  }
}

function askSW(data, timeout = 1500) {
  return new Promise((resolve) => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return resolve(null);
    const ch = new MessageChannel();
    const timer = setTimeout(() => resolve(null), timeout);
    ch.port1.onmessage = (e) => {
      clearTimeout(timer);
      resolve(e.data);
    };
    sw.postMessage(data, [ch.port2]);
  });
}

function safeAreas() {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);';
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const out = { top: cs.paddingTop, bottom: cs.paddingBottom };
  probe.remove();
  return out;
}

export async function diagnostics() {
  const sw = await askSW('info');
  const cachesOut = [];
  if ('caches' in window) {
    for (const name of await caches.keys()) {
      const c = await caches.open(name);
      cachesOut.push({ name, count: (await c.keys()).length });
    }
  }
  const missing = [];
  if (sw) {
    for (const a of sw.assets) {
      if (!(await caches.match(a, { ignoreSearch: true }))) missing.push(a);
    }
  }
  let storage = { usage: null, quota: null, persisted: null };
  try {
    const est = await navigator.storage?.estimate?.();
    const persisted = await navigator.storage?.persisted?.();
    storage = { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted: persisted ?? null };
  } catch (e) { /* 部分浏览器没有 Storage API */ }

  return {
    standalone: isStandalone(),
    ios: isIOS(),
    online: await probeOnline(),
    swState,
    swVersion: sw?.version ?? null,
    assetCount: sw?.assets?.length ?? 0,
    missing,
    caches: cachesOut,
    storage,
    viewport: `${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
    safe: safeAreas(),
    ua: navigator.userAgent,
  };
}
