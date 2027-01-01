import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';

/**
 * The preset, on a package small enough to read: `fixture/`. What it asserts
 * is what ADR 0022 promises of every published package's `dist/`.
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.resolve(HERE, '../fixture');
const dist = (file) => path.join(FIXTURE, 'dist', file);
const text = (file) => readFileSync(dist(file), 'utf8');

describe('definePackage', () => {
  let log = '';
  beforeAll(() => {
    log = execFileSync(path.resolve(HERE, '../node_modules/.bin/tsup'), [], { cwd: FIXTURE, encoding: 'utf8' });
  }, 120_000);

  it('writes one ES module for each source module the entries and commands reach, and no other', () => {
    const files = readdirSync(dist(''), { recursive: true })
      .filter((file) => statSync(dist(file)).isFile())
      .map((file) => file.split(path.sep).join('/'))
      .sort();
    expect(files).toEqual([
      'cli.js',
      'cli.js.map',
      'index.d.ts',
      'index.js',
      'index.js.map',
      'nested/client.js',
      'nested/client.js.map',
      'plain.js',
      'plain.js.map',
      'styles.css',
    ]);
  });

  it('keeps an import between modules an import between files, with its extension', () => {
    expect(text('nested/client.js')).toContain('from "../plain.js"');
    expect(text('nested/client.js')).not.toContain('sides: 4');
  });

  it("leaves 'use client' at the top of the module that has it, and nowhere else", () => {
    expect(text('nested/client.js').startsWith('"use client";')).toBe(true);
    expect(text('index.js')).not.toContain('use client');
    expect(text('plain.js')).not.toContain('use client');
  });

  it('keeps a command its first line, and makes it executable', () => {
    expect(text('cli.js').startsWith('#!/usr/bin/env node\n')).toBe(true);
    expect(statSync(dist('cli.js')).mode & 0o111).not.toBe(0);
    expect(execFileSync(dist('cli.js'), [], { encoding: 'utf8' })).toBe('fixture 3\n');
  });

  it('writes `export *` as the names it stands for', () => {
    expect(text('index.js')).not.toMatch(/export \* from/);
    expect(text('index.js')).toContain('export { square, triangle } from "./plain.js";');
  });

  it('writes one declaration file for the entry, with its types', () => {
    const types = text('index.d.ts');
    expect(types).toContain('interface Shape');
    expect(types).toContain('Toggle: () => number');
  });

  it('writes the stylesheet that has a consumer read the classes in `dist/`, and nothing else in it', () => {
    expect(text('styles.css')).toBe('@source "./";\n');
  });

  it("runs the package's own copying", () => {
    expect(log).toContain('assets copied');
    expect(existsSync(dist('unreached.js'))).toBe(false);
  });
});
