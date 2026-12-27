/**
 * Does every component meet the contract?
 *
 * There was no stated contract for what a component in this package *is*, and
 * the result was measurable: **1 of 43 forwards a ref**, 29 compose classes with
 * `recipe()`, 18 spread unrecognised props. None of those is a bug in any one
 * component. Together they are why a consumer can render this package and cannot
 * compose with it.
 *
 * Clause 1 is the one that blocks work rather than merely being untidy. Base UI
 * composition is built on refs — `render` and `useRender` merge props **and a
 * ref** onto the element you supply — so `<Tooltip.Trigger render={<Button />} />`
 * cannot work until `Button` forwards one. #162 through #166 all wait on it.
 *
 * ## A ratchet, per clause
 *
 * Every budget is the count on the day this landed, and CI fails only if one
 * rises. Per clause rather than one total, so an improvement to `recipe` cannot
 * pay for a regression in `ref`.
 *
 * PR #58 is why this is not an assertion: it landed a rule set together with the
 * fixes it demanded, failed its own job, and never merged.
 *
 * ## What is deliberately not here
 *
 * - **`data-slot`.** Once a judgement call; now a contract of its own, with its
 *   own gate: `scripts/check-slots.mjs` and `src/slots/slots.test.tsx`. See
 *   `docs/styling.md`.
 * - **`id` on the control, not the wrapper.** Real, and cost a debugging session
 *   in #159, but not decidable by reading source. It is in the styling docs.
 *
 * A gate that claims more than it checks is worse than none.
 *
 *   node scripts/check-component-contract.mjs           verify
 *   node scripts/check-component-contract.mjs --list    print the census
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COMPONENTS = path.join(ROOT, 'src/components');
const LIB = path.join(ROOT, 'src/lib');

/**
 * Files that render no element of their own, so a ref has nothing to point at
 * and prop spreading has nowhere to go.
 */
const PROVIDERS = {
  'backgroundMotion.tsx': 'Internal to GeneratedBackground, which holds the contract. Its element only holds the canvas.',
  'ThemeProvider.tsx': 'A context provider. Its children render, it does not.',
  'A11yProvider.tsx': 'A context provider. Its children render, it does not.',
  'docs/DocsLinkProvider.tsx': 'A context provider for the link component.',
  'docs/mdxComponents.tsx': 'A mapping object handed to MDXProvider, not a component.',
};

/** Counts on the day this landed. Lower a line as it is paid down; delete at zero. */
const BUDGET = {
  untested: 17,
  inlineStyle: 91,
  ref: 30,
  displayName: 0,
  recipe: 10,
  spread: 20,
  classCalc: 4,
  slotReach: 4,
};

const CLAUSE = {
  untested: 'has a co-located unit test',
  inlineStyle: 'keeps inline style objects out of reach of a caller\u2019s className',
  ref: 'forwards its ref to the element it renders',
  displayName: 'declares a displayName alongside forwardRef',
  recipe: "composes classes with recipe()/cn() so a caller's className merges",
  spread: 'spreads unrecognised props onto the rendered element',
  classCalc: 'does no arithmetic in a class name',
  slotReach: 'styles no other component by its data-slot',
};

/** The clauses that count uses rather than files, so `--list` prints a tally per file. */
const PER_USE = new Set(['inlineStyle', 'classCalc', 'slotReach']);

/**
 * The two class-name clauses (ADR 0012): a container never works out a child's
 * internal measurements. A length worked out in a class name is a copy of a
 * rule that lives somewhere else, and a selector on another component's slot
 * is a container reaching inside it. Where two things must line up they share
 * a structure instead, as `FieldAction` shares `FieldFrame`'s.
 *
 * Matched one class at a time, in string literals only, so a comment, an inline
 * `style` value and a `querySelector('[data-slot=…]')` are not counted. The
 * slot clause cannot tell a component's own slot from another's, so it counts
 * every one.
 */
const CLASS_CLAUSES = {
  classCalc: /\[\S*calc\(/,
  slotReach: /(?:&|-\[)\S*\[data-slot|data-\[slot/,
};

function files(dir = COMPONENTS) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return files(full);
    if (!entry.endsWith('.tsx') || entry.includes('.test.')) return [];
    return [full];
  });
}

const bare = Object.fromEntries(Object.keys(BUDGET).map((clause) => [clause, []]));
const counted = [];

for (const file of files().sort()) {
  const rel = path.relative(COMPONENTS, file);
  if (PROVIDERS[rel]) continue;
  const source = readFileSync(file, 'utf8');
  counted.push(rel);

  /*
   * Inline styles, counted rather than judged.
   *
   * `style={{ … }}` is unreachable by a consumer's `className` — #47's third
   * idiom, and the one it is right about. 170 of them exist, and about a third
   * are legitimate: a runtime value cannot be a utility, because Tailwind's
   * scanner reads source text and generates nothing for `bg-[${value}]`.
   * `Avatar`, `Badge` and `Swatch` are that case and say so where they do it.
   *
   * Telling the two apart needs judgement this script does not have, so it
   * counts all of them and holds the line. A ratchet on a number nobody can
   * argue with beats a classifier that is wrong a third of the time.
   */
  /*
   * A co-located unit test, which 29 of 43 components do not have.
   *
   * `vitest.config.mts` used to scope coverage to `src/lib` and `src/hooks`, so
   * the report was healthy and silent about every component. A measurement
   * scoped to exclude the gap reads as reassurance; components are in scope now,
   * and this holds the count.
   */
  if (!existsSync(file.replace(/\.tsx$/, '.test.tsx'))) bare.untested.push(rel);

  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  let forwardRefCall = null;
  let hasDisplayName = false;
  let importsRecipe = false;
  let hasSpreadProps = false;

  function visit(node) {
    if (ts.isJsxAttribute(node) && node.name.text === 'style') {
      if (
        node.initializer &&
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression &&
        ts.isObjectLiteralExpression(node.initializer.expression)
      ) {
        bare.inlineStyle.push(rel);
      }
    }

    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      if (
        (ts.isIdentifier(expr) && expr.text === 'forwardRef') ||
        (ts.isPropertyAccessExpression(expr) && expr.name.text === 'forwardRef')
      ) {
        forwardRefCall = node;
      }
    }

    if (
      ts.isBinaryExpression(node) &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.name.text === 'displayName'
    ) {
      hasDisplayName = true;
    }

    if (ts.isImportDeclaration(node)) {
      if (ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text.includes('lib/recipe')) {
        importsRecipe = true;
      }
    }

    if (ts.isJsxSpreadAttribute(node)) {
      if (/(?:props|rest)/i.test(node.expression.getText(sf))) {
        hasSpreadProps = true;
      }
    }

    ts.forEachChild(node, visit);
  }
  visit(sf);

  if (!forwardRefCall) bare.ref.push(rel);

  /*
   * Only meaningful where a ref is forwarded, and a *named* function expression
   * already supplies it — `forwardRef(function Swatch(...))` gives React the
   * name, so requiring a separate `displayName` there would be ceremony. An
   * arrow function passed to `forwardRef` is the case that needs one.
   */
  if (forwardRefCall) {
    const firstArg = forwardRefCall.arguments[0];
    const hasNamedFunction = firstArg && ts.isFunctionExpression(firstArg) && Boolean(firstArg.name);
    if (!hasDisplayName && !hasNamedFunction) {
      bare.displayName.push(rel);
    }
  }

  if (!importsRecipe) bare.recipe.push(rel);
  if (!hasSpreadProps) bare.spread.push(rel);
}

/** Every module that can hold a class name: the components, their recipes, and `src/lib`. */
function classModules(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return classModules(full);
    return /\.tsx?$/.test(entry) && !entry.includes('.test.') ? [full] : [];
  });
}

for (const file of [...classModules(COMPONENTS), ...classModules(LIB)].sort()) {
  const rel = path.relative(file.startsWith(LIB) ? path.dirname(LIB) : COMPONENTS, file);
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, kind);
  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      for (const candidate of node.text.split(/\s+/)) {
        for (const [clause, pattern] of Object.entries(CLASS_CLAUSES)) {
          if (pattern.test(candidate)) bare[clause].push(rel);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

if (process.argv.includes('--list')) {
  for (const [clause, missing] of Object.entries(bare)) {
    console.log(`${clause} — ${CLAUSE[clause]}`);
    const perUse = PER_USE.has(clause);
    console.log(
      perUse
        ? `  ${missing.length} uses, budget ${BUDGET[clause]}`
        : `  ${counted.length - missing.length} of ${counted.length}, budget ${BUDGET[clause]}`,
    );
    const shown = perUse ? [...new Set(missing)] : missing;
    for (const f of shown) console.log(`    ${f}${perUse ? ` (${missing.filter((m) => m === f).length})` : ''}`);
    console.log('');
  }
  console.log(`Exempt (${Object.keys(PROVIDERS).length}):`);
  for (const [f, why] of Object.entries(PROVIDERS)) console.log(`  ${f} — ${why}`);
  console.log('');
}

const over = Object.entries(bare).filter(([clause, missing]) => missing.length > BUDGET[clause]);
const under = Object.entries(bare).filter(([clause, missing]) => missing.length < BUDGET[clause]);

console.log(
  `Component contract — ${counted.length} components, ${Object.keys(PROVIDERS).length} exempt.`,
);
for (const clause of Object.keys(BUDGET)) {
  console.log(`  ${clause.padEnd(12)} ${String(bare[clause].length).padStart(3)} / ${BUDGET[clause]}`);
}

if (over.length) {
  console.error(`\nComponent contract failed — ${over.length} clause(s) rose:\n`);
  for (const [clause, missing] of over) {
    console.error(`  - ${clause}: ${missing.length}, budget ${BUDGET[clause]} — ${CLAUSE[clause]}`);
    for (const f of missing.slice(0, 5)) console.error(`      ${f}`);
  }
  console.error('\nLower the budget when you pay one down; do not raise it to land a new component.');
  process.exit(1);
}

for (const [clause, missing] of under) {
  console.log(`  ${clause}: ${missing.length} of ${BUDGET[clause]} — lower the budget.`);
}
