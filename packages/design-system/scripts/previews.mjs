/**
 * What `check-previews.mjs` decides with, kept apart from the files so it can be tested.
 */

import { createHash } from 'node:crypto';
import ts from 'typescript';

/**
 * A fingerprint of what a file does: its code, without comments or formatting. Prose and layout can
 * change without anyone having to look at the preview again.
 */
export function fingerprint(source, fileName = 'component.tsx') {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const tokens = [];
  const visit = (node) => {
    // `{/* a comment */}` is an expression with nothing in it.
    if (ts.isJsxExpression(node) && !node.expression) return;
    const children = node.getChildren(file).filter((child) => !ts.isJSDoc(child));
    if (children.length) return children.forEach(visit);
    const text = node.getText(file).replace(/\s+/g, ' ').trim();
    if (text) tokens.push(text);
  };
  visit(file);
  return createHash('sha256').update(tokens.join('\0')).digest('hex').slice(0, 12);
}

/** What is wrong with a summary, or null. */
export function summaryProblem(summary) {
  if (!summary?.trim()) return 'has no summary';
  if (/[\n`*{}]|\]\(/.test(summary)) return 'has markup in its summary, which is shown as plain text';
  if (!summary.endsWith('.')) return 'has a summary that is not a sentence';
  if (summary.length > 120) return `has a summary of ${summary.length} characters; two lines of a tile hold 120`;
  return null;
}

/** The source with its `reviewed` line set, or null when it has none. */
export function stamp(source, value) {
  const line = /^( {2}reviewed: )'[^']*',$/m;
  return line.test(source) ? source.replace(line, `$1'${value}',`) : null;
}

/**
 * Every problem, as `{ file, message }`.
 *
 * @param components component files, by path
 * @param exempt `{ [path]: reason }`: component files that need no preview
 * @param catalogued catalogue names that must have an entry
 * @param known every catalogue name; an entry naming anything else is a mistake
 * @param previews `{ file, subject, code, preview }`; `subject` is the paired file, or null
 */
export function previewProblems({ components, exempt, catalogued, known, previews }) {
  const problems = [];
  const report = (file, message) => problems.push({ file, message });
  const paired = new Set(previews.map((p) => p.subject));

  for (const file of components) {
    if (!paired.has(file) && !exempt[file]) report(file, `has no preview. Write ${file.replace(/\.tsx$/, '.preview.ts')} (src/lib/preview.ts)`);
  }
  for (const file of Object.keys(exempt)) {
    if (!components.includes(file)) report(file, 'is exempt from having a preview and does not exist');
    else if (paired.has(file)) report(file, 'is exempt from having a preview and has one');
  }

  const owner = new Map();
  for (const { file, subject, code, preview } of previews) {
    if (!subject) {
      report(file, 'is beside no component and no story file of its name');
      continue;
    }
    if (preview.reviewed !== fingerprint(code)) {
      const name = subject.split('/').pop().replace(/(\.stories)?\.tsx$/, '');
      report(
        file,
        `was last reviewed against older code. See what changed:\n` +
          `      git diff $(git log -1 --format=%h -- ${file}) -- ${subject}\n` +
          `    Correct the summary and the drawing if they are now wrong, then: pnpm previews:reviewed ${name}`,
      );
    }
    for (const [name, entry] of Object.entries(preview.entries)) {
      if (!known.includes(name)) report(file, `describes ${name}, and no story has that title`);
      if (owner.has(name)) report(file, `describes ${name}, and so does ${owner.get(name)}`);
      owner.set(name, file);
      const wrong = summaryProblem(entry.summary);
      if (wrong) report(file, `${name} ${wrong}`);
      if (!Object.keys(entry.drawing).length) report(file, `${name} has an empty drawing`);
    }
  }
  for (const name of catalogued) if (!owner.has(name)) report(name, 'is in the catalogue and no preview describes it (src/lib/preview.ts)');
  return problems;
}
