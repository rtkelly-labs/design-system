import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { decodePng, type Rgba } from './png.ts';
import { comparePixels } from './pixels.ts';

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
  assert.deepEqual(comparePixels(img, img), { yiq: 0, deltaE: 0, outside: 0, extent: null });
});

test('a hue swap at similar luminance passes YIQ and is caught by deltaE (the #497 miss)', () => {
  const before = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [236, 72, 153] }]);
  const after = image(40, 40, PAPER, [{ x: 0, y: 0, w: 20, h: 20, c: [220, 38, 38] }]);
  const r = comparePixels(before, after);
  assert.equal(r.yiq, 0);
  assert.equal(r.deltaE, 0.25);
  assert.deepEqual(r.extent, [0, 0, 20, 20]);
});

test('a difference below one just-noticeable step counts on neither', () => {
  const before = image(10, 10, [200, 200, 200]);
  const after = image(10, 10, [205, 200, 200]);
  assert.deepEqual(comparePixels(before, after), { yiq: 0, deltaE: 0, outside: 0, extent: null });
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
