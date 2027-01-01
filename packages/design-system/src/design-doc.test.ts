import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { LEVELS } from './theme/levels';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8').replace(/\s+/g, ' ');

/** DESIGN.md is copied into other tools without the code beside it, where a colour typed in it cannot be checked. */
it('DESIGN.md holds no colour value', () => {
  expect(read('../../DESIGN.md').match(/#[0-9a-f]{6}\b/gi) ?? []).toEqual([]);
});

it('the stylesheet does not set black and white', () => {
  expect(read('src/theme.css')).not.toMatch(/--color-(black|white):/);
});

it('the glossary names no Group a Level lacks', () => {
  expect(Object.keys(LEVELS.slate)).not.toContain('chart');
  expect(read('CONTEXT.md').includes('`chart` is the Group')).toBe(false);
});

it('an accepted ADR is not built on a proposed one', () => {
  const statusOf = (file: string) => /^--- status: (\w+)/.exec(read(`docs/adr/${file}`))?.[1];
  expect(statusOf('0012-the-container-owns-composition.md')).toBe('accepted');
  expect(statusOf('0011-one-control-height-scale.md')).toBe('accepted');
});
