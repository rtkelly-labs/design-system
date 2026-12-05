#!/usr/bin/env node
/**
 * Do the Atomic Design tiers in `src/tiers.ts` still describe the source?
 *
 * The manifest says which tier each component is in. A classification nobody checks decays the way
 * the gate rosters did: a Button grows a second component inside it and is still called an atom, a
 * new story ships with no tier, a component is deleted and its entry stays. This reads the source
 * and fails on each of those.
 *
 * What it checks
 *
 *   1. Every story meta carries exactly one `tier:<name>` tag, and it is the tier the manifest gives
 *      the meta's `component` (or the title, for a story with no component or an override).
 *   2. An atom's file imports no other system component. `ATOM_COMPOSITION` is the exemption list,
 *      one reason per import, and an entry the source no longer needs fails.
 *   3. Every manifest entry names something that exists: an exported component, a story title.
 *
 * What it does not check: that every exported component has a tier. Knowing which exports are
 * composition parts needs the running module, so that half is `src/tiers.test.ts`, the same split
 * `check:slots` makes with `src/slots/slots.test.tsx`.
 *
 * Source only: no build, no browser. The tags are written by `--update` and never by hand, so a
 * reclassification is one edit to the manifest and one command.
 *
 *   node scripts/check-tiers.mjs            fail on any disagreement
 *   node scripts/check-tiers.mjs --list     print every story with its tier, and the counts
 *   node scripts/check-tiers.mjs --update   rewrite the `tier:` tag in every story meta
 */
import ts from 'typescript';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check as slotCheck } from './check-slots.mjs';
import { ATOM_COMPOSITION, COMPONENT_TIERS, STORY_TIERS, TIERS, UNTIERED_STORIES } from '../src/tiers.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TAG = /^tier:(.*)$/;

function storyFiles() {
  const found = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const file = path.join(dir, entry);
      if (statSync(file).isDirectory()) walk(file);
      else if (/\.stories\.tsx$/.test(entry)) found.push(file);
    }
  })(path.join(ROOT, 'src/stories'));
  return found.sort();
}

const unwrap = (node) => {
  let n = node;
  while (n && (ts.isSatisfiesExpression(n) || ts.isAsExpression(n) || ts.isParenthesizedExpression(n))) n = n.expression;
  return n;
};

/** The default-exported meta of a story file: its title, component, and the `tags` array node. */
export function readMeta(file) {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let meta;
  for (const st of sf.statements) {
    if (!ts.isExportAssignment(st)) continue;
    const value = unwrap(st.expression);
    if (ts.isObjectLiteralExpression(value)) meta = value;
    else if (ts.isIdentifier(value)) {
      for (const other of sf.statements) {
        if (!ts.isVariableStatement(other)) continue;
        for (const d of other.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && d.name.text === value.text) meta = unwrap(d.initializer);
        }
      }
    }
  }
  if (!meta || !ts.isObjectLiteralExpression(meta)) return { file, text, problem: 'no default-exported meta object found' };
  const prop = (name) => meta.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === name)?.initializer;
  const title = prop('title');
  const component = prop('component');
  const tags = prop('tags');
  return {
    file,
    text,
    sf,
    meta,
    title: title && ts.isStringLiteralLike(title) ? title.text : undefined,
    component: component && ts.isIdentifier(component) ? component.text : undefined,
    tagsNode: tags && ts.isArrayLiteralExpression(tags) ? tags : undefined,
    tags: tags && ts.isArrayLiteralExpression(tags) ? tags.elements.filter(ts.isStringLiteralLike).map((e) => e.text) : [],
  };
}

/** The tier a story meta should carry, and where that comes from. */
export function expectedTier({ title, component }) {
  if (title && STORY_TIERS[title]) return { tier: STORY_TIERS[title].tier, from: 'title' };
  if (component && COMPONENT_TIERS[component]) return { tier: COMPONENT_TIERS[component].tier, from: component };
  return undefined;
}

/** Value imports of a source file that resolve inside `src/`, as imported names. */
function relativeValueImports(file) {
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || st.importClause?.isTypeOnly || !st.moduleSpecifier.text.startsWith('.')) continue;
    const bindings = st.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) if (!el.isTypeOnly) names.push((el.propertyName ?? el.name).text);
    }
  }
  return names;
}

export function check() {
  const problems = [];
  const rel = (file) => path.relative(ROOT, file);
  const metas = storyFiles().map(readMeta);
  const exported = new Map(slotCheck().all.map((c) => [c.name, path.join(ROOT, c.file)]));

  // 1. Story tags.
  const titles = new Set();
  const storyComponents = new Set();
  for (const m of metas) {
    if (m.problem) {
      problems.push(`${rel(m.file)}: ${m.problem}.`);
      continue;
    }
    if (m.title) titles.add(m.title);
    if (m.component) storyComponents.add(m.component);
    const carried = m.tags.filter((t) => TAG.test(t));
    if (m.title && UNTIERED_STORIES[m.title]) {
      if (carried.length) problems.push(`${rel(m.file)}: "${m.title}" is in UNTIERED_STORIES but carries ${carried.join(', ')}. Remove one or the other.`);
      continue;
    }
    const want = expectedTier(m);
    if (!want) {
      problems.push(
        `${rel(m.file)}: no tier for "${m.title}". ${m.component ? `Add ${m.component} to COMPONENT_TIERS` : 'It has no `component`, so add its title to STORY_TIERS'} in src/tiers.ts, then run \`pnpm tiers:update\`.`,
      );
      continue;
    }
    if (carried.length !== 1 || carried[0] !== `tier:${want.tier}`) {
      problems.push(
        `${rel(m.file)}: "${m.title}" should carry 'tier:${want.tier}' (from ${want.from}) and carries ${carried.length ? carried.join(', ') : 'no tier tag'}. Run \`pnpm tiers:update\`; the tag is generated from src/tiers.ts.`,
      );
    }
  }

  // 2. An atom composes no other system component.
  for (const [name, entry] of Object.entries(COMPONENT_TIERS)) {
    if (entry.tier !== 'atom') continue;
    const file = exported.get(name);
    if (!file) continue;
    const allowed = ATOM_COMPOSITION[name] ?? {};
    const used = new Set(relativeValueImports(file).filter((n) => exported.has(n) && exported.get(n) !== file));
    for (const other of used) {
      if (!allowed[other]) {
        problems.push(
          `${name} is an atom and ${rel(file)} imports ${other}. An atom composes no other system component: move ${name} to another tier in src/tiers.ts, or (only if it still renders one element) add ${name}.${other} to ATOM_COMPOSITION with the reason.`,
        );
      }
    }
    for (const other of Object.keys(allowed)) {
      if (!used.has(other)) problems.push(`ATOM_COMPOSITION.${name}.${other} is stale: ${rel(file)} no longer imports ${other}. Delete the entry.`);
    }
  }
  for (const name of Object.keys(ATOM_COMPOSITION)) {
    if (COMPONENT_TIERS[name]?.tier !== 'atom') problems.push(`ATOM_COMPOSITION names ${name}, which is not an atom in COMPONENT_TIERS. Delete the entry.`);
  }

  // 3. Nothing in the manifest is stale.
  for (const [name, entry] of Object.entries(COMPONENT_TIERS)) {
    if (!TIERS.includes(entry.tier)) problems.push(`COMPONENT_TIERS.${name}: "${entry.tier}" is not a tier. The vocabulary is: ${TIERS.join(', ')}.`);
    if (entry.tier === 'token') problems.push(`COMPONENT_TIERS.${name}: a component renders markup, so it cannot be a token.`);
    if (!exported.has(name) && !storyComponents.has(name)) problems.push(`COMPONENT_TIERS names ${name}, which is not an exported component. Delete the entry.`);
  }
  for (const [title, entry] of Object.entries(STORY_TIERS)) {
    if (!TIERS.includes(entry.tier)) problems.push(`STORY_TIERS["${title}"]: "${entry.tier}" is not a tier.`);
    if (!titles.has(title)) problems.push(`STORY_TIERS names "${title}", which is no story's title. Delete the entry.`);
  }
  for (const title of Object.keys(UNTIERED_STORIES)) {
    if (!titles.has(title)) problems.push(`UNTIERED_STORIES names "${title}", which is no story's title. Delete the entry.`);
    if (STORY_TIERS[title]) problems.push(`"${title}" is in both STORY_TIERS and UNTIERED_STORIES.`);
  }

  return { problems, metas };
}

/** Rewrite each meta's `tags` so it carries exactly the manifest's tier, last. Returns the files changed. */
export function update() {
  const changed = [];
  for (const m of storyFiles().map(readMeta)) {
    if (m.problem || (m.title && UNTIERED_STORIES[m.title])) continue;
    const want = expectedTier(m);
    if (!want) continue;
    const tag = `'tier:${want.tier}'`;
    let next;
    if (m.tagsNode) {
      const kept = m.tagsNode.elements.filter((e) => !(ts.isStringLiteralLike(e) && TAG.test(e.text))).map((e) => e.getText(m.sf));
      next = m.text.slice(0, m.tagsNode.getStart(m.sf)) + `[${[...kept, tag].join(', ')}]` + m.text.slice(m.tagsNode.getEnd());
    } else {
      // No `tags` yet: add the property after `title`, or first.
      const title = m.meta.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(m.sf) === 'title');
      const at = title ? title.getEnd() : m.meta.getStart(m.sf) + 1;
      next = m.text.slice(0, at) + (title ? `,\n  tags: [${tag}]` : `\n  tags: [${tag}],`) + m.text.slice(at);
    }
    if (next !== m.text) {
      writeFileSync(m.file, next);
      changed.push(path.relative(ROOT, m.file));
    }
  }
  return changed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--update')) {
    const changed = update();
    console.log(`Tier tags: ${changed.length} story file(s) rewritten.`);
    for (const file of changed) console.log(`  ${file}`);
  }
  const { problems, metas } = check();
  const count = (tier) => ({
    tier,
    components: Object.values(COMPONENT_TIERS).filter((e) => e.tier === tier).length,
    stories: metas.filter((m) => !m.problem && expectedTier(m)?.tier === tier).length,
  });
  const counts = TIERS.map(count);
  if (process.argv.includes('--list')) {
    for (const tier of TIERS) {
      const own = metas.filter((m) => !m.problem && expectedTier(m)?.tier === tier);
      console.log(`${tier} (${own.length} story files)`);
      for (const m of own) console.log(`  ${m.title}${m.component ? `  <${m.component}>` : ''}`);
    }
    console.log('');
  }
  const summary = counts.map((c) => `${c.tier} ${c.components}/${c.stories}`).join(', ');
  if (problems.length > 0) {
    console.error(`Atomic tiers: ${problems.length} problem(s)\n\n${problems.map((p) => `  - ${p}`).join('\n')}\n\nThe manifest is src/tiers.ts.`);
    process.exit(1);
  }
  console.log(`Atomic tiers OK — components/story files per tier: ${summary}.`);
}
