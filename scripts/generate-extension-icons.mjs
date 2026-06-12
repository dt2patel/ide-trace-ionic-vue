#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), '..');
const iconDir = path.join(repoRoot, 'extension/icons');
const ICON_SIZES = [16, 32, 48, 128];

const COLORS = {
  blue: [37, 99, 235, 255],
  teal: [20, 184, 166, 255],
  ink: [13, 18, 30, 255],
  white: [255, 255, 255, 255],
  softWhite: [219, 234, 254, 255]
};

export function createIconPng(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const radius = size * 0.22;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const alpha = roundedRectAlpha(x, y, size, radius);
      const t = x / Math.max(1, size - 1);
      const bg = mix(COLORS.blue, COLORS.teal, t);
      pixels[index] = bg[0];
      pixels[index + 1] = bg[1];
      pixels[index + 2] = bg[2];
      pixels[index + 3] = alpha;
    }
  }

  drawCodeGlyph(pixels, size);
  drawLaunchArrow(pixels, size);

  return encodePng(size, size, pixels);
}

function roundedRectAlpha(x, y, size, radius) {
  const inset = 0.5;
  const left = inset;
  const top = inset;
  const right = size - inset;
  const bottom = size - inset;
  const cx = x < left + radius ? left + radius : x > right - radius ? right - radius : x;
  const cy = y < top + radius ? top + radius : y > bottom - radius ? bottom - radius : y;
  const distance = Math.hypot(x - cx, y - cy);
  return distance <= radius ? 255 : 0;
}

function drawCodeGlyph(pixels, size) {
  const stroke = Math.max(2, Math.round(size * 0.09));
  const leftX = Math.round(size * 0.25);
  const midX = Math.round(size * 0.14);
  const topY = Math.round(size * 0.34);
  const midY = Math.round(size * 0.5);
  const bottomY = Math.round(size * 0.66);

  drawLine(pixels, size, leftX, topY, midX, midY, COLORS.softWhite, stroke);
  drawLine(pixels, size, midX, midY, leftX, bottomY, COLORS.softWhite, stroke);
  drawLine(pixels, size, Math.round(size * 0.34), Math.round(size * 0.67), Math.round(size * 0.49), Math.round(size * 0.31), COLORS.ink, stroke);
}

function drawLaunchArrow(pixels, size) {
  const stroke = Math.max(2, Math.round(size * 0.08));
  const start = Math.round(size * 0.52);
  const end = Math.round(size * 0.77);
  const top = Math.round(size * 0.25);

  drawLine(pixels, size, start, end, end, start, COLORS.white, stroke);
  drawLine(pixels, size, Math.round(size * 0.61), top, end, top, COLORS.white, stroke);
  drawLine(pixels, size, end, top, end, Math.round(size * 0.41), COLORS.white, stroke);
}

function drawLine(pixels, size, x1, y1, x2, y2, color, stroke) {
  const minX = Math.max(0, Math.min(x1, x2) - stroke);
  const maxX = Math.min(size - 1, Math.max(x1, x2) + stroke);
  const minY = Math.max(0, Math.min(y1, y2) - stroke);
  const maxY = Math.min(size - 1, Math.max(y1, y2) + stroke);

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (distanceToSegment(x, y, x1, y1, x2, y2) <= stroke / 2) {
        setPixel(pixels, size, x, y, color);
      }
    }
  }
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function setPixel(pixels, size, x, y, color) {
  const index = (y * size + x) * 4;
  if (pixels[index + 3] === 0) return;
  pixels[index] = color[0];
  pixels[index + 1] = color[1];
  pixels[index + 2] = color[2];
  pixels[index + 3] = color[3];
}

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
    255
  ];
}

function encodePng(width, height, rgba) {
  const scanlineLength = width * 4 + 1;
  const raw = Buffer.alloc(scanlineLength * height);

  for (let y = 0; y < height; y += 1) {
    raw[y * scanlineLength] = 0;
    rgba.copy(raw, y * scanlineLength + 1, y * width * 4, (y + 1) * width * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', Buffer.concat([
      uint32(width),
      uint32(height),
      Buffer.from([8, 6, 0, 0, 0])
    ])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  return Buffer.concat([
    uint32(data.length),
    typeBuffer,
    data,
    uint32(crc32(Buffer.concat([typeBuffer, data])))
  ]);
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0, 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function generateIcons() {
  fs.mkdirSync(iconDir, { recursive: true });
  for (const size of ICON_SIZES) {
    fs.writeFileSync(path.join(iconDir, `icon-${size}.png`), createIconPng(size));
  }
}

if (process.argv[1] === scriptPath) {
  generateIcons();
  console.log(`Generated ${ICON_SIZES.length} extension icons in ${iconDir}`);
}
