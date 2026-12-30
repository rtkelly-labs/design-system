import { describe, expect, it } from 'vitest';
import { codeLines, codePieces, groupReferences, type CodeColumns, type CodeToken } from './code';

const LINE = 'return total(rows);';
const TOKENS: CodeToken[] = [{ text: 'return', role: 'keyword' }, { text: ' ' }, { text: 'total', role: 'function' }, { text: '(rows);', role: 'punctuation' }];

describe('codeLines', () => {
  it('numbers lines from the excerpt’s first, and adds none for a line break at the end', () => {
    expect(codeLines({ from: 41, text: 'a\r\n\r\nb\r\n' }).map((line) => [line.number, line.text])).toEqual([[41, 'a'], [42, ''], [43, 'b']]);
    expect(codeLines({ from: 1, text: '' })).toEqual([{ number: 1, text: '' }]);
  });

  it('keeps tokens that add up to the line, and drops ones that do not', () => {
    const [good, bad, none] = codeLines({ from: 1, text: `${LINE}\n${LINE}\n${LINE}`, tokens: [TOKENS, TOKENS.slice(1)] });
    expect(good!.tokens).toBe(TOKENS);
    expect(bad).not.toHaveProperty('tokens');
    expect(none).not.toHaveProperty('tokens');
  });
});

describe('codePieces', () => {
  const cut = (picks?: CodeColumns[], tokens?: CodeToken[]) => codePieces({ text: LINE, tokens }, picks).map(({ text, role, pick }) => [text, role, pick]);

  it('leaves a plain line whole', () => {
    expect(cut()).toEqual([[LINE, undefined, undefined]]);
  });

  it('cuts a token where a pick starts or ends inside it, and keeps its role on both sides', () => {
    expect(cut([[9, 17]], TOKENS)).toEqual([
      ['return', 'keyword', undefined], [' ', undefined, undefined], ['to', 'function', undefined],
      ['tal', 'function', 0], ['(rows', 'punctuation', 0], [');', 'punctuation', undefined],
    ]);
  });

  it('gives an overlap to the first pick, and copes with columns that are off the line or backwards', () => {
    expect(cut([[0, 6], [3, 8]])).toEqual([['return', undefined, 0], [' t', undefined, 1], ['otal(rows);', undefined, undefined]]);
    expect(cut([[-4, 2], [5, 5], [9, 3], [15, 99]])).toEqual([['re', undefined, 0], ['turn total(ro', undefined, undefined], ['ws);', undefined, 3]]);
  });

  it('never loses or adds a character', () => {
    for (let start = -1; start <= LINE.length + 1; start += 1) {
      for (let end = start; end <= LINE.length + 2; end += 1) {
        expect(codePieces({ text: LINE, tokens: TOKENS }, [[start, end], [4, 9]]).map((piece) => piece.text).join('')).toBe(LINE);
      }
    }
  });
});

describe('groupReferences', () => {
  it('keeps files in the order given and lines in the order of the file', () => {
    const groups = groupReferences([
      { path: 'b', line: 9, text: 'nine' }, { path: 'a', line: 1, text: 'one' }, { path: 'b', line: 2, text: 'two' },
    ]);
    expect(groups.map((group) => [group.path, group.count, group.lines.map((line) => line.number)])).toEqual([['b', 2, [2, 9]], ['a', 1, [1]]]);
  });

  it('leaves out the space at the start, and moves the columns and tokens with it', () => {
    const [group] = groupReferences([
      { path: 'a', line: 1, text: '    total(rows)', columns: [10, 14], tokens: [{ text: '  ' }, { text: '  total', role: 'function' }, { text: '(rows)' }] },
      { path: 'a', line: 1, text: '    total(rows)', columns: [4, 9] },
    ]);
    expect(group).toEqual({ path: 'a', count: 2, lines: [{ number: 1, text: 'total(rows)', tokens: [{ text: 'total', role: 'function' }, { text: '(rows)' }], columns: [[0, 5], [6, 10]] }] });
  });
});
