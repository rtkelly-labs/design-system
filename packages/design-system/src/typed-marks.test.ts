import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * A story or a site example draws no terminal marks around its words: no brackets, no leading
 * `>`, and no typed `X`, `<` or `>` for a control. The components stopped drawing them, and an
 * example is what people copy.
 *
 * It reads the words JSX renders, not the code around them: a class, an address, a pattern or a
 * string given to a handler passes.
 * `apps/samples/harness/typed-marks.test.ts` does the same for the samples.
 */
const STORIES = path.join(import.meta.dirname, 'stories');
const EXAMPLES = path.resolve(import.meta.dirname, '../../../apps/site/src/examples');

/** Marks that stay, by file. Remove an entry when its marks go. */
const ALLOWED: Record<string, readonly string[]> = {
  // The mark is the subject: ASCII art, a terminal glyph, a brand's logo, a key.
  'Card.stories.tsx': ['[///]'],
  'NerdIcon.stories.tsx': ['[+]', '[x]', '[ Bracketed UI integration ]', '[ Unified glyph hybrid mix ]'],
  'SlideDeck.stories.tsx': ['Use [LEFT] / [RIGHT] Arrow Keys or Spacebar to Navigate'],
  'SocialIcon.stories.tsx': ['X'],
  'StatusPage.stories.tsx': ['[ ~ ]'],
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

/** Attributes and properties that hold code, an address or a key, not words. */
const NOT_WORDS = /^(class(Name)?|\w+ClassName|id|key|value|variant|role|name|type|href|src|pattern|style|code|data-.*)$/;
/** Elements whose text is code, or the name of a key. */
const CODE = /^(code|pre|kbd|style)$/i;

const isMark = (text: string): boolean => /[[\]]/.test(text) || /^\s*>/.test(text) || /^\s*[X<]\s*$/.test(text);
/** Marks that are only sure when the text is all there is: between two values, `x` and `>` are maths. */
const isWholeMark = (text: string): boolean => /^\s*(x|<\s+[A-Za-z].*|.*[A-Za-z]\s+>)\s*$/s.test(text);

/** Whether a string is rendered as words: it reaches an element or a word attribute without a call or a function between. */
function isShown(node: ts.Node): boolean {
  const { parent } = node;
  if (ts.isJsxAttribute(parent)) return !NOT_WORDS.test(parent.name.getText());
  if (ts.isJsxExpression(parent)) return ts.isJsxAttribute(parent.parent) ? isShown(parent) : !inCode(parent);
  if (ts.isPropertyAssignment(parent)) return parent.initializer === node && !NOT_WORDS.test(parent.name.getText()) && isShown(parent.parent);
  if (ts.isConditionalExpression(parent)) return parent.condition !== node && isShown(parent);
  if (ts.isBinaryExpression(parent)) return /^(&&|\|\||\?\?|\+)$/.test(parent.operatorToken.getText()) && isShown(parent);
  const passes = ts.isTemplateSpan(parent) || ts.isTemplateExpression(parent) || ts.isArrayLiteralExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent);
  return passes && isShown(parent);
}
const inCode = (node: ts.Node): boolean => ts.isJsxElement(node.parent) && CODE.test(node.parent.openingElement.tagName.getText());

/** Every typed mark in a file's rendered text, and every ` > ` a template writes between two values. */
function typedMarks(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, name.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    let marked = false;
    if (ts.isJsxText(node)) {
      const text = node.text.replaceAll('&gt;', '>').replaceAll('&lt;', '<');
      const isWhole = ts.isJsxElement(node.parent) && node.parent.children.length === 1;
      marked = !inCode(node) && (isMark(text) || (isWhole && isWholeMark(text)));
    } else if (ts.isStringLiteralLike(node)) marked = (isMark(node.text) || isWholeMark(node.text)) && isShown(node);
    else if (ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) marked = /^ > $/.test(node.text) || (isMark(node.text) && isShown(node));
    if (marked) found.push((node as ts.LiteralLikeNode).text.replaceAll('&gt;', '>').replaceAll('&lt;', '<').trim().replace(/\s+/g, ' '));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe.each([['stories', STORIES], ['site examples', EXAMPLES]])('%s', (_, root) => {
  it('type no terminal marks around their words', () => {
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file));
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

describe('the detector', () => {
  it.each([
    '<h2>[ Inbox ]</h2>', '<b>All [{n}]</b>', '<p>&gt; nothing yet</p>',
    '<button>X</button>', '<button>x</button>', '<a>&lt; Prev</a>',
    '<a>Next &gt;</a>', "<button>{'<'}</button>", "<i>{late ? '[LATE] ' : ''}</i>",
    '<b>{`[${n}]`}</b>', "<A items={[{ label: '[ Go ]' }]} />", '<A title="[ Go ]" />',
    '`${from} > ${to}`',
  ])('finds %s', (code) => expect(typedMarks('x.tsx', `const a = ${code};`)).not.toEqual([]));

  it.each([
    '<p>J/K move · X select</p>', '<b>All {counts[0]}</b>', '<b>{w} x {h}</b>',
    '<b>under &lt; 5 ms</b>', '<code>rows[0]</code>', '<div className="[&>*]:p-1" />',
    '<input pattern="[0-9]+" />', '<a href="/docs/[slug]">Docs</a>', '<b onClick={() => go("[x]")} />',
    '<b onClick={() => { go("[x]"); }} />', "<b>{key === '[' ? 'Back' : 'On'}</b>",
  ])('passes %s', (code) => expect(typedMarks('x.tsx', `const a = ${code};`)).toEqual([]));
});
