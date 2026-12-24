import { crc32, inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { renderIcon } from './icon.mjs';
import { encodePng, PREDICTORS } from './png.mjs';

/** A minimal decoder for what the encoder writes: 8-bit RGBA, one IDAT, no interlace. */
function decodePng(png) {
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = {};
  const order = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    expect(png.readUInt32BE(at + 8 + length)).toBe(crc32(png.subarray(at + 4, at + 8 + length)));
    chunks[type] = png.subarray(at + 8, at + 8 + length);
    order.push(type);
    at += length + 12;
  }
  expect(order).toEqual(['IHDR', 'IDAT', 'IEND']);
  expect([...chunks.IHDR.subarray(8)]).toEqual([8, 6, 0, 0, 0]);

  const width = chunks.IHDR.readUInt32BE(0);
  const height = chunks.IHDR.readUInt32BE(4);
  const raw = inflateSync(chunks.IDAT);
  const stride = width * 4;
  expect(raw.length).toBe((stride + 1) * height);
  const rgba = new Uint8ClampedArray(stride * height);
  const filters = new Set();
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    filters.add(filter);
    for (let i = 0; i < stride; i++) {
      const at = y * stride + i;
      const left = i >= 4 ? rgba[at - 4] : 0;
      const up = y > 0 ? rgba[at - stride] : 0;
      const upLeft = y > 0 && i >= 4 ? rgba[at - stride - 4] : 0;
      rgba[at] = (raw[y * (stride + 1) + 1 + i] + PREDICTORS[filter](left, up, upLeft)) & 0xff;
    }
  }
  return { width, height, rgba, filters };
}

describe('encodePng', () => {
  it('round-trips an icon, transparent corners included', () => {
    const rgba = renderIcon(48, { rounded: true });
    const decoded = decodePng(encodePng(48, 48, rgba));
    expect(decoded.width).toBe(48);
    expect(decoded.height).toBe(48);
    expect(decoded.rgba).toEqual(rgba);
    expect(decoded.filters.size).toBeGreaterThan(1);
  });

  it('round-trips noise in a non-square image', () => {
    const rgba = Uint8ClampedArray.from({ length: 7 * 13 * 4 }, (_, i) => (i * i * 31 + i * 17) >> 3 & 0xff);
    const decoded = decodePng(encodePng(7, 13, rgba));
    expect([decoded.width, decoded.height]).toEqual([7, 13]);
    expect(decoded.rgba).toEqual(rgba);
  });

  it('refuses pixels that do not fit the size', () => {
    expect(() => encodePng(2, 2, new Uint8Array(15))).toThrow(/expected 16 bytes/);
  });
});

describe('renderIcon', () => {
  const alphaAt = (rgba, size, x, y) => rgba[(y * size + x) * 4 + 3];

  it('cuts the corners only when asked', () => {
    expect(alphaAt(renderIcon(64, { rounded: true }), 64, 0, 0)).toBe(0);
    expect(renderIcon(64).every((v, i) => i % 4 !== 3 || v === 255)).toBe(true);
  });

  it('keeps maskable art inside the safe circle', () => {
    const size = 128;
    const rgba = renderIcon(size, { scale: 0.84 });
    let brightest = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) <= size * 0.4) continue;
        brightest = Math.max(brightest, rgba[(y * size + x) * 4 + 1]);
      }
    }
    // Only the dim backdrop is left out here: gold and lit glass are both far greener.
    expect(brightest).toBeLessThan(50);
  });
});
