/**
 * 生成 CineTrack 应用图标源图（1024x1024 PNG）。
 *
 * 纯 Node 实现，不依赖任何图形库：直接按像素合成 + 2x 超采样抗锯齿，
 * 再用 zlib 打包成 PNG。产出后交给 `npx tauri icon` 生成全尺寸图标集。
 *
 * 用法：node scripts/gen-icon.mjs
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 1024;
const SS = 2; // 每个像素 2x2 超采样

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

function inRoundedRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const cx = Math.min(Math.max(px, x0 + r), x1 - r);
  const cy = Math.min(Math.max(py, y0 + r), y1 - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function inTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/** 返回某采样点的 RGBA（未预乘），无覆盖时 alpha=0 */
function sample(px, py) {
  // 1) 圆角底板：从蓝到深靛的竖向渐变
  if (!inRoundedRect(px, py, 0, 0, SIZE, SIZE, 224)) return [0, 0, 0, 0];

  const t = Math.min(1, Math.max(0, py / SIZE));
  let color = mix([59, 130, 246], [30, 27, 75], t); // #3b82f6 -> #1e1b4b

  // 2) 白色「银幕」底板
  const screen = [232, 252, 804, 772];
  if (inRoundedRect(px, py, screen[0], screen[1], screen[2], screen[3], 40)) {
    color = [248, 250, 252]; // slate-50
  }

  // 3) 银幕内的深色放映区
  if (inRoundedRect(px, py, 268, 288, 768, 716, 20)) {
    color = mix([15, 23, 42], [30, 41, 59], (py - 288) / (716 - 288)); // slate-900 -> slate-800
  }

  // 4) 播放三角
  if (inTriangle(px, py, 440, 380, 440, 624, 640, 502)) {
    color = [96, 165, 250]; // blue-400
  }

  // 5) 顶部一条极淡的高光，增加层次感
  if (inRoundedRect(px, py, 0, 0, SIZE, 96, 224)) {
    color = mix(color, [147, 197, 253], 0.18);
  }

  return [color[0], color[1], color[2], 255];
}

const pixels = Buffer.alloc(SIZE * SIZE * 4);

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const [sr, sg, sb, sa] = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
        const alpha = sa / 255;
        r += sr * alpha;
        g += sg * alpha;
        b += sb * alpha;
        a += sa;
      }
    }
    const n = SS * SS;
    const alphaSum = a / n;
    const i = (y * SIZE + x) * 4;
    if (alphaSum > 0) {
      const premulDiv = a / 255;
      pixels[i] = Math.round(r / premulDiv);
      pixels[i + 1] = Math.round(g / premulDiv);
      pixels[i + 2] = Math.round(b / premulDiv);
    }
    pixels[i + 3] = Math.round(alphaSum);
  }
}

const out = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'app-icon.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, encodePng(SIZE, SIZE, pixels));
console.log('icon written:', out);
