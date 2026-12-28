import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './theme/contrast';
import { LEVELS, PALETTE_HUES } from './theme/levels';

/** DESIGN.md is copied into other tools without the code beside it, so the values it types are checked here. */
const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8').replace(/\s+/g, ' ');
const design = read('../../DESIGN.md');
/** Fails with the sentence that is missing, not with the whole file. */
const says = (words: string) => expect(design.includes(words), `DESIGN.md should say: ${words}`).toBe(true);

describe('the values DESIGN.md types', () => {
  it.each(PALETTE_HUES)('give the declared colours of %s', (hue) => {
    const { midnight, sketch } = LEVELS;
    const cells = [midnight.palette, midnight.paletteBright, sketch.palette, sketch.paletteBright].map((half) => `\`${half[hue]}\``);
    says(`| \`${hue}\` | ${cells.join(' | ')} |`);
  });

  it('give the step from the page to a raised surface on midnight', () => {
    const { raised, base } = LEVELS.midnight.surface;
    says(`visibly lighter than the page (${contrastRatio(raised, base).toFixed(2)}:1)`);
  });

  it('give how close the sketch hues are in luma', () => {
    const onGround = PALETTE_HUES.map((hue) => contrastRatio(LEVELS.sketch.palette[hue], LEVELS.sketch.surface.sunken));
    const spread = Math.max(...onGround) / Math.min(...onGround);
    says(`on \`sketch\` the ten sit within ${spread.toFixed(2)}:1 of each other`);
  });

  it('do not describe an alias the stylesheet no longer sets', () => {
    expect(read('src/theme.css')).not.toMatch(/--color-(black|white):/);
    says('This package no longer sets them.');
  });
});

it('the glossary names no Group a Level lacks', () => {
  expect(Object.keys(LEVELS.midnight)).not.toContain('chart');
  expect(read('CONTEXT.md').includes('`chart` is the Group')).toBe(false);
});

it('an accepted ADR is not built on a proposed one', () => {
  const statusOf = (file: string) => /^--- status: (\w+)/.exec(read(`docs/adr/${file}`))?.[1];
  expect(statusOf('0012-the-container-owns-composition.md')).toBe('accepted');
  expect(statusOf('0011-one-control-height-scale.md')).toBe('accepted');
});
