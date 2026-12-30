import { describe, expect, it } from 'vitest';
import { fingerprint, previewProblems, stamp, summaryProblem } from './previews.mjs';

const CODE = `export function Badge() { return <b className="p-1">New</b>; }`;

describe('fingerprint', () => {
  it('ignores comments and formatting', () => {
    const tidy = '/** A badge. */\nexport function Badge() {\n  // why\n  return <b className="p-1">\n    {/* a note */}\n    New\n  </b>;\n}\n';
    expect(fingerprint(tidy)).toBe(fingerprint(CODE));
  });

  it.each([
    ['a class', CODE.replace('p-1', 'p-2')],
    ['a word', CODE.replace('New', 'Old')],
    ['an element', CODE.replaceAll('b>', 'i>').replace('<b ', '<i ')],
  ])('changes with %s', (_, changed) => {
    expect(fingerprint(changed)).not.toBe(fingerprint(CODE));
  });
});

describe('summaryProblem', () => {
  it.each([
    ['', /no summary/],
    ['A {@link Drawer} from the left.', /markup/],
    ['A badge', /not a sentence/],
    [`${'a'.repeat(120)}.`, /121 characters/],
  ])('refuses %j', (summary, problem) => {
    expect(summaryProblem(summary)).toMatch(problem);
  });

  it('accepts a short sentence', () => {
    expect(summaryProblem('A short status marker.')).toBeNull();
  });
});

describe('stamp', () => {
  it('writes the reviewed line and nothing else', () => {
    const source = `export const preview: Preview = {\n  reviewed: '',\n  entries: {},\n};\n`;
    expect(stamp(source, 'abc')).toBe(source.replace(`''`, `'abc'`));
    expect(stamp('export const preview = {};', 'abc')).toBeNull();
  });
});

describe('previewProblems', () => {
  const file = 'src/components/Badge.preview.ts';
  const subject = 'src/components/Badge.tsx';
  const entries = { Badge: { summary: 'A short status marker.', drawing: { box: 'M0 0h1' } } };
  const state = (over = {}) => ({
    components: [subject],
    exempt: {},
    catalogued: ['Badge'],
    known: ['Badge'],
    previews: [{ file, subject, code: CODE, preview: { reviewed: fingerprint(CODE), entries } }],
    ...over,
  });
  const messages = (over) => previewProblems(state(over)).map((p) => `${p.file} ${p.message}`);
  const preview = (over) => ({ previews: [{ ...state().previews[0], ...over }] });

  it('passes a reviewed preview', () => {
    expect(messages()).toEqual([]);
  });

  it('asks for another look when the component has changed', () => {
    const [message, ...rest] = messages(preview({ code: CODE.replace('p-1', 'p-2') }));
    expect(rest).toEqual([]);
    expect(message).toContain('older code');
    expect(message).toContain('pnpm previews:reviewed Badge');
  });

  it('requires a preview beside every component that is not exempt', () => {
    const components = [subject, 'src/components/Tag.tsx'];
    expect(messages({ components })).toEqual([expect.stringContaining('Tag.preview.ts')]);
    expect(messages({ components, exempt: { 'src/components/Tag.tsx': 'why' } })).toEqual([]);
  });

  it('refuses an exemption that is no longer needed', () => {
    expect(messages({ exempt: { [subject]: 'why' } })).toEqual([expect.stringContaining('and has one')]);
    expect(messages({ exempt: { 'src/components/Gone.tsx': 'why' } })).toEqual([expect.stringContaining('does not exist')]);
  });

  it('requires every catalogue entry to be described once, by its own name', () => {
    expect(messages({ catalogued: ['Badge', 'Icons'], known: ['Badge', 'Icons'] })).toEqual([expect.stringContaining('Icons is in the catalogue')]);
    expect(messages({ previews: [...state().previews, { ...state().previews[0], file: 'src/b.preview.ts' }] })).toEqual([expect.stringContaining('so does')]);
    expect(messages({ catalogued: [], known: [] })).toEqual([expect.stringContaining('no story has that title')]);
  });

  it('refuses a preview beside nothing', () => {
    expect(messages({ components: [], catalogued: [], ...preview({ subject: null }) })).toEqual([expect.stringContaining('beside no component')]);
  });
});
