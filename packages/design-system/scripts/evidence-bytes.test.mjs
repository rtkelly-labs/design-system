import { gzipSync } from 'node:zlib';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import {
  bindingsFromSource,
  entryFor,
  kindOf,
  packageOfSpecifier,
  scopeOf,
  shippedCss,
  sizes,
  subtract,
  totals,
} from './evidence-bytes.mjs';

describe('sizes', () => {
  it('reports raw and gzip bytes, and brotli when asked', () => {
    const text = 'a'.repeat(4096);
    const plain = sizes(text);
    expect(plain).toEqual({ raw: 4096, gzip: gzipSync(Buffer.from(text), { level: 9 }).length });
    expect(plain.gzip).toBeLessThan(100);
    const withBrotli = sizes(Buffer.from(text), { brotli: true });
    expect(withBrotli.brotli).toBeGreaterThan(0);
    expect(withBrotli.brotli).toBeLessThan(plain.raw);
  });

  it('is deterministic, so equal input hashes equal in the evidence part', () => {
    expect(sizes('--ds-text-primary: oklch(0.9 0 0);', { brotli: true })).toEqual(sizes('--ds-text-primary: oklch(0.9 0 0);', { brotli: true }));
  });
});

describe('totals', () => {
  it('sums every file and each kind', () => {
    const result = totals([
      { path: 'dist/index.js', raw: 10, gzip: 4 },
      { path: 'dist/Button.js', raw: 6, gzip: 3 },
      { path: 'dist/index.d.ts', raw: 20, gzip: 5 },
      { path: 'dist/theme.css', raw: 8, gzip: 2 },
      { path: 'dist/index.js.map', raw: 30, gzip: 9 },
    ]);
    expect(result.all).toEqual({ files: 5, raw: 74, gzip: 23 });
    expect(result.byKind).toEqual({
      css: { files: 1, raw: 8, gzip: 2 },
      dts: { files: 1, raw: 20, gzip: 5 },
      js: { files: 2, raw: 16, gzip: 7 },
      map: { files: 1, raw: 30, gzip: 9 },
    });
  });

  it('classifies declaration files before scripts', () => {
    expect(kindOf('dist/index.d.ts')).toBe('dts');
    expect(kindOf('dist/index.d.mts')).toBe('dts');
    expect(kindOf('dist/index.mjs')).toBe('js');
    expect(kindOf('dist/font.woff2')).toBe('other');
  });
});

describe('dependency attribution', () => {
  it('reads the runtime bindings dist/ takes from each package, skipping its own modules and types', () => {
    const found = bindingsFromSource(
      ts,
      [
        'import { jsx } from "react/jsx-runtime";',
        'import { Dialog as D } from "@base-ui/react/dialog";',
        'import * as Shape from "@visx/shape";',
        'import tv from "tailwind-variants";',
        'import type { X } from "@visx/axis";',
        'import { Card } from "./Card.js";',
        'import "./theme.css";',
      ].join('\n'),
    );
    expect([...found.keys()]).toEqual(['react/jsx-runtime', '@base-ui/react/dialog', '@visx/shape', 'tailwind-variants']);
    expect([...found.get('@base-ui/react/dialog')]).toEqual(['named:Dialog']);
    expect([...found.get('@visx/shape')]).toEqual(['namespace']);
    expect([...found.get('tailwind-variants')]).toEqual(['default']);
  });

  it('writes an entry that references every binding, so none is shaken out', () => {
    const entry = entryFor(['@visx/shape', 'd3-scale'], new Map([
      ['@visx/shape', new Set(['named:Bar', 'named:Line'])],
      ['d3-scale', new Set(['default'])],
    ]));
    expect(entry).toContain('import { Bar as k0_Bar, Line as k0_Line } from "@visx/shape";');
    expect(entry).toContain('globalThis.__keep(k0_Bar, k0_Line);');
    expect(entry).toContain('import * as ns1 from "d3-scale";');
  });

  it('names packages and scopes the way the retired dep-cost report did', () => {
    expect(packageOfSpecifier('@base-ui/react/dialog')).toBe('@base-ui/react');
    expect(packageOfSpecifier('d3-scale/src/linear')).toBe('d3-scale');
    expect(scopeOf('@visx/axis')).toBe('@visx/*');
    expect(scopeOf('d3-scale')).toBe('d3-scale');
    expect(subtract({ raw: 10, gzip: 4 }, { raw: 7, gzip: 3 })).toEqual({ raw: 3, gzip: 1 });
  });
});

describe('shippedCss', () => {
  it('lists the stylesheets the exports map ships', () => {
    expect(
      shippedCss({ exports: { '.': { import: './dist/index.js' }, './theme.css': './dist/theme.css', './prose.css': './dist/prose.css' } }),
    ).toEqual([
      ['./theme.css', 'dist/theme.css'],
      ['./prose.css', 'dist/prose.css'],
    ]);
  });
});
