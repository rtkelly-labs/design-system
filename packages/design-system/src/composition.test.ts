import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeAll, describe, expect, it } from 'vitest';

import { composition } from '../scripts/eslint-composition-rule.mjs';
import known from '../tests/composition/known.json';
import verdicts from '../tests/composition/verdicts.json';
import { DRAWN, LEFT_OUT, NOT_YET } from '../tests/composition/enrolment';
import { KEPT, RULES, RULE_IDS, settle } from '../tests/composition/rules';
import { PARTS, PART_NAMES, type Scene } from '../tests/composition/vocabulary';
import { describe as line, placed, shrink, walk } from '../tests/composition/walk';
import { analyse } from './slots/exports';

/**
 * The half of the composition walk that needs no browser: that a seed is a walk, that a repair
 * repairs, that every component is in it or accounted for, and that the lint rule reads JSX as the
 * scenes the rules were tried on. What a scene looks like is `pnpm test:compose`.
 */

const walks = Array.from({ length: 150 }, (_, seed) => walk(seed, 24));
const scenes = walks.map((steps) => steps.at(-1)!.scene);

describe('the walk', () => {
  it('is the same walk for the same seed, and another for another', () => {
    expect(walk(17, 24)).toEqual(walk(17, 24));
    expect(walk(17, 24)).not.toEqual(walk(18, 24));
  });

  it('puts each part only where its container takes it', () => {
    for (const scene of scenes) {
      for (const { node, parent, slot } of placed(scene.root)) if (parent) expect(PARTS[parent.part].slots![slot]).toContain(PARTS[node.part].kind);
    }
  });

  it('reaches every part', () => {
    const met = new Set(scenes.flatMap((scene) => placed(scene.root).map(({ node }) => node.part)));
    expect(PART_NAMES.filter((name) => !met.has(name))).toEqual([]);
  });

  it('shrinks to what a finding needs', async () => {
    const has = (scene: Scene) => placed(scene.root).some(({ node, parent }) => node.part === 'stat-card' && parent?.part === 'card');
    const scene = walks.flat().map((step) => step.scene).find(has)!;
    const small = await shrink(scene, (scene) => Promise.resolve(has(scene)));
    expect(line(small.root)).toBe('card > [stat-card]');
  });
});

describe('the rules', () => {
  it.each(RULE_IDS)('%s is not broken where it has been repaired', (id) => {
    const broken = scenes.filter((scene) => RULES[id].breaks(scene).length > 0);
    for (const scene of broken) {
      const next = structuredClone(scene);
      for (const site of RULES[id].breaks(next)) RULES[id].repair(next, site);
      expect(RULES[id].breaks(next), line(scene.root)).toEqual([]);
    }
  });

  it('can all be kept at once', () => {
    for (const scene of scenes) {
      const kept = settle(scene);
      expect(KEPT.filter((id) => RULES[id].breaks(kept).length > 0), line(kept.root)).toEqual([]);
    }
  });

  it('have a verdict each', () => { expect(Object.keys(verdicts)).toEqual(RULE_IDS); });

  it('are enforced only when a trial earned it or an ADR had decided it', () => {
    const enforced = RULE_IDS.filter((id) => RULES[id].guard === 'lint' && !RULES[id].from.startsWith('ADR'));
    expect(enforced.filter((id) => !['holds', 'default'].includes(verdicts[id].verdict)), 'a trial no longer supports it: change its guard').toEqual([]);
    expect(RULE_IDS.filter((id) => verdicts[id].verdict === 'idle'), 'nothing it forbids is a defect any more: retire it').toEqual([]);
  });
});

describe('a size container', () => {
  // It never takes its width from its words, so where nothing gives it one it collapses to its padding.
  // The three here did, and a rule kept them off a line of controls until they were given this.
  it('has a width to fall back on', () => {
    const source = (component: string) => {
      for (const dir of ['', 'review/', 'docs/']) {
        try { return readFileSync(path.join(import.meta.dirname, 'components', `${dir}${component}.tsx`), 'utf8'); } catch { /* the next one */ }
      }
      return '';
    };
    const containers = Object.keys(DRAWN).filter((component) => /['" ]@container['" ]/.test(source(component)));
    expect(containers).toEqual(expect.arrayContaining(['StatCard', 'MetadataGrid', 'Pagination']));
    expect(containers.filter((component) => !/@container [^'"]*\[contain-intrinsic-inline-size:/.test(source(component)))).toEqual([]);
  });
});

describe('enrolment', () => {
  let components: string[];
  beforeAll(async () => { components = (await analyse()).byClass.component; }, 30_000);

  it('accounts for every component once', () => {
    const accounted = [...Object.keys(DRAWN), ...Object.keys(LEFT_OUT), ...NOT_YET];
    expect(accounted.filter((name, at) => accounted.indexOf(name) !== at), 'named twice').toEqual([]);
    expect(components.filter((name) => !accounted.includes(name)), 'add it to the vocabulary, or say why not in enrolment.ts').toEqual([]);
    expect(accounted.filter((name) => !components.includes(name)), 'no longer exported').toEqual([]);
  });

  it('only lets NOT_YET get shorter', () => { expect(NOT_YET.length).toBeLessThanOrEqual(84); });

  it('pins only scenes the vocabulary can still draw', () => {
    for (const { scene } of known as unknown as { scene: Scene }[]) for (const { node } of placed(scene.root)) expect(PART_NAMES).toContain(node.part);
  });
});

describe('the lint rule', () => {
  const linter = new Linter();
  const lint = (jsx: string, imports = '') => linter.verify(`${imports} const A = () => ${jsx};`, [{
    files: ['**/*.tsx'],
    languageOptions: { parser: tseslint.parser as Linter.Parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { ds: { rules: { composition } } },
    rules: { 'ds/composition': 'error' },
  }], 'a.tsx').map(({ message }) => /\(([a-z-]+)\)$/.exec(message)?.[1] ?? message);

  it.each([
    ['<Panel><Card>{runs.map((run) => <EmptyState key={run} title={run} />)}</Card></Panel>', 'one-frame'],
    ['<Inline><Button size="lg">Add</Button><Button>Go</Button></Inline>', 'one-step-a-line'],
    ['<Inline><Input aria-label="Filter" /><Button>Go</Button></Inline>', 'a-field-on-a-line-has-a-width'],
    ['<Inline><div className="w-56"><Input label="Title" /></div><Button>Go</Button></Inline>', 'no-label-above-on-a-line'],
    ['<Card><EmptyState title="No runs" /></Card>', 'one-frame'],
    // In either branch, and once when it is in both.
    ['<Inline>{busy ? <Button>Stop</Button> : <Input aria-label="Filter" />}<Tag>on</Tag></Inline>', 'a-field-on-a-line-has-a-width'],
    ['<Inline><Button size="lg">Add</Button>{busy ? <Button>Stop</Button> : late ? <Button size="sm">Skip</Button> : null}</Inline>', 'one-step-a-line'],
    ['<Inline><Button size="icon-lg" aria-label="Settings" /><Button size="sm">Add</Button></Inline>', 'one-step-a-line'],
    ['<Stack><Stack><p>A</p><p>B</p></Stack><p>C</p></Stack>', 'a-group-is-tighter'],
    ['<Inline wrap={false}><span>Updated by the nightly run</span><Badge>new</Badge></Inline>', 'a-line-may-wrap'],
    ['<Inline wrap={false}><Button size="icon" aria-label="Back" /><Button size="sm">Save</Button></Inline>', 'a-line-may-wrap'],
    ...['hidden md:inline', 'hidden md:flow-root', 'hidden md:inline!', 'sr-only focus:not-sr-only'].map((classes) => [`<Inline wrap={false}><CheckIcon /><span className="${classes}">Updated by the nightly run</span></Inline>`, 'a-line-may-wrap']),
    ['<Inline wrap={false}><span><CheckIcon />Updated by the nightly run</span><Button size="icon" aria-label="Back" /></Inline>', 'a-line-may-wrap'],
    ['<Button>Request another review from the platform team</Button>', 'a-button-is-short'],
    ['<Button><>Request another review from <b>the platform team</b></></Button>', 'a-button-is-short'],
    ['<Button><CheckIcon /><span>Request another review from <b>the platform team</b></span></Button>', 'a-button-is-short'],
  ])('reports %s', (jsx, id) => { expect(lint(jsx)).toEqual([id]); });

  it.each([
    '<Inline><StatCard title="Sent" value={1} /><Button>Go</Button></Inline>',
    '<Inline controlSize="sm"><div className="w-56"><Input aria-label="Filter" /></div><Button>Go</Button></Inline>',
    '<Card><EmptyState className="border-0" title="No runs" /></Card>',
    // Never on screen together.
    '<Inline>{busy ? <Button size="sm">Stop</Button> : <Button size="lg">Go</Button>}</Inline>',
    '<Inline>{a ? <Button size="sm">A</Button> : b ? <Button size="lg">B</Button> : <Button>C</Button>}</Inline>',
    // One step, named two ways.
    '<Inline><Button size="sm">Add</Button><Button size="icon" aria-label="Settings" /></Inline>',
    // Only a run would tell, so nothing is said.
    '<Inline><Button size={size}>Add</Button><Button {...rest}>Go</Button></Inline>',
    '<Stack gap="lg"><Stack gap="sm"><p>A</p><p>B</p></Stack><p>C</p></Stack>',
    '<Button>Read the install guide</Button>',
    '<Button>{label}</Button>',
    // None of these is drawn.
    '<Button>Save<span className="sr-only"> the changes to the release notes</span></Button>',
    '<Button>Read the install guide{false}{null}</Button>',
    // No words, so nothing that a second line would help.
    '<Inline wrap={false}><Button size="icon" aria-label="Previous" /><Button size="icon" aria-label="Next" /></Inline>',
    '<Inline wrap={false}><CheckIcon /><span className="dot" /><Spinner /></Inline>',
    '<Inline wrap={false}><CheckIcon /><span className="sr-only">Status</span></Inline>',
    '<Inline wrap={false}><CheckIcon /><span className="hidden">Status</span></Inline>',
    '<Inline wrap={false}><span><Button size="icon-lg" aria-label="Previous" /></span><Button size="icon-lg" aria-label="Next" /></Inline>',
  ])('leaves %s', (jsx) => { expect(lint(jsx)).toEqual([]); });

  it('knows a component of the same name from somewhere else', () => {
    const jsx = '<Toolbar><Input aria-label="Filter" /><Button>Go</Button></Toolbar>';
    expect(lint(jsx, "import { Button, Input, Toolbar } from '@rtkelly-labs/design-system';")).toEqual(['a-field-on-a-line-has-a-width']);
    expect(lint(jsx, "import { Button, Input } from '@rtkelly-labs/design-system'; import { Toolbar } from './OpsCommon';")).toEqual([]);
  });
});
