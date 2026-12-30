import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { CHOICES, readAddress, writeAddress } from '../src/apps/sandbox/address.ts';
import { PATTERNS, draw, isPiece } from '../src/apps/sandbox/draw.ts';
import type { Asked, Piece } from '../src/apps/sandbox/draw.ts';
import { DRAWN } from '../src/apps/sandbox/drawn.ts';
import { print } from '../src/apps/sandbox/print.ts';
import { PROPS } from '../src/apps/sandbox/props.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const asked = (change: Partial<Asked> = {}): Asked => ({ pattern: 'page', seed: 1, rules: true, held: {}, ...change });
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** Every piece in a drawing, in its props as well as its children. */
function pieces(value: unknown): Piece[] {
  if (Array.isArray(value)) return value.flatMap(pieces);
  if (!isPiece(value)) return [];
  return [value, ...pieces(Object.values(value.props)), ...pieces(value.children)];
}

test('the props that can be chosen are the installed package\'s', () => {
  execFileSync(process.execPath, ['scripts/sandbox-props.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
});

test('a number is always the same drawing, and the next one is another', () => {
  for (const { value: pattern } of PATTERNS) {
    assert.deepEqual(draw(asked({ pattern, seed: 12 })), draw(asked({ pattern, seed: 12 })));
    const drawn = new Set(seeds(40).map((seed) => print(draw(asked({ pattern, seed })).root)));
    assert.ok(drawn.size > 15, `${pattern}: ${drawn.size} different drawings in 40`);
  }
});

test('holding one thing leaves the rest of the drawing as it was', () => {
  for (const seed of seeds(30)) {
    const before = draw(asked({ pattern: 'form', seed }));
    const after = draw(asked({ pattern: 'form', seed, held: { Words: 'long', 'Button.variant': 'quiet' } }));
    const was = new Map(before.axes.map((axis) => [axis.key, axis.drawn]));
    for (const axis of after.axes) {
      if (axis.key === 'Words') assert.deepEqual(axis.drawn, ['long']);
      else if (axis.key === 'Button.variant') assert.deepEqual(axis.drawn, ['quiet']);
      else assert.deepEqual(axis.drawn, was.get(axis.key), `${seed}: ${axis.key}`);
    }
  }
});

test('what a thing is held at is what every use of it is drawn with', () => {
  for (const seed of seeds(60)) {
    const gaps = pieces(draw(asked({ seed, held: { 'Page: main': 'tabs', 'Stack.gap': 'md' } })).root).filter((one) => one.name === 'Stack').map((one) => one.props.gap);
    // The page's own is not a choice.
    assert.deepEqual([...new Set(gaps)], ['lg', 'md'], String(seed));
    for (const { value: pattern } of PATTERNS) assert.ok(draw(asked({ pattern, seed })).axes.every((axis) => axis.values.length > 1 && axis.drawn.length === 1), pattern);
  }
});

test('by the rules there is one primary action, and no control in a row has a size of its own', () => {
  for (const { value: pattern } of PATTERNS) {
    for (const seed of seeds(200)) {
      const { root } = draw(asked({ pattern, seed }));
      // One panel of a set of tabs is seen at a time, so each is asked on its own.
      const all = pieces(root);
      const panels = all.filter((one) => one.name === 'TabsPanel');
      const inPanels = new Set(panels.flatMap((panel) => pieces(panel.children)));
      for (const seen of panels.length > 0 ? panels.map((panel) => [...all.filter((one) => !inPanels.has(one)), ...pieces(panel.children)]) : [all]) {
        const primary = seen.filter((one) => one.name === 'Button' && one.props.variant === 'primary');
        assert.ok(primary.length <= 1, `${pattern} ${seed}: ${primary.length} primary actions`);
      }
      for (const row of all.filter((one) => one.name === 'Inline' || one.name === 'Toolbar')) {
        assert.ok(!pieces([row.props, row.children, row.props.actions]).some((one) => 'size' in one.props && one.name !== 'Avatar'), `${pattern} ${seed}`);
      }
    }
  }
});

test('without them every prop of a component is drawn, each use on its own', () => {
  const { axes } = draw(asked({ pattern: 'form', rules: false }));
  const button = axes.filter((axis) => axis.key.startsWith('Button.')).map((axis) => axis.key.slice('Button.'.length));
  assert.deepEqual(button.sort(), Object.keys(PROPS.Button).sort());
  assert.ok(axes.some((axis) => axis.drawn.length > 1));
});

test('without them a held prop is what every use of the component has', () => {
  const missed = new Set<string>();
  for (const { value: pattern } of PATTERNS) {
    for (const seed of seeds(40)) {
      const { axes } = draw(asked({ pattern, seed, rules: false }));
      const held = Object.fromEntries(axes.filter(({ key }) => key.split('.')[0]! in PROPS).map(({ key, values }) => [key, String(values[0])]));
      for (const { name, props } of pieces(draw(asked({ pattern, seed, rules: false, held })).root)) {
        if (name === 'div') continue;
        for (const [prop, values] of Object.entries(PROPS[name])) if (props[prop] !== values[0]) missed.add(`${name}.${prop}`);
      }
    }
  }
  assert.deepEqual([...missed].sort(), []);
});

test('the code it prints is code: it passes the package\'s own types', () => {
  const drawings = [true, false].flatMap((rules) => PATTERNS.flatMap(({ value: pattern }) => seeds(rules ? 12 : 4).map((seed) => print(draw(asked({ pattern, seed, rules })).root))));
  const name = (i: number) => path.join(ROOT, `src/apps/sandbox/printed-${i}.tsx`);
  const files = new Map(drawings.map((code, i) => [name(i), `declare const setView: (next: string) => void; declare const setPage: (next: number) => void;\nvoid [setView, setPage];\n${code.replace(/\n\n</, '\n\nexport const drawing = (\n<').replace(/\n$/, '\n);\n')}`]));
  const options: ts.CompilerOptions = { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, skipLibCheck: true, strict: true, target: ts.ScriptTarget.ESNext };
  const host = ts.createCompilerHost(options);
  const { fileExists, getSourceFile } = host;
  host.fileExists = (file) => files.has(file) || fileExists(file);
  host.getSourceFile = (file, language, ...rest) => (files.has(file) ? ts.createSourceFile(file, files.get(file)!, language) : getSourceFile(file, language, ...rest));
  const program = ts.createProgram([...files.keys()], options, host);
  const wrong = [...files.keys()].flatMap((file) => {
    const source = program.getSourceFile(file);
    return [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)].map((one) => `${ts.flattenDiagnosticMessageText(one.messageText, '\n')}\n${files.get(file)}`);
  });
  assert.deepEqual(wrong.slice(0, 1), [], `${wrong.length} errors`);
});

test('an address says all of it, and only what is not usual', () => {
  assert.equal(writeAddress(readAddress('')), '');
  assert.equal(writeAddress(readAddress('?embed=1&seed=4'), '?embed=1&seed=9'), '?embed=1&seed=4');
  const full = readAddress('?pattern=form&seed=9&rules=off&levels=both&open=12&width=phone&hold=Form: fields=3&hold=Button.variant=quiet');
  assert.deepEqual(full.held, { 'Form: fields': '3', 'Button.variant': 'quiet' });
  assert.deepEqual(readAddress(writeAddress(full)), full);
  const one = readAddress('?view=component&component=Card&across=accent&down=weight');
  assert.deepEqual([one.component, one.across, one.down], ['Card', 'accent', 'weight']);
  assert.deepEqual(readAddress(writeAddress(one)), one);
  // Neither a component nor a number that is not one breaks the page.
  assert.deepEqual(readAddress('?component=constructor&seed=-1&pattern=nope'), readAddress(''));
  assert.ok(CHOICES.length > 20 && CHOICES.length < DRAWN.length);
});

test('looking at one component keeps the drawings to come back to', () => {
  const drawings = readAddress('?pattern=form&seed=9&rules=off&hold=Words=long');
  const back = { ...readAddress(writeAddress({ ...drawings, view: 'component' })), view: drawings.view };
  assert.equal(writeAddress(back), writeAddress(drawings));
});
