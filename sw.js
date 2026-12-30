// 这个文件由 tools/gen-sw.mjs 生成，不要手改。
// 改了任何游戏文件后重新生成（npm start 会自动做）。

const VERSION = 'lp-7d6e8ee529';
const ASSETS = [
  "content.private.enc",
  "css/style.css",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "index.html",
  "js/app.js",
  "js/content.js",
  "js/economy.js",
  "js/gacha.js",
  "js/goose-level.js",
  "js/goose-physics.js",
  "js/goose.js",
  "js/letters.js",
  "js/match.js",
  "js/planet.js",
  "js/play.js",
  "js/pwa.js",
  "js/settings.js",
  "js/sfx.js",
  "js/state.js",
  "js/store.js",
  "js/ui.js",
  "js/vault.js",
  "manifest.webmanifest"
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // cache: 'reload' 强制从网络拿最新的，不吃浏览器 HTTP 缓存
    const core = ASSETS.filter((u) => !u.endsWith('.enc'));
    await cache.addAll(core.map((u) => new Request(u, { cache: 'reload' })));
    // 私密包可能好几 MB：下失败不阻塞安装，下次联网再补
    await Promise.allSettled(
      ASSETS.filter((u) => u.endsWith('.enc')).map((u) => cache.add(new Request(u, { cache: 'reload' }))),
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 页面「自检」用：问当前 SW 的版本和缓存清单。优先从页面给的端口回话
self.addEventListener('message', (e) => {
  if (e.data !== 'info') return;
  const info = { version: VERSION, assets: ASSETS };
  if (e.ports[0]) e.ports[0].postMessage(info);
  else e.source?.postMessage(info);
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 带 ?ping 的请求只走网络，用来判断现在到底有没有网
  if (url.searchParams.has('ping')) {
    e.respondWith(fetch(req));
    return;
  }

  // 打开页面：直接给缓存里的首页，所以断网也能进游戏
  if (req.mode === 'navigate') {
    e.respondWith((async () => (await caches.match('index.html')) || fetch(req))());
    return;
  }

  // 其余资源：缓存优先；没缓存过的（比如以后按需加载的照片）联网拿，顺手存一份
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') {
        const cache = await caches.open(VERSION);
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      return new Response('离线，而且这个资源没有缓存', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  })());
});
