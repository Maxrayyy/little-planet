// 把 private/ 里的私密内容（信、星语、称呼、照片）用暗号加密成 content.private.enc。
//
//   node tools/lock.mjs --init            先生成一份 private/content.json 模板（照抄公开配置里的占位内容）
//   node tools/lock.mjs                   提示输入暗号，然后加密
//   node tools/lock.mjs --code "暗号"     直接给暗号（会留在命令历史里，慎用）
//
// private/ 不会进 git；加密出来的 content.private.enc 要跟着一起部署。
// 改了私密内容或暗号，重新跑一遍，再 npm run sw。

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const privDir = join(root, 'private');
const srcFile = join(privDir, 'content.json');
const outFile = join(root, 'content.private.enc');

const MAGIC = 'LPP1';
const ITERATIONS = 600000; // 和 js/vault.js 里保持一致
const MAX_EDGE = 1400; // 照片最长边缩到这个像素数
const PRIVATE_KEYS = ['herName', 'myName', 'togetherSince', 'memories', 'surprises', 'notes'];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

async function init() {
  const { content } = await import(pathToFileURL(join(root, 'js/content.js')).href);
  const tpl = Object.fromEntries(PRIVATE_KEYS.map((k) => [k, content[k]]));
  tpl.photos = {}; // 照片 id → private/ 下的路径，例如 { "p1": "photos/p1.jpg" }
  tpl.matchPhotos = []; // 翻牌配对用哪些照片当牌面（最多 8 张）
  mkdirSync(privDir, { recursive: true });
  writeFileSync(srcFile, JSON.stringify(tpl, null, 2) + '\n');
  console.log(`已生成模板：${srcFile}`);
  console.log('把里面的占位文案换成你们自己的，照片放进 private/photos/，再回来加密。');
}

/** 提示输入暗号，输入时显示成 * */
function askCode() {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const write = rl._writeToOutput.bind(rl);
    let muted = false;
    rl._writeToOutput = (s) => write(muted ? s.replace(/[^\n]/g, '*') : s);
    rl.question('暗号：', (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic' };

function hasSips() {
  try {
    execFileSync('sips', ['--help'], { stdio: 'ignore' });
    return true;
  } catch (e) {
    return false;
  }
}

/** 读一张照片。macOS 上用自带的 sips 缩到 1400 以内并转成 JPEG，省空间。 */
function loadPhoto(file) {
  const abs = join(privDir, file);
  if (!existsSync(abs)) throw new Error(`找不到照片：${file}`);
  if (hasSips()) {
    const tmp = join(tmpdir(), `lp-${process.pid}-${basename(file)}.jpg`);
    try {
      execFileSync('sips', ['-Z', String(MAX_EDGE), '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', abs, '--out', tmp], { stdio: 'ignore' });
      const buf = readFileSync(tmp);
      unlinkSync(tmp);
      return { mime: 'image/jpeg', data: buf.toString('base64') };
    } catch (e) {
      console.warn(`  转换失败，用原图：${file}`);
    }
  }
  return { mime: MIME[extname(abs).toLowerCase()] || 'image/jpeg', data: readFileSync(abs).toString('base64') };
}

async function lock(code) {
  if (!existsSync(srcFile)) {
    console.error('还没有 private/content.json，先跑：node tools/lock.mjs --init');
    process.exit(1);
  }
  if (code.length < 4) {
    console.error('暗号太短了，至少 4 个字。');
    process.exit(1);
  }
  if (/^\d+$/.test(code)) {
    if (!flag('--force')) {
      console.error('纯数字的暗号很容易被试出来，换成一句话或者一个词。实在要用加 --force。');
      process.exit(1);
    }
    console.warn('提醒：纯数字的暗号容易被试出来，正式发布前换成一句话或者一个词。');
  }

  const data = JSON.parse(readFileSync(srcFile, 'utf8'));
  const photos = {};
  for (const [id, file] of Object.entries(data.photos || {})) {
    photos[id] = loadPhoto(file);
    console.log(`  照片 ${id}：${file}`);
  }
  const payload = {};
  for (const k of PRIVATE_KEYS) if (data[k] !== undefined) payload[k] = data[k];
  payload.photos = photos;
  payload.matchPhotos = data.matchPhotos || [];

  const plain = new TextEncoder().encode(JSON.stringify(payload));
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const ct = Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const out = Buffer.concat([Buffer.from(MAGIC), salt, iv, ct]);
  writeFileSync(outFile, out);

  // 自己解一遍，确认能解开
  const back = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
  if (!back.equals(Buffer.from(plain))) throw new Error('自检失败：解出来的和原文不一致');

  console.log(`已加密：${outFile}`);
  console.log(
    `  ${(payload.memories?.length || 0)} 封回忆，${payload.surprises?.length || 0} 份惊喜，${payload.notes?.length || 0} 句星语，${Object.keys(photos).length} 张照片，共 ${(out.length / 1048576).toFixed(2)} MB`,
  );
  console.log('接下来：npm run sw，然后部署。暗号自己记好，忘了就解不开了。');
}

if (flag('--init')) {
  await init();
} else {
  const code = (value('--code') ?? process.env.LP_CODE ?? (await askCode())).trim();
  await lock(code);
}
