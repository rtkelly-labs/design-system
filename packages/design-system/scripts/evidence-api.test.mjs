import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { diffSurface, renderMarkdown, surfaceOf } from './evidence-api.mjs';

const BASE = `import * as react from 'react';
type Emphasis = 'primary' | 'quiet';
interface ButtonProps { emphasis?: Emphasis; }
declare function Button(props: ButtonProps): react.JSX.Element;
declare const LEVELS: readonly ["dark", "dim"];
declare function Badge(): null;
export { ParentSize as ResponsiveChartContainer } from '@visx/responsive';

export {
  Badge,
  Button,
  type ButtonProps,
  LEVELS as THEME_LEVELS,
};
`;

describe('surfaceOf', () => {
  it('resolves public names through the export list, renames included, and keeps the rest internal', () => {
    const { exports, internal } = surfaceOf(ts, BASE);
    expect([...exports.keys()].sort()).toEqual(['Badge', 'Button', 'ButtonProps', 'ResponsiveChartContainer', 'THEME_LEVELS']);
    expect(exports.get('THEME_LEVELS')).toContain('declare const LEVELS');
    expect(exports.get('ButtonProps')).toMatch(/^type interface ButtonProps/);
    expect(exports.get('ResponsiveChartContainer')).toBe("re-export ParentSize from '@visx/responsive'");
    expect([...internal.keys()]).toEqual(['Emphasis']);
  });
});

describe('diffSurface', () => {
  it('reports exports added, removed and changed, and a changed internal type separately', () => {
    const head = BASE.replace("'primary' | 'quiet'", "'primary' | 'secondary' | 'quiet'")
      .replace('declare function Badge(): null;\n', 'declare function Tag(): null;\n')
      .replace('  Badge,\n', '  Tag,\n')
      .replace('emphasis?: Emphasis;', 'emphasis?: Emphasis; size?: number;');
    const diff = diffSurface(ts, BASE, head);
    expect(diff.unchanged).toBe(false);
    expect(diff.exports).toMatchObject({ added: ['Tag'], removed: ['Badge'], changed: ['ButtonProps'], count: { before: 5, after: 5 } });
    expect(diff.exports.detail.ButtonProps.after).toContain('size?: number');
    expect(diff.internal.changed).toEqual(['Emphasis']);
    const md = renderMarkdown(diff, { base: 'b'.repeat(40), head: 'a'.repeat(40) });
    expect(md).toContain('1 added, 1 removed, 1 changed');
    expect(md).toContain('- `Tag`');
    expect(md).toContain('<summary><code>ButtonProps</code></summary>');
  });

  it('says so when nothing moved', () => {
    const diff = diffSurface(ts, BASE, BASE);
    expect(diff.unchanged).toBe(true);
    expect(diff.exports).toMatchObject({ added: [], removed: [], changed: [] });
    expect(renderMarkdown(diff)).toContain('No change to the API report.');
  });
});
