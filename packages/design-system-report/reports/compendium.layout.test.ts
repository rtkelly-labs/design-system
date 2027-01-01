import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../../design-system/src/stories/tour';
import { BODY_MM, FRONT_SHEETS, GAP_MM, paginate, type Packable } from './compendium.layout';
import { TOUR_SHEETS } from './compendium.tour';

const plate = (component: string, group: string, height: number): Packable => ({ key: component, component, group, height });
const sheetCost = (s: Packable[]) => s.reduce((n, p) => n + p.height, 0) + GAP_MM * (s.length - 1);

describe('compendium pagination', () => {
  const plates = [
    plate('A', 'g1', 110),
    plate('B', 'g1', 150),
    plate('C', 'g1', 130),
    plate('D', 'g1', 40),
    plate('E', 'g2', 60),
    plate('F', 'g2', 236),
    plate('G', 'g3', 90),
  ];

  it('places every plate once and never exceeds the sheet body', () => {
    const { sheets, pageOf } = paginate(plates);
    expect(sheets.flat().map((p) => p.component).sort()).toEqual(plates.map((p) => p.component).sort());
    for (const s of sheets) expect(sheetCost(s)).toBeLessThanOrEqual(BODY_MM);
    expect(pageOf.size).toBe(plates.length);
  });

  it('keeps each group together: a group may start where the last one ended, and never reaches further back', () => {
    const { sheets } = paginate(plates);
    const order = sheets.flat().map((p) => p.group);
    expect([...new Set(order)]).toEqual(['g1', 'g2', 'g3']);
    expect(order).toEqual([...order].sort());
    // g3's plate is small enough for g1's first sheet, and must not go there.
    const small = paginate([plate('a', 'g1', 150), plate('b', 'g1', 200), plate('c', 'g2', 240), plate('d', 'g3', 60)]);
    expect(small.pageOf.get('d')).toBeGreaterThan(small.pageOf.get('c')!);
  });

  it('backfills sheets inside a group, and is deterministic', () => {
    const a = paginate(plates);
    expect(paginate(plates).pageOf).toEqual(a.pageOf);
    // Tallest first: B (150) and C (130) do not fit together, and A (110) goes back beside C.
    expect(a.pageOf.get('A')).toBe(a.pageOf.get('C'));
    expect(a.pageOf.get('D')).toBe(a.pageOf.get('B'));
  });

  it('keeps the rungs of a split plate on one sheet when the pair fits', () => {
    const split = [
      { key: 'S#sketch', component: 'S', group: 'g', height: 100 },
      { key: 'S#slate', component: 'S', group: 'g', height: 100, continuation: true },
      plate('T', 'g', 130),
      plate('U', 'g', 100),
    ];
    const { pageOf } = paginate(split);
    expect(pageOf.get('S#slate')).toBe(pageOf.get('S#sketch'));
    // Too tall as a pair: the two blocks go to separate sheets rather than overflowing one.
    const tall = paginate([
      { key: 'V#sketch', component: 'V', group: 'g', height: 150 },
      { key: 'V#slate', component: 'V', group: 'g', height: 150, continuation: true },
    ]);
    expect(tall.sheets.length).toBe(2);
  });

  it('fills sheets better than registry-order first-fit would', () => {
    const { sheets } = paginate([plate('a', 'g', 130), plate('b', 'g', 130), plate('c', 'g', 100), plate('d', 'g', 100)]);
    expect(sheets.length).toBe(2);
  });

  it('puts the contents, the tour, the typefaces and the printing first, the plates next and the index last', () => {
    const { contents, sheets, index, pageOf, total } = paginate(plates);
    expect(Math.min(...pageOf.values())).toBe(FRONT_SHEETS + 1);
    expect(total).toBe(FRONT_SHEETS + sheets.length + index.length);
    expect(contents.map((c) => c.group)).toEqual(['g1', 'g2', 'g3']);
    for (const c of contents) expect(c.page).toBe(Math.min(...c.plates.map((p) => pageOf.get(p.key)!)));
    expect(contents.flatMap((c) => c.plates.map((p) => p.component)).sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });

  it('lists every plate once in the index, from A to Z whatever its case, under its letter', () => {
    const { index } = paginate([plate('Tabs', 'g', 10), plate('TLDR', 'g', 10), plate('Tag', 'g', 10), { ...plate('Card', 'g', 10), key: 'Card#sketch' }, { ...plate('Card', 'g', 10), key: 'Card#slate', continuation: true }]);
    expect(index.flat().map((r) => (r.kind === 'letter' ? `[${r.letter}]` : r.plate.component))).toEqual(['[C]', 'Card', '[T]', 'Tabs', 'Tag', 'TLDR']);
  });

  it('puts every printable tour chapter on one sheet, in the tour\'s order', () => {
    expect(TOUR_SHEETS.flat()).toEqual(CHAPTERS.filter((c) => !('print' in c)).map((c) => c.id));
  });
});
