import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { decodePng, encodePng, type Rgba } from './png.ts';
import { comparePixels, deltaE2000Lab, maskOverlay, type Lab } from './pixels.ts';

type Rgb = readonly [number, number, number];

/** A solid image with optional rectangles painted over it. */
function image(width: number, height: number, ground: Rgb, paint: readonly { x: number; y: number; w: number; h: number; c: Rgb }[] = []): Rgba {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const hit = paint.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
      const c = hit ? hit.c : ground;
      data.set([c[0], c[1], c[2], 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** Encode RGB with every row on a different filter, so decoding exercises all five. */
function encodeRgb(img: Rgba): Buffer {
  const stride = img.width * 3;
  const rgb = new Uint8Array(stride * img.height);
  for (let i = 0, j = 0; i < img.data.length; i += 4, j += 3) rgb.set(img.data.subarray(i, i + 3), j);
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y += 1) {
    const filter = y % 5;
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x += 1) {
      const cur = rgb[y * stride + x]!;
      const left = x >= 3 ? rgb[y * stride + x - 3]! : 0;
      const up = y > 0 ? rgb[(y - 1) * stride + x]! : 0;
      const corner = y > 0 && x >= 3 ? rgb[(y - 1) * stride + x - 3]! : 0;
      let pred = 0;
      if (filter === 1) pred = left;
      else if (filter === 2) pred = up;
      else if (filter === 3) pred = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - corner);
        pred = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      }
      raw[y * (stride + 1) + 1 + x] = (cur - pred) & 0xff;
    }
  }
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const PAPER: Rgb = [245, 240, 230];

test('the decoder reads back every scanline filter exactly', () => {
  const img = image(23, 17, PAPER, [
    { x: 2, y: 3, w: 9, h: 6, c: [236, 72, 153] },
    { x: 12, y: 1, w: 7, h: 14, c: [20, 30, 200] },
  ]);
  const back = decodePng(encodeRgb(img));
  assert.equal(back.width, 23);
  assert.equal(back.height, 17);
  assert.deepEqual(Buffer.from(back.data), Buffer.from(img.data));
});

test('A/A reads zero on every detector', () => {
  const img = image(40, 30, PAPER, [{ x: 5, y: 5, w: 10, h: 10, c: [0, 0, 0] }]);
  assert.deepEqual(comparePixels(img, img), { yiq: 0, yiq01: 0, deltaE: 0, de2000: 0, outside: 0, extent: null });
});

test('a hue swap at similar luminance passes YIQ and is caught by deltaE (the #497 miss)', () => {
  const before = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [236, 72, 153] }]);
  const after = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [220, 38, 38] }]);
  const r = comparePixels(before, after);
  assert.equal(r.yiq, 0);
  assert.equal(r.deltaE, 0.25);
  assert.deepEqual(r.extent, [0, 0, 20, 20]);
});

test('a lightness step below one just-noticeable difference counts on none', () => {
  const before = image(10, 10, [200, 200, 200]);
  const after = image(10, 10, [202, 202, 202]);
  assert.deepEqual(comparePixels(before, after), { yiq: 0, yiq01: 0, deltaE: 0, de2000: 0, outside: 0, extent: null });
});

test('a faint tint on grey counts on CIEDE2000 alone: it weighs near-neutral hue more than CIE76 does', () => {
  const r = comparePixels(image(10, 10, [200, 200, 200]), image(10, 10, [205, 200, 200]));
  assert.deepEqual([r.yiq, r.yiq01, r.deltaE, r.de2000], [0, 0, 0, 1]);
});

test('outside is the share of changed pixels no reported box explains', () => {
  const before = image(40, 10, PAPER);
  const after = image(40, 10, PAPER, [
    { x: 0, y: 0, w: 10, h: 10, c: [0, 0, 0] },
    { x: 30, y: 0, w: 10, h: 10, c: [0, 0, 0] },
  ]);
  assert.equal(comparePixels(before, after, [[0, 0, 10, 10]]).outside, 0.5);
  assert.equal(comparePixels(before, after, [[0, 0, 40, 10]]).outside, 0);
});

test('area only one render covers counts as changed', () => {
  const short = image(10, 10, PAPER);
  const tall = image(10, 20, PAPER);
  const r = comparePixels(short, tall);
  assert.equal(r.yiq, 0.5);
  assert.equal(r.deltaE, 0.5);
  assert.deepEqual(r.extent, [0, 10, 10, 10]);
});

test('CIEDE2000 matches the published reference pairs (Sharma, Wu and Dalal 2005)', () => {
  const cases: readonly [Lab, Lab, number][] = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 2.5, 0], [56, -27, -3], 31.903],
    [[50, -0.001, 2.49], [50, 0.0009, -2.49], 4.8045],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[90.8027, -2.0831, 1.441], [91.1528, -1.6435, 0.0447], 1.4441],
  ];
  for (const [a, b, want] of cases) assert.equal(Math.round(deltaE2000Lab(a, b) * 1e4) / 1e4, want);
});

test('a hue swap counts on both ΔE measures and on YIQ 0.1, not on YIQ 0.2', () => {
  const before = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [236, 72, 153] }]);
  const after = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [220, 38, 38] }]);
  const r = comparePixels(before, after);
  assert.deepEqual([r.yiq, r.yiq01, r.deltaE, r.de2000], [0, 0.25, 0.25, 0.25]);
});

test('masks mark each measure and the overlay encodes as a PNG that reads back', () => {
  const before = image(8, 8, PAPER);
  const after = image(8, 8, PAPER, [{ x: 3, y: 3, w: 1, h: 1, c: [0, 0, 0] }]);
  const r = comparePixels(before, after, [], { masks: true });
  assert.equal(r.masks!.bits[3 * 8 + 3], 15);
  const overlay = maskOverlay(r.masks!, 'de2000');
  const back = decodePng(encodePng(8, 8, overlay));
  // The changed pixel grows by one on every side: a 3×3 block.
  let painted = 0;
  for (let i = 3; i < back.data.length; i += 4) if (back.data[i]) painted += 1;
  assert.equal(painted, 9);
});
