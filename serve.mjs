// 本地预览服务器，零依赖。
//   node serve.mjs            → http://127.0.0.1:5173/
//   PORT=8080 node serve.mjs  → 换端口
//
// 注意：iPhone 上要装成 PWA 必须走 HTTPS。本地这个 HTTP 只用于电脑预览，
// 真机预览请用 HTTPS 隧道或部署到静态托管。

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './tools/gen-sw.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || process.argv[2] || 5173);
const host = process.env.HOST || '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    // 每次取 sw.js 前都重新生成，这样改完文件刷新一下就是新的
    if (path === '/sw.js') generate();
    if (path === '/private' || path.startsWith('/private/')) {
      res.writeHead(403).end('forbidden');
      return;
    }
    if (path.endsWith('/')) path += 'index.html';

    const file = normalize(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const st = await stat(file);
    if (st.isDirectory()) {
      res.writeHead(302, { Location: path + '/' }).end();
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 被占用了，换一个：PORT=5174 node serve.mjs`);
    process.exit(1);
  }
  throw e;
});

server.listen(port, host, () => {
  const r = generate();
  console.log(`小星球：http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
  console.log(`sw.js：${r.version}，${r.count} 个文件`);
});
