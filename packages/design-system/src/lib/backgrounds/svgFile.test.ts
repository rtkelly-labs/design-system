import { describe, expect, it } from 'vitest';
import { LEVELS, THEME_LEVELS } from '../../theme/levels';
import { hexGridBackground } from './generators/hex-grid';
import { isoTerrainBackground } from './generators/iso-terrain';
import { BACKGROUNDS } from './registry';
import { backgroundSvg, mixInOklab } from './svgFile';

describe('backgroundSvg', () => {
  it('is a whole file with nothing left for a page to supply, for every background on both Levels', () => {
    for (const level of THEME_LEVELS) {
      for (const background of BACKGROUNDS) {
        const svg = backgroundSvg(background, { level, accentTo: 'secondary' });
        expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1280" height="720"/);
        expect(svg).toContain(`fill="${LEVELS[level].surface.base}"/>`);
        expect(svg, `${background.name} on ${level}`).not.toMatch(/var\(|color-mix|class=|NaN/);
        expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')).toBeNull();
      }
    }
  });

  it('gives the same text for the same moment, and closes its loop', () => {
    expect(backgroundSvg(hexGridBackground, { at: 0.4 })).toBe(backgroundSvg(hexGridBackground, { at: 0.4 }));
    expect(backgroundSvg(hexGridBackground, { at: 0.4 })).not.toBe(backgroundSvg(hexGridBackground));
    expect(backgroundSvg(hexGridBackground, { at: 1 })).toBe(backgroundSvg(hexGridBackground));
  });

  it('takes a status as its colour, and is fainter as a backdrop', () => {
    expect(backgroundSvg(isoTerrainBackground, { accent: 'danger', level: 'sketch' })).toContain(LEVELS.sketch.intent.danger);
    const opacity = (use: 'art' | 'backdrop') => Number(/<g opacity="([\d.]+)"/.exec(backgroundSvg(hexGridBackground, { use }))![1]);
    expect(opacity('backdrop')).toBeCloseTo(hexGridBackground.weight.backdrop.dark);
    expect(opacity('art')).toBeCloseTo(hexGridBackground.weight.art.dark);
  });
});

describe('mixInOklab', () => {
  it('keeps both ends, and mixes as CSS does', () => {
    expect(mixInOklab('#1e2428', '#38c8e0', 0)).toBe('#1e2428');
    expect(mixInOklab('#1e2428', '#38c8e0', 1)).toBe('#38c8e0');
    // Chromium's own answer for color-mix(in oklab, #ff0000, #0000ff 50%).
    expect(mixInOklab('#ff0000', '#0000ff', 0.5)).toBe('#8c53a2');
  });
});
