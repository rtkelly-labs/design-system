import { readFileSync } from 'node:fs';
import { describe as suite, expect, it } from 'vitest';
import { describe, file, group, issueBody, knownAs, named, nights, pick, readTrace, report, RULES, VIEWS, write } from './exploration-report.mjs';

const state = (index, ms, action, violations = []) => ({ index, metadata: { timestamp: 1_000_000 + ms * 1000, action, violations } });
const key = (code) => ({ PressKey: { code } });
const broke = (name, snapshots) => ({ name, violation: { Always: { violation: { False: { condition: '', snapshots } } } } });
const found = (over = {}) => ({
  rule: 'focusComesBack', component: 'Components/Overlays/Menu', story: 'menu--actions', as: 'ltr', source: 'src/components/Menu.tsx',
  stories: 'src/stories/Menu.stories.tsx', again: 2, tries: 2, actions: 9, seen: { lost: { from: 'button Actions' } }, steps: [{ at: 0, until: 0, text: 'Press Tab' }], ...over,
});
const run = (over = {}) => ({ story: 'menu--actions', as: 'ltr', component: 'Components/Overlays/Menu', code: 2, actions: 9, ...over });

suite('reading a trace', () => {
  it('says an action as an instruction', () => {
    expect(describe({ PressKey: { code: 9, shift: true } })).toBe('Press Shift+Tab');
    expect(describe({ Click: { fingerprint: { role: 'menuitem', tag: 'div', text_content: 'Rename' }, point: { x: 160, y: 123.8 } } })).toBe('Click menuitem "Rename" at 160, 124');
    expect(describe({ TypeText: { text: 'São' } })).toBe('Type "São"');
    expect(describe('Wait')).toBe('Wait');
  });

  it('says what the page was like for a rule that only ran out of time', () => {
    const last = state(1, 1000, 'Wait', [{ name: 'focusComesBack', violation: { Always: { violation: { Eventually: { reason: 'timeout' } } } } }]);
    last.metadata.snapshots = [{ name: 'lost', value: { from: 'button Actions' } }, { name: 'did', value: 'Wait' }];
    expect(readTrace([state(0, 0, null), last])[0].seen).toEqual({ lost: { from: 'button Actions' } });
  });

  it('says when focus and the popups did what they did, for a rule about them', () => {
    const at = (ms, what) => ({ at: 1000 + ms, what });
    const last = (rule) => {
      const one = state(1, 9000, 'Wait', [broke(rule, [])]);
      one.metadata.snapshots = [{ name: 'timeline', value: [at(100, 'Long ago'), at(8868, 'dialog "Menu" is taken off the page, with focus on the page')] }];
      return readTrace([state(0, 0, null), one])[0];
    };
    expect(last('focusComesBack').timeline).toEqual([{ before: 132, what: 'dialog "Menu" is taken off the page, with focus on the page' }]);
    expect(last('pageIsNotWider').timeline).toEqual([]);
  });

  it('keeps what the rule read and every step up to it, with waits as one', () => {
    const [one, ...rest] = readTrace([state(0, 0, null), state(1, 10, key(36)), state(2, 20, 'Wait'), state(3, 900, 'Wait', [broke('focusComesBack', [{ name: 'lost', value: { for: 1000 } }])])]);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ rule: 'focusComesBack', at: 900, actions: 3, seen: { lost: { for: 1000 } } });
    expect(one.steps).toEqual([{ at: 10, until: 10, text: 'Press Home' }, { at: 20, until: 900, text: 'Wait' }]);
  });
});

suite('what is explored', () => {
  const entries = ['a', 'b', 'c'].map((name) => ({ type: 'story', title: 'Menu', id: `menu--${name}` }));
  const all = [...entries, { type: 'story', title: 'Menu', id: 'menu--driven', tags: ['play-fn'] }, { type: 'docs', title: 'Menu', id: 'menu--docs' }, { type: 'story', title: 'Tag', id: 'tag--a' }];
  const ids = (turn) => pick(all, ['ltr', 'phone'], turn).map(({ story, as }) => `${story} ${as}`);

  it('is a story of each component in each view, and another the next night', () => {
    expect(ids(0)).toEqual(['menu--a ltr', 'menu--b phone', 'tag--a ltr', 'tag--a phone']);
    expect(ids(1)).toEqual(['menu--b ltr', 'menu--c phone', 'tag--a ltr', 'tag--a phone']);
  });

  it('comes to every story in every view', () => {
    const met = new Set([0, 1, 2].flatMap(ids));
    for (const { id } of entries) for (const as of ['ltr', 'phone']) expect(met).toContain(`${id} ${as}`);
  });

  it('is every story of one area a night, a large one over several and small ones together', () => {
    const of = (title, count) => Array.from({ length: count }, (_, index) => ({ type: 'story', title, id: `${title}--${index}` }));
    const all = [...of('Blog/Post', 2), ...of('Showcase/Home', 2), ...of('Components/Data/List', 6), ...of('Components/Data/Table', 6), ...of('Components/Overlays/Menu', 7), { type: 'story', title: 'Blog/Post', id: 'played', tags: ['play-fn'] }];
    const cycle = nights(all, 8);
    expect(cycle.map(({ name, stories }) => `${name}: ${stories.length}`)).toEqual(['Components/Overlays: 7', 'Components/Data, part 1: 6', 'Components/Data, part 2 and Blog: 8', 'Showcase: 2']);
    expect(new Set(cycle.flatMap(({ stories }) => stories.map(({ id }) => id)))).toEqual(new Set(all.filter(({ id }) => id !== 'played').map(({ id }) => id)));
  });

  it('can be one component, without those whose names begin with its name', () => {
    const all = ['Components/Actions & Forms/Button', 'Components/Actions & Forms/ButtonGroup', 'Components/Overlays/Menu'].map((title) => ({ type: 'story', title, id: title }));
    const titles = (name) => named(all, name).map(({ title }) => title.split('/').at(-1));
    expect(titles('button')).toEqual(['Button']);
    expect(titles('Overlays')).toEqual(['Menu']);
    expect(titles('butt')).toEqual(['Button', 'ButtonGroup']);
    expect(titles('nothing')).toEqual([]);
  });

  it('asks Storybook only for what its toolbar can do', () => {
    const preview = readFileSync('.storybook/preview.ts', 'utf8');
    for (const view of ['sketch', 'reader']) expect(preview).toMatch(new RegExp(`^ {4}${VIEWS[view].globals.split(':')[0]}: \\{`, 'm'));
  });
});

suite('a finding', () => {
  it('is one for a rule and a component, told by the shortest walk that came back', () => {
    const findings = group([found({ as: 'phone', again: 0, actions: 2 }), found({ actions: 40 }), found({ story: 'menu--open', actions: 12 }), found({ component: 'Components/Overlays/Drawer' })]);
    expect(findings).toHaveLength(2);
    const menu = findings.find(({ component }) => component.endsWith('Menu'));
    expect(menu).toMatchObject({ story: 'menu--open', actions: 12 });
    expect(menu.met.map(({ as }) => as)).toEqual(['ltr', 'ltr', 'phone']);
  });

  it('says what broke, where, how, and how to see it again', () => {
    const [finding] = group([found({ as: 'rtl' })]);
    const text = write(finding, { commit: 'abc1234' });
    for (const part of ['src/components/Menu.tsx', 'button Actions', '1. Press Tab', '--as rtl', 'direction:rtl', 'abc1234']) expect(text).toContain(part);
  });

  it('has a timeline where there is one', () => {
    expect(write(group([found({ timeline: [{ before: 132, what: 'Focus on button "Close"' }] })])[0])).toContain('  -132  Focus on button "Close"');
    expect(write(group([found()])[0])).not.toContain('What focus and the popups did');
  });

  it('is seen again for as long as it was looked for, in the area the report names', () => {
    const findings = group([found({ seconds: 60 })]);
    expect(report({ findings, runs: [run()], area: { name: 'Components/Overlays', stories: [run().story] } })).toMatch(/\*\*Components\/Overlays\*\*, every story in each of these views: left to right\.[^]*--as ltr --seconds 60/);
    expect(report({ findings, runs: [run()] })).not.toContain('every story');
  });

  it('comes with no claim to more of the area than was walked', () => {
    const area = { name: 'Components/Overlays', stories: ['a', 'b'] };
    const walked = (story, as, error) => run({ story, as, error });
    const said = (runs) => report({ findings: [], runs, area }).split('\n')[2];
    expect(said([walked('a', 'ltr'), walked('b', 'ltr'), walked('a', 'phone'), walked('other', 'phone')])).toBe('**Components/Overlays**, every story in each of these views: left to right; some of its stories in: phone width (1 of 2).');
    expect(said([walked('a', 'ltr'), walked('b', 'ltr', 'it did not start')])).toBe('**Components/Overlays**, some of its stories in: left to right (1 of 2).');
    expect(said([walked('other', 'phone')])).toBe('**Components/Overlays**, none of its stories.');
  });

  it('does not claim to have come back when it could not be explored again', () => {
    expect(write(group([found({ again: 0, tries: 0 })])[0])).toContain('Not known');
    expect(write(group([found({ again: 0, tries: 1 })])[0])).toContain('not again');
  });

  it('mentions nobody, whatever the page said', () => {
    expect(write(group([found({ seen: { text: 'ask @someone' } })])[0])).not.toContain('@someone');
  });

  it('is known by rule and component, or by one story alone', () => {
    const [finding] = group([found()]);
    const entry = { rule: 'focusComesBack', component: 'Components/Overlays/Menu', why: 'on purpose' };
    expect(knownAs(finding, [entry])).toBe('on purpose');
    expect(knownAs(finding, [{ ...entry, story: 'menu--other' }])).toBeNull();
    expect(knownAs(finding, [{ ...entry, rule: 'tabMovesOn' }])).toBeNull();
  });
});

suite('the report', () => {
  it('separates what is new, what is known and what could not run', () => {
    const findings = group([found(), found({ rule: 'pageIsNotWider' })]);
    const text = report({ findings, runs: [run(), run({ code: 0 }), run({ code: 1, error: 'no browser' })], known: [{ rule: 'pageIsNotWider', component: 'Components/Overlays/Menu', why: 'a wide table' }] });
    expect(text).toContain('1 met nothing, 1 broke a rule, 1 could not run');
    expect(text).toContain('## Menu: focus is lost');
    expect(text).not.toContain('## Menu: the page scrolls');
    expect(text).toContain('a wide table');
    expect(text).toContain('no browser');
  });
});

suite('an issue for each finding', () => {
  const [finding] = group([found()]);
  const with_ = (over) => [{ number: 7, body: issueBody(finding, {}), state: 'open', ...over }];
  const does = (issues, findings = [finding], known = []) => file({ findings, known, issues }).steps.map((step) => step.do);

  it('is opened once, and reopened if it was closed as done', () => {
    expect(does([])).toEqual(['open']);
    expect(does(with_())).toEqual([]);
    expect(does(with_({ state: 'closed', state_reason: 'completed' }))).toEqual(['reopen']);
    expect(does(with_({ state: 'closed', state_reason: 'not_planned' }))).toEqual([]);
  });

  it('is not opened for what was met once, or is known', () => {
    expect(does([], group([found({ again: 0 })]))).toEqual([]);
    expect(does([], [finding], [{ rule: finding.rule, component: finding.component, why: 'x' }])).toEqual([]);
  });

  it('stops at so many a night, and says how many wait', () => {
    const many = group(Array.from({ length: 5 }, (_, index) => found({ component: `C/${index}` })));
    expect(file({ findings: many, known: [], issues: [], most: 2 })).toMatchObject({ steps: [{ do: 'open' }, { do: 'open' }], held: 3 });
  });
});

suite('known.json and the rules', () => {
  const read = (name) => readFileSync(`tests/exploration/${name}`, 'utf8');

  it('gives a reason for everything it accepts', () => {
    for (const entry of JSON.parse(read('known.json'))) expect(entry).toMatchObject({ rule: expect.any(String), component: expect.any(String), why: expect.stringMatching(/\S{2}/) });
  });

  it('has a sentence for every rule that holds on any page', () => {
    const rules = [...`${read('page.ts')}${read('focus.ts')}`.matchAll(/^export const (\w+) = (?:always|soon)/gm)].map(([, name]) => name);
    expect(rules.length).toBeGreaterThan(8);
    expect(rules.filter((rule) => !RULES[rule])).toEqual([]);
  });
});
