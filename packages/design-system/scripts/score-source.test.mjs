import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { complexity, cycles, entriesOf, importCycles, importsOf, isProduction, linesOf, lintDisables, measureFile } from './score-source.mjs';

const measured = (text) => measureFile('src/components/A.tsx', text);

describe('what counts as production source', () => {
  it.each([
    ['src/components/Card.tsx', true],
    ['src/cli/dsLint.ts', true],
    ['src/test-setup.ts', false],
    ['src/components/Card.test.tsx', false],
    ['src/components/Card.preview.ts', false],
    ['src/stories/Card.stories.tsx', false],
    ['src/stories/parts/Demo.tsx', false],
    ['src/conformance/subjects.tsx', false],
    ['src/styles.css', false],
  ])('%s: %s', (file, expected) => expect(isProduction(file)).toBe(expected));

  it('counts lines, not newlines', () => expect([linesOf('a\nb\n'), linesOf('a\nb')]).toEqual([2, 2]));
});

describe('type escapes', () => {
  it('counts a cast to any once, as a cast', () => {
    expect(measured('const a = b as any; let c: any; const d = e as unknown as F; const g = h!.i;')).toMatchObject({ asAny: 1, explicitAny: 1, asUnknown: 1, nonNull: 1 });
  });
  it('counts a directive only where it is one', () => {
    expect(measured('// @ts-expect-error because\n/* @ts-ignore */\n// not a @ts-ignore\nconst s = "@ts-nocheck";')).toMatchObject({ tsExpectError: 1, tsIgnore: 1, tsNocheck: 0 });
  });
});

describe('lint rules switched off', () => {
  it('asks for a reason after --', () => {
    const text = [
      '// eslint-disable-next-line react-hooks/exhaustive-deps -- reads the first value only',
      '// eslint-disable-next-line react-hooks/exhaustive-deps',
      '/* eslint-disable no-console -- a command */',
      '/* eslint-disable no-console */',
    ].join('\n');
    expect(lintDisables(text)).toEqual({ hooksWithReason: 1, withoutReason: 2 });
  });
});

describe('React', () => {
  it('counts effects, refs and raw HTML', () => {
    const text = `
      export const A = forwardRef(function A({ ref }, r) { useEffect(() => {}); React.useEffect(() => {}); useLayoutEffect(() => {}); return null; });
      export function B({ ref, ...rest }) { return <p ref={ref} {...rest} dangerouslySetInnerHTML={{ __html: '' }} />; }
      const C = ({ ref: mine }) => <p ref={mine} />;
      function useThing({ ref }) { return ref; }
    `;
    expect(measured(text)).toMatchObject({ effects: 2, layoutEffects: 1, forwardRef: 1, refAsProp: 3, dangerousHtml: 1 });
  });
});

describe('props types', () => {
  const props = (n, type) => Array.from({ length: n }, (_, i) => `p${i}?: ${type};`).join(' ');
  it('counts what the type writes itself, and not what it extends', () => {
    expect(measured(`interface AProps extends Big { ${props(15, 'string')} } type BProps = Base & { ${props(16, 'string')} };`)).toMatchObject({ propsTypes: 2, overFifteen: 1, overFourBooleans: 0 });
    expect(measured(`interface AProps { ${props(5, 'boolean')} } interface Options { ${props(20, 'boolean')} }`)).toMatchObject({ propsTypes: 1, overFourBooleans: 1 });
  });
});

describe('complexity', () => {
  const of = (text) => complexity(ts.createSourceFile('a.ts', text, ts.ScriptTarget.Latest, true).statements[0]);
  it('is one and one more for each way through', () => {
    expect(of('function f() {}')).toBe(1);
    expect(of('function f(a, b) { if (a && b) return a ?? b; for (const x of a) while (x) {} return a ? 1 : 2; }')).toBe(7);
    expect(of('function f(a) { switch (a) { case 1: case 2: return; default: } try {} catch {} }')).toBe(4);
  });
  it('leaves a nested function to itself', () => {
    expect(of('function f(a) { return () => (a ? 1 : 2); }')).toBe(1);
    expect(measured(`function f(a) { ${'if (a) a();'.repeat(25)} return () => 1; }`)).toMatchObject({ functions: 2, overTwentyFive: 1 });
  });
});

describe('import cycles', () => {
  it('tells an import of types from one that runs', () => {
    const text = `import type { A } from './a'; import { type B } from './b'; import { type C, d } from './c'; import './e'; export * from './f'; import x from 'pkg';`;
    expect(importsOf('src/x.ts', text)).toEqual([
      { specifier: './a', value: false },
      { specifier: './b', value: true },
      { specifier: './c', value: true },
      { specifier: './e', value: true },
      { specifier: './f', value: true },
    ]);
  });
  it('finds groups that reach each other', () => {
    expect(cycles(new Map([['a', ['b']], ['b', ['c']], ['c', ['a']], ['d', ['a']], ['e', ['e']]]))).toEqual([['a', 'b', 'c'], ['e']]);
  });
  it('reports a cycle of types apart from one of values', () => {
    const files = new Map([
      ['src/a.ts', "import { b } from './b';"],
      ['src/b.ts', "import type { a } from './a';"],
      ['src/c.ts', "import { d } from './d';"],
      ['src/d/index.tsx', "import { c } from '../c';"],
    ]);
    expect(importCycles(files)).toEqual({ value: [['src/c.ts', 'src/d/index.tsx']], type: [['src/a.ts', 'src/b.ts']] });
  });
});

describe('a list another file keeps', () => {
  it('is counted, and missed out loud when it goes', () => {
    expect(entriesOf('a.ts', 'const GAPS: X = { a: 1, ...b, c };', 'GAPS')).toBe(3);
    expect(() => entriesOf('a.ts', 'const OTHER = {};', 'GAPS')).toThrow('no longer declares GAPS');
  });
});
