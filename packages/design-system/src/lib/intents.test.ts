import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { designHeadings } from '../../scripts/design-headings.mjs';
import { RULES } from '../../tests/composition/rules';
import { FORM_RULES } from './formRules';
import { INTENTS, citeIntent, type RuleIntent } from './intents';
import { OVERRIDE_RULES } from './overrideRules';
import { TOKEN_RULES } from './tokenRules';
import { ROLE_ONLY_RULES, TYPE_RULES } from './typeRules';

const headings = designHeadings(readFileSync(path.resolve(import.meta.dirname, '../../../../DESIGN.md'), 'utf8'));
const used = new Set<RuleIntent>([...TOKEN_RULES, ...TYPE_RULES, ...ROLE_ONLY_RULES, ...FORM_RULES, ...OVERRIDE_RULES, ...Object.values(RULES)].map((rule) => rule.intent));

describe('intents', () => {
  it.each(Object.entries(INTENTS))('%s is a heading of DESIGN.md, in the section it names', (_, { says, section }) => {
    expect(headings).toContainEqual(expect.objectContaining({ says, section }));
  });

  // `budget` is held by `scripts/eslint-once-rule.mjs`, which has one rule and no table.
  it.each(Object.keys(INTENTS).filter((id) => id !== 'budget') as RuleIntent[])('%s has a rule', (id) => {
    expect(used).toContain(id);
  });

  it('is cited by its heading and its section', () => {
    expect(citeIntent('edges')).toBe('Edges are drawn (DESIGN.md §1)');
  });
});
