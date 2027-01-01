import { describe, expect, it } from 'vitest';

import { auditContrast, WEB_FLOOR } from './contrast';
import { LEVELS } from './levels';
import { CONTROL_SIZES, CSS_MEDIUM, MEDIA, MEDIA_DEFINITIONS, READER_DENSITIES, READER_TEXT_BOOST, isMedium, stepAtDensity } from './media';
import type { Medium } from './media';

describe('the Medium axis', () => {
  it('declares every field on every Medium', () => {
    const fields = Object.keys(MEDIA_DEFINITIONS[CSS_MEDIUM]).sort();
    for (const medium of MEDIA) {
      expect(Object.keys(MEDIA_DEFINITIONS[medium]).sort(), medium).toEqual(fields);
    }
  });

  it('exposes exactly one Medium to CSS', () => {
    // ADR 0004: `theme.css` carries exactly one Medium, and a Medium must never
    // be selectable by an attribute the way a Level is. If a second one ever
    // needs to reach a stylesheet that is a new decision, not a wider record.
    expect(CSS_MEDIUM).toBe('web');
    expect(MEDIA).toContain(CSS_MEDIUM);
  });

  it('guards a Medium arriving from an emitter flag', () => {
    expect(isMedium('video')).toBe(true);
    expect(isMedium('editor')).toBe(false);
    expect(isMedium(undefined)).toBe(false);
  });
});

describe('the two axes do not overlap', () => {
  // The load-bearing claim of ADR 0004. A Level varies colour; a Medium varies
  // geometry and time; neither varies on the other's axis. Asserted structurally
  // rather than trusted, because the failure mode is a value drifting onto the
  // wrong axis and nothing noticing.
  it('has no Medium declaring a colour', () => {
    const looksLikeColour = /^#|^rgb|^oklch|^hsl/;
    for (const medium of MEDIA) {
      const def = MEDIA_DEFINITIONS[medium];
      const strings = JSON.stringify(def).match(/"[^"]*"/g) ?? [];
      const colours = strings.filter((s) => looksLikeColour.test(s.slice(1, -1)));
      expect(colours, `${medium} declares a colour`).toEqual([]);
    }
  });

  it('has no Level declaring a geometry or a duration', () => {
    for (const level of Object.keys(LEVELS)) {
      const def = LEVELS[level as keyof typeof LEVELS];
      // Every leaf on a Level is a colour string or a label. A number would be
      // a spacing, a weight or a duration that had drifted onto this axis.
      const numbers = JSON.stringify(def).match(/:\s*-?\d+(\.\d+)?[,}]/g) ?? [];
      expect(numbers, `${level} declares a bare number`).toEqual([]);
    }
  });
});

describe('the contrast floor is Medium-keyed', () => {
  it('restates the web floors, so the default audit is unchanged', () => {
    const web = MEDIA_DEFINITIONS.web.contrastFloor;
    expect(web.role).toBe(WEB_FLOOR.role);
    expect(web.hue).toBe(WEB_FLOOR.hue);
    expect(web.hueBright).toBe(WEB_FLOOR.hueBright);
  });

  it('holds every non-web Medium to a stricter floor than the browser', () => {
    // The asymmetry ADR 0004 flags as most likely to be got wrong later:
    // colour values do not vary by Medium, but the floors they clear do. A
    // projected frame and a compression-damaged video lose local contrast the
    // browser at 1x does not.
    const web = MEDIA_DEFINITIONS.web.contrastFloor;
    for (const medium of MEDIA.filter((m) => m !== 'web') as Medium[]) {
      const floor = MEDIA_DEFINITIONS[medium].contrastFloor;
      expect(floor.role, medium).toBeGreaterThan(web.role);
      expect(floor.hue, medium).toBeGreaterThan(web.hue);
    }
  });

  it('audits against the Medium it is given, not a constant', () => {
    const web = auditContrast(LEVELS, MEDIA_DEFINITIONS.web.contrastFloor);
    const video = auditContrast(LEVELS, MEDIA_DEFINITIONS.video.contrastFloor);
    expect(web.filter((r) => !r.passes)).toEqual([]);
    // The palette is solved for the web floor, so the video floor is a target
    // and not yet met. Asserted rather than left implicit: if this ever passes,
    // the palette got stricter and that is worth noticing.
    expect(video.filter((r) => !r.passes).length).toBeGreaterThan(0);
  });
});

describe('video is not the web scaled', () => {
  it('has a type scale of its own', () => {
    // "The type scale a 1080p frame needs and a 16px
    // web page does not". If one were a multiple of the other, a single scale
    // with a factor would have done and this axis would not be needed.
    const web = MEDIA_DEFINITIONS.web.type;
    const video = MEDIA_DEFINITIONS.video.type;
    const ratios = (Object.keys(web) as Array<keyof typeof web>).map(
      (step) => video[step].size / web[step].size,
    );
    const spread = Math.max(...ratios) - Math.min(...ratios);
    expect(spread).toBeGreaterThan(1);
  });

  it('measures motion in whole frames', () => {
    // A fractional frame lands a render mid-transition and the still is a
    // smear, which is the failure the evaluation measured for wall-clock CSS.
    const { instant, quick, considered } = MEDIA_DEFINITIONS.video.motion;
    for (const d of [instant, quick, considered]) expect(Number.isInteger(d)).toBe(true);
  });

  it('gives the graphic Medium no time base at all', () => {
    const { instant, quick, considered, easing } = MEDIA_DEFINITIONS.graphic.motion;
    expect([instant, quick, considered]).toEqual([0, 0, 0]);
    expect(easing).toBe('none');
  });
});

describe('the control-height scale (ADR 0011)', () => {
  it('rises step by step on every Medium', () => {
    for (const medium of MEDIA) {
      const steps = CONTROL_SIZES.map((size) => MEDIA_DEFINITIONS[medium].control[size]);
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i].height, `${medium} ${CONTROL_SIZES[i]}`).toBeGreaterThan(steps[i - 1].height);
        expect(steps[i].size, `${medium} ${CONTROL_SIZES[i]}`).toBeGreaterThanOrEqual(steps[i - 1].size);
      }
    }
  });

  it("fits each step's line and glyph inside its height", () => {
    // The height is the border box, so a line box taller than what the edges
    // leave would push the control past its step and off the row's centre line.
    for (const medium of MEDIA) {
      const def = MEDIA_DEFINITIONS[medium];
      const rem = def.unit === 'rem' ? 16 : 1;
      for (const size of CONTROL_SIZES) for (const density of READER_DENSITIES) {
        // A density changes a step's space and keeps its type.
        // The reader's text size adds to the type and never to the space, so there has to be room for the largest.
        const own = def.control[size];
        const boost = def.unit === 'rem' ? Math.max(...Object.values(READER_TEXT_BOOST)) : 0;
        const step = { size: own.size + boost, leading: own.leading + boost, glyph: own.glyph + boost, height: def.control[stepAtDensity(size, density)].height };
        expect(step.leading * rem + 2 * def.borderWidth.edge, `${medium} ${size}`).toBeLessThanOrEqual(step.height * rem);
        expect(step.leading, `${medium} ${size}: leading below its font size`).toBeGreaterThanOrEqual(step.size);
        expect(step.glyph * rem, `${medium} ${size}: glyph taller than the inner box`).toBeLessThanOrEqual(
          step.height * rem - 2 * def.borderWidth.edge,
        );
      }
    }
  });

  it("takes each step's gap from its Medium's own spacing scale, rising with the step (ADR 0012)", () => {
    for (const medium of MEDIA) {
      const def = MEDIA_DEFINITIONS[medium];
      const gaps = CONTROL_SIZES.map((size) => def.control[size].gap);
      for (const [i, gap] of gaps.entries()) {
        expect(def.spacing, `${medium} ${CONTROL_SIZES[i]}`).toContain(gap);
        if (i > 0) expect(gap, `${medium} ${CONTROL_SIZES[i]}`).toBeGreaterThan(gaps[i - 1]);
      }
    }
  });

  it('moves one step with the density, stops at the ends, and never puts a step past the next one', () => {
    expect(CONTROL_SIZES.map((size) => stepAtDensity(size, 'compact'))).toEqual(['xs', 'xs', 'sm', 'md']);
    expect(CONTROL_SIZES.map((size) => stepAtDensity(size, 'standard'))).toEqual([...CONTROL_SIZES]);
    expect(CONTROL_SIZES.map((size) => stepAtDensity(size, 'roomy'))).toEqual(['sm', 'md', 'lg', 'lg']);
  });

  it('puts every web height on the 4px grid', () => {
    for (const size of CONTROL_SIZES) {
      expect((MEDIA_DEFINITIONS.web.control[size].height * 16) % 4, size).toBe(0);
    }
  });
});
