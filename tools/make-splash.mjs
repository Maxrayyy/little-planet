// 画 iPhone 的启动图：iOS 从主屏图标打开网页时先显示它，避免白屏一闪。
// 每个机型尺寸一张，index.html 里用 media 精确匹配。跑：npm run splash

import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'splash');

// [宽, 高, device-width, device-height, 像素比]
const SIZES = [
  [640, 1136, 320, 568, 2],
  [750, 1334, 375, 667, 2],
  [1125, 2436, 375, 812, 3],
  [1242, 2208, 414, 736, 3],
  [828, 1792, 414, 896, 2],
  [1242, 2688, 414, 896, 3],
  [1170, 2532, 390, 844, 3],
  [1284, 2778, 428, 926, 3],
  [1179, 2556, 393, 852, 3],
  [1290, 2796, 430, 932, 3],
  [1206, 2622, 402, 874, 3],
  [1320, 2868, 440, 956, 3],
  [1260, 2736, 420, 912, 3],
];

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const C = {
  paper: hex('#fbf5e9'),
  kraft: hex('#c9a77c'),
  planet: hex('#f4a9a8'),
  planetShade: hex('#ea8f90'),
  crater: hex('#f9c9c6'),
  ring: hex('#f6d27a'),
  heart: hex('#e8747c'),
  star: hex('#f2c14e'),
  mint: hex('#9fd3b6'),
  ink: hex('#4b4036'),
};

const ROT = (-20 * Math.PI) / 180;
const CR = Math.cos(ROT);
const SR = Math.sin(ROT);
const astroid = (dx, dy, s) => Math.abs(dx / s) ** (2 / 3) + Math.abs(dy / s) ** (2 / 3) <= 1;

function heart(dx, dy, s) {
  const k = 1.14 / s;
  const x = dx * k;
  const y = 0.12 - dy * k;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

/** 像素 (px, py) 上的颜色。星球居中偏上，大小跟着宽度走。 */
function sample(px, py, W, H, dpr) {
  const u = px / W;
  const v = py / H;
  let c = C.paper;

  // 点阵手帐纸：和游戏里一样，点距 20 逻辑像素
  const cell = 20 * dpr;
  const gx = px / cell;
  const gy = py / cell;
  const ddx = gx - Math.round(gx);
  const ddy = gy - Math.round(gy);
  if (ddx * ddx + ddy * ddy < 0.0036) c = mix(c, C.kraft, 0.3);

  // 换成以宽度为 1 的坐标，星球在 (0.5, 0.47)
  const x = u;
  const y = (v - 0.47) * (H / W);
  const cx = x - 0.5;
  const cy = y;
  const R = 0.2;

  if (astroid(x - 0.2, y + 0.2, 0.055)) c = C.star;
  if (astroid(x - 0.82, y - 0.2, 0.035)) c = C.mint;
  if (heart(x - 0.78, y + 0.19, 0.06)) c = C.heart;

  const qx = cx * CR + cy * SR;
  const qy = -cx * SR + cy * CR;
  const ring =
    (qx / 0.33) ** 2 + (qy / 0.09) ** 2 <= 1 && (qx / 0.265) ** 2 + (qy / 0.058) ** 2 >= 1;
  const inPlanet = cx * cx + cy * cy <= R * R;

  if (ring && qy <= 0) c = C.ring;
  if (inPlanet) {
    c = (cx + 0.04) ** 2 + (cy + 0.047) ** 2 > R * R ? C.planetShade : C.planet;
    if ((cx + 0.08) ** 2 + (cy - 0.07) ** 2 < 0.031 ** 2 || (cx - 0.085) ** 2 + (cy + 0.02) ** 2 < 0.02 ** 2) {
      c = C.crater;
    }
    // 笑脸
    if ((cx + 0.055) ** 2 + (cy + 0.03) ** 2 < 0.0125 ** 2 || (cx - 0.055) ** 2 + (cy + 0.03) ** 2 < 0.0125 ** 2) c = C.ink;
    if (Math.abs(cx) < 0.04 && Math.abs(cy - (0.012 - 6 * cx * cx)) < 0.0045) c = C.ink; // 嘴角往上翘
  }
  if (ring && qy > 0) c = C.ring;
  return c;
}

function render(W, H, dpr) {
  const SS = 2; // 每像素 2×2 采样
  const data = new Uint8Array(W * H * 3);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = sample(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS, W, H, dpr);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (py * W + px) * 3;
      data[i] = Math.round(r / (SS * SS));
      data[i + 1] = Math.round(g / (SS * SS));
      data[i + 2] = Math.round(b / (SS * SS));
    }
  }
  return encodePNG(W, H, data);
}

function encodePNG(w, h, rgb) {
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(body.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // 位深
  ihdr[9] = 2; // 颜色类型：RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(outDir, { recursive: true });
for (const [w, h, , , dpr] of SIZES) {
  writeFileSync(join(outDir, `splash-${w}x${h}.png`), render(w, h, dpr));
  console.log('写出', `splash-${w}x${h}.png`);
}

// index.html 里 <link rel="apple-touch-startup-image"> 那一段由这里生成，省得手写一大串
const links = SIZES.map(
  ([w, h, dw, dh, dpr]) =>
    `  <link rel="apple-touch-startup-image" href="splash/splash-${w}x${h}.png" media="(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)">`,
).join('\n');
const indexFile = join(dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
const START = '<!-- 启动图：由 npm run splash 生成 -->';
const END = '<!-- 启动图结束 -->';
let html = readFileSync(indexFile, 'utf8');
if (html.includes(START) && html.includes(END)) {
  html = html.replace(new RegExp(`${START}[\\s\\S]*?${END}`), `${START}\n${links}\n  ${END}`);
} else {
  html = html.replace('</head>', `  ${START}\n${links}\n  ${END}\n</head>`);
}
writeFileSync(indexFile, html);
console.log('已更新 index.html 里的启动图标记');
