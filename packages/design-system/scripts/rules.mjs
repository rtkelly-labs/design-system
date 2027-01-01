#!/usr/bin/env node
/**
 * Print what the design intends, with the rules that hold each part of it, read from the code that holds them.
 *
 * It ends with the intents no rule can hold, which are the ones to read in `DESIGN.md` and to judge by eye.
 *
 *   node scripts/rules.mjs
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../tests/composition/rules.ts';
import { FORM_RULES } from '../src/lib/formRules.ts';
import { INTENTS, citeIntent } from '../src/lib/intents.ts';
import { OVERRIDE_RULES } from '../src/lib/overrideRules.ts';
import { TOKEN_RULES } from '../src/lib/tokenRules.ts';
import { ROLE_ONLY_RULES, TYPE_RULES } from '../src/lib/typeRules.ts';
import { designHeadings } from './design-headings.mjs';
import { onceAPage } from './eslint-once-rule.mjs';

const published = (rules, by) => rules.map(({ id, intent, label, fix }) => ({ id, intent, says: `${label}. ${fix}`, by }));
const rules = [
  ...published([...TOKEN_RULES, ...TYPE_RULES, ...FORM_RULES, ...OVERRIDE_RULES], 'ds-lint'),
  ...published(ROLE_ONLY_RULES, 'ds-lint --roles-only'),
  ...Object.entries(RULES).map(([id, { intent, says, guard }]) => ({ id, intent, says, by: guard === 'lint' ? 'eslint' : 'not enforced: usually right' })),
  { id: 'once-a-page', intent: 'budget', says: onceAPage.meta.docs.description, by: 'eslint' },
];

for (const intent of Object.keys(INTENTS)) {
  console.log(`\n${citeIntent(intent)}`);
  for (const rule of rules.filter((one) => one.intent === intent)) console.log(`  ${rule.id}  [${rule.by}]\n      ${rule.says}`);
}

/** Measured by a gate, and not by a rule over the source. */
const GATES = { 'Contrast is arithmetic, and it is a gate': 'pnpm check:contrast' };
/** One is said in full by §3, and one is for whoever is starting. */
const REPEATED = ['Colour is a job', 'If you are an agent building something on this brand'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const held = new Set(Object.values(INTENTS).map((one) => one.says));
console.log('\nNo rule here holds these. Read them in DESIGN.md, and look.');
for (const { says, section, divided } of designHeadings(readFileSync(path.join(root, 'DESIGN.md'), 'utf8'))) {
  // A divided section is said by its parts.
  if (divided || held.has(says) || REPEATED.includes(says)) continue;
  console.log(`  §${section}  ${says}${GATES[says] ? `  [measured by ${GATES[says]}]` : ''}`);
}
