import { crc32, deflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BPP = 4;

function chunk(type, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** The PNG filter predictors, indexed by filter type: none, sub, up, average, Paeth. */
export const PREDICTORS = [
  () => 0,
  (left) => left,
  (_left, up) => up,
  (left, up) => (left + up) >> 1,
  (left, up, upLeft) => {
    const p = left + up - upLeft;
    const dl = Math.abs(p - left);
    const du = Math.abs(p - up);
    const dul = Math.abs(p - upLeft);
    return dl <= du && dl <= dul ? left : du <= dul ? up : upLeft;
  },
];

/**
 * Encode 8-bit RGBA pixels as a PNG. Each row gets whichever filter leaves the
 * smallest residue, which is what keeps smooth gradients small.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array | Uint8ClampedArray} rgba
 * @returns {Buffer}
 */
export function encodePng(width, height, rgba) {
  const stride = width * BPP;
  if (rgba.length !== stride * height) {
    throw new Error(`encodePng: expected ${stride * height} bytes for ${width}x${height}, got ${rgba.length}`);
  }

  const raw = Buffer.alloc((stride + 1) * height);
  const candidate = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    const out = y * (stride + 1);
    let best = Infinity;
    PREDICTORS.forEach((predict, type) => {
      let cost = 0;
      for (let i = 0; i < stride; i++) {
        const left = i >= BPP ? rgba[row + i - BPP] : 0;
        const up = y > 0 ? rgba[row + i - stride] : 0;
        const upLeft = y > 0 && i >= BPP ? rgba[row + i - stride - BPP] : 0;
        const residue = (rgba[row + i] - predict(left, up, upLeft)) & 0xff;
        candidate[i] = residue;
        cost += residue < 128 ? residue : 256 - residue;
      }
      if (cost < best) {
        best = cost;
        raw[out] = type;
        candidate.copy(raw, out + 1);
      }
    });
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8 bits per channel, RGBA, default compression and filtering, no interlace

  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
