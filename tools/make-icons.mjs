// 用纯 Node 画出应用图标（不依赖任何库），输出到 icons/。
// 改了配色或造型后重新跑：npm run icons

import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');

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
  sky: hex('#a9cdf0'),
};

// 星环向右上方倾斜 20°
const ROT = (-20 * Math.PI) / 180;
const CR = Math.cos(ROT);
const SR = Math.sin(ROT);

/** 四角星 ✦ */
const astroid = (dx, dy, s) => Math.abs(dx / s) ** (2 / 3) + Math.abs(dy / s) ** (2 / 3) <= 1;

/** 爱心，s 是半宽 */
function heart(dx, dy, s) {
  const k = 1.14 / s;
  const x = dx * k;
  const y = 0.12 - dy * k;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

/** 归一化坐标 (0..1) 上的颜色 */
function sample(x, y) {
  let c = C.paper;

  // 点阵手帐纸
  const gx = x * 9;
  const gy = y * 9;
  const ddx = gx - Math.round(gx);
  const ddy = gy - Math.round(gy);
  if (ddx * ddx + ddy * ddy < 0.0036) c = mix(c, C.kraft, 0.3);

  if (astroid(x - 0.2, y - 0.25, 0.075)) c = C.star;
  if (astroid(x - 0.82, y - 0.7, 0.045)) c = C.mint;
  if (astroid(x - 0.24, y - 0.8, 0.032)) c = C.sky;
  if (heart(x - 0.77, y - 0.25, 0.085)) c = C.heart;

  const px = x - 0.5;
  const py = y - 0.55;
  const R = 0.255;
  // 换到星环自己的坐标系：qx 沿长轴，qy 沿短轴（向下为正）
  const qx = px * CR + py * SR;
  const qy = -px * SR + py * CR;
  const ring =
    (qx / 0.42) ** 2 + (qy / 0.115) ** 2 <= 1 && (qx / 0.34) ** 2 + (qy / 0.075) ** 2 >= 1;
  const inPlanet = px * px + py * py <= R * R;

  if (ring && qy <= 0) c = C.ring; // 星环后半圈：画在星球后面
  if (inPlanet) {
    c = (px + 0.05) ** 2 + (py + 0.06) ** 2 > R * R ? C.planetShade : C.planet;
    if ((px + 0.1) ** 2 + (py - 0.09) ** 2 < 0.04 ** 2 || (px - 0.11) ** 2 + (py + 0.02) ** 2 < 0.026 ** 2) {
      c = C.crater;
    }
  }
  if (ring && qy > 0) c = C.ring; // 星环前半圈：盖在星球上
  return c;
}

function render(size, scale = 1) {
  const SS = 4; // 每个像素 4×4 采样做抗锯齿
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (px + (sx + 0.5) / SS) / size;
          const v = (py + (sy + 0.5) / SS) / size;
          const c = sample((u - 0.5) / scale + 0.5, (v - 0.5) / scale + 0.5);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      data[i] = Math.round(r / n);
      data[i + 1] = Math.round(g / n);
      data[i + 2] = Math.round(b / n);
      data[i + 3] = 255;
    }
  }
  return encodePNG(size, size, data);
}

function encodePNG(w, h, rgba) {
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0; // 每行的 filter 类型：None
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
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
  ihdr[9] = 6; // 颜色类型：RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(outDir, { recursive: true });
const jobs = [
  ['icon-180.png', 180, 1],
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.78], // 四周留白，适配圆形裁切
];
for (const [name, size, scale] of jobs) {
  writeFileSync(join(outDir, name), render(size, scale));
  console.log('写出', name);
}
