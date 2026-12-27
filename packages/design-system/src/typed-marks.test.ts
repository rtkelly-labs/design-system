import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * A story or a site example draws no terminal marks around its words: no brackets, no leading
 * `>`, and no typed `X`, `<` or `>` for a control. The components stopped drawing them, and an
 * example is what people copy.
 *
 * It reads the text JSX renders (JSX text, and strings inside JSX), not the code around it.
 * `apps/samples/harness/typed-marks.test.ts` does the same for the samples.
 */
const STORIES = path.join(import.meta.dirname, 'stories');
const EXAMPLES = path.resolve(import.meta.dirname, '../../../apps/site/src/examples');

/** Attributes that hold classes, ids or keys, not words. */
const NOT_WORDS = new Set(['className', 'containerClassName', 'id', 'key', 'value', 'variant', 'role']);

/** Marks that stay, by file. Remove an entry when its marks go. */
const ALLOWED: Record<string, readonly string[]> = {
  // The mark is the subject: ASCII art, a terminal glyph, a brand's logo, a key, a CSS selector.
  'Card.stories.tsx': ['[///]'],
  'NerdIcon.stories.tsx': ['[+]', '[x]', '[ Bracketed UI integration ]', '[ Unified glyph hybrid mix ]'],
  'SlideDeck.stories.tsx': ['Use [LEFT] / [RIGHT] Arrow Keys or Spacebar to Navigate'],
  'SocialIcon.stories.tsx': ['X'],
  'StatusPage.stories.tsx': ['[ ~ ]'],
  'TypeSpecimen.stories.tsx': ['[data-type-set="reading"] { --ds-role-title-case: none; --ds-role-body-size: 1.125rem; --ds-role-label-strength: var(--ds-ink-weight); }'],
  // The parked page-title design.
  'manifesto/specimens.tsx': ['> FULL_STACK_ENGINEER.exe', '[ LATEST POSTS ]', '[ Palette ]'],
  // On or beside lines #561 changes, so most of these go once it lands. `[WK]` in the calendar is
  // a calendar's key, and `[12:4]` in the editor is a cursor position.
  'ControlRows.stories.tsx': ['[ rtk.edit ]'],
  'calendar/app.tsx': ['<', '>', '[', ']', '[ Calendars ]'],
  'editor/workbench.tsx': ['[', ']', '[ Explorer ]', '[ Outline ]', '[ no editors open — Ctrl K ]'],
  'inbox/app.tsx': ['[', '[ Inbox ]', '[ No issue open ]', 'selected ]', '[ J/K MOVE ] [ X SELECT ] [ SHIFT+J/K RANGE ] [ ENTER OPEN ] [ E ARCHIVE ] [ / FILTER ] [ ESC CLEAR ]'],
  'kanban/board.tsx': ['[', ']', '[LATE]', '> PROJECT / DS-CORE', '[ SPRINT_42 BOARD ]'],
};

const isMark = (text: string): boolean => /[[\]]/.test(text) || /^\s*>/.test(text) || /^\s*[X<]\s*$/.test(text);

function typedMarks(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node, inJsx: boolean): void => {
    if (ts.isJsxAttribute(node) && NOT_WORDS.has(node.name.getText())) return;
    const isText = ts.isJsxText(node);
    if (isText || (inJsx && (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)))) {
      const text = isText ? node.text.replaceAll('&gt;', '>').replaceAll('&lt;', '<') : node.text;
      if (isMark(text)) found.push(text.trim().replace(/\s+/g, ' '));
    }
    // A handler or a nested component body is code again until it returns markup of its own.
    const next = ts.isJsxAttribute(node) || ts.isJsxExpression(node) || (inJsx && !ts.isBlock(node));
    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(file, false);
  return found;
}

describe.each([['stories', STORIES], ['site examples', EXAMPLES]])('%s', (_, root) => {
  it('type no terminal marks around their words', () => {
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
    expect(files.length).toBeGreaterThan(20);
    const typed = files.flatMap((file) => {
      const name = file.split(path.sep).join('/');
      return typedMarks(name, readFileSync(path.join(root, file), 'utf8'))
        .filter((mark) => !ALLOWED[name]?.includes(mark))
        .map((mark) => `${name}: ${mark}`);
    });
    expect(typed, 'write the words without the mark').toEqual([]);
  });
});
