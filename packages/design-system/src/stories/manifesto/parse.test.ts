import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inlineParts, parseManifesto } from './parse';
import { SPECIMENS } from './specimens';

const design = readFileSync('../../DESIGN.md', 'utf8');

describe('the manifesto', () => {
  it('has a specimen for every belief in DESIGN.md §1, and no others', () => {
    const { line, lead, beliefs, not } = parseManifesto(design);
    expect(Object.keys(SPECIMENS)).toEqual(beliefs.map((b) => b.id));
    // Nothing of the Markdown is left in what a page prints, `code` aside.
    for (const text of [line, lead, not, ...beliefs.flatMap((b) => [b.title, b.body, ...(b.rest ?? []), ...(b.list ?? []).flatMap((item) => [item.name, item.text])])]) {
      expect(text).not.toMatch(/\*\*|\]\(|^#|\n/);
    }
  });

  it('refuses a section whose shape has changed', () => {
    expect(() => parseManifesto(design.replace('## 1. The manifesto', '## 1. Character'))).toThrow(/no "## 1/);
    expect(() => parseManifesto(design.replace('**What it is not.**', 'It is not'))).toThrow(/What it is not/);
    expect(() => parseManifesto(design.replace('### Edges are drawn\n', '### Edges are drawn\n\nOne.\n\n- Two.\n'))).toThrow(
      /a belief is paragraphs/,
    );
    expect(() => parseManifesto(design.replace('1. **The page title**', '1. The page title'))).toThrow(/a belief is paragraphs/);
  });

  it('reads a belief that is a list', () => {
    const capitals = parseManifesto(design).beliefs.find((b) => b.id === 'capitals-are-signposts');
    expect(capitals?.list?.map((item) => item.name)).toEqual(['The page title', 'A status', 'A group label on a page you work in']);
    expect(capitals?.rest).toEqual([expect.stringMatching(/never its case\.$/)]);
  });

  it('reads a belief of several paragraphs', () => {
    const reader = parseManifesto(design).beliefs.find((b) => b.id === 'the-design-leads-and-the-reader-can-change-it');
    expect(reader?.list).toBeUndefined();
    expect(reader?.rest).toHaveLength(2);
  });

  it('splits code out of a paragraph', () => {
    expect(inlineParts('Ask for `a.b`, never red.')).toEqual([
      { text: 'Ask for ', code: false },
      { text: 'a.b', code: true },
      { text: ', never red.', code: false },
    ]);
  });
});
