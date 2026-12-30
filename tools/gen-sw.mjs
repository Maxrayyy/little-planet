// 生成 sw.js：扫描要离线缓存的文件，按内容算出版本号。
// 任何文件改了，版本号就变，浏览器会装上新的 Service Worker。
//   npm run sw

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// 这些不进游戏包：开发工具、本地服务器、说明文档
const SKIP_DIRS = new Set(['tools', 'private', 'splash', 'node_modules', '.git', '.github', '.vscode', '.idea']);
const SKIP_FILES = new Set([
  'sw.js', 'serve.mjs', 'package.json', 'package-lock.json', 'README.md', 'AGENTS.md', 'CLAUDE.md',
]);
const EXT = new Set([
  '.html', '.js', '.css', '.json', '.webmanifest', '.png', '.svg', '.jpg', '.jpeg', '.webp', '.gif',
  '.mp3', '.m4a', '.woff2', '.enc',
]);

const toUrl = (abs) => relative(root, abs).split(sep).join('/');

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(abs, out);
    } else if (!SKIP_FILES.has(name) && EXT.has(extname(name).toLowerCase())) {
      out.push(abs);
    }
  }
  return out;
}

const TEMPLATE = `// 这个文件由 tools/gen-sw.mjs 生成，不要手改。
// 改了任何游戏文件后重新生成（npm start 会自动做）。

const VERSION = '__VERSION__';
const ASSETS = __ASSETS__;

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
`;

export function generate() {
  const files = walk(root);
  const hash = createHash('sha1');
  for (const f of files) hash.update(toUrl(f)).update(readFileSync(f));
  const version = 'lp-' + hash.digest('hex').slice(0, 10);
  const assets = files.map(toUrl);
  const sw = TEMPLATE.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets, null, 2));

  const swPath = join(root, 'sw.js');
  let old = '';
  try {
    old = readFileSync(swPath, 'utf8');
  } catch (e) {
    /* 第一次生成，还没有 sw.js */
  }
  const changed = old !== sw;
  if (changed) writeFileSync(swPath, sw);
  return { version, count: assets.length, changed };
}

// 直接运行（node tools/gen-sw.mjs）时生成一次
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = generate();
  console.log(`sw.js ${r.changed ? '已更新' : '没变化'}：${r.version}，${r.count} 个文件`);
}
