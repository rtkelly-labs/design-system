import { describe, expect, it } from 'vitest';
import { readOutput, readTranscript } from './terminalText';

const ESC = '\u001b';
const kinds = (source: string) => readOutput(source).map((line) => line.kind);
const textOf = (source: string) => readOutput(source).map((line) => line.pieces.map((piece) => piece.text).join(''));

describe('readOutput: what a line is', () => {
  it.each([
    ['✕ counts every item'],
    ['  × counts every item'],
    ['FAIL src/paginate.test.ts > counts every item'],
    ['error TS2551: Property does not exist'],
    ['src/paginate.ts(13,23): error TS2551: Property does not exist'],
    ['  13:23  error  Unexpected any'],
    ['error: could not compile'],
    ['fatal: not a git repository'],
    ['npm ERR! code ELIFECYCLE'],
    ['TypeError: x is not a function'],
    ['Tests  1 failed, 2 passed'],
  ])('a failure: %s', (line) => expect(kinds(line)).toEqual(['error']));

  it.each([
    ['⚠ 3 packages are deprecated'],
    ['warning: unused variable'],
    ['WARN  deprecated glob@7'],
    ['  24:1  warning  never imported'],
  ])('a warning: %s', (line) => expect(kinds(line)).toEqual(['warning']));

  it.each([
    ['✓ rejects an error: with a colon'],
    ['  ✔ passes'],
    ['PASS src/cursor.test.ts'],
  ])('a pass: %s', (line) => expect(kinds(line)).toEqual(['ok']));

  it.each([
    ['Tests  0 failed, 3 passed'],
    ['0 errors'],
    ['error handling is documented below'],
    ['Failover is on'],
    ['warnings are off'],
    ['  expected undefined to be 120'],
  ])('only output: %s', (line) => expect(kinds(line)).toEqual(['output']));

  it('takes no line for a command or a comment, since a program may print either sign', () => {
    expect(kinds('$ 5\n# heading')).toEqual(['output', 'output']);
  });

  it('drops blank lines round the transcript and keeps those in it', () => {
    expect(textOf('\n\na\r\n\r\nb\n\n')).toEqual(['a', '', 'b']);
  });
});

describe('readOutput: ANSI', () => {
  it('draws colours as roles and prints no code', () => {
    expect(readOutput(`${ESC}[32m✓${ESC}[39m cursor ${ESC}[2m(4)${ESC}[22m`)).toEqual([{
      kind: 'ok',
      coloured: true,
      pieces: [
        { text: '✓', className: 'text-intent-success' },
        { text: ' cursor ', className: '' },
        { text: '(4)', className: 'text-content-muted' },
      ],
    }]);
  });

  it('carries a colour over the end of a line, until it is reset', () => {
    expect(readOutput(`${ESC}[31mone\ntwo${ESC}[0m\nthree`).map((line) => line.pieces[0]?.className)).toEqual(['text-intent-danger', 'text-intent-danger', '']);
  });

  it('keeps a colour set on a blank line it drops from the start', () => {
    const [line, ...rest] = readOutput(`${ESC}[1m\n${ESC}[31m\nfailed\n${ESC}[0m`);
    expect(line).toEqual({ kind: 'output', coloured: true, pieces: [{ text: 'failed', className: 'text-intent-danger type-strong' }] });
    expect(rest).toEqual([]);
  });

  it('is not coloured by weight or a line under it, so how it went still decides', () => {
    expect(readOutput(`${ESC}[1mFAIL${ESC}[22m a.test.ts`)).toEqual([{
      kind: 'error',
      coloured: false,
      pieces: [{ text: 'FAIL', className: 'type-strong' }, { text: ' a.test.ts', className: '' }],
    }]);
    expect(readOutput(`✓ ${ESC}[4mcursor${ESC}[24m`)[0]?.pieces).toEqual([
      { text: '✓', className: 'text-intent-success' },
      { text: ' ', className: '' },
      { text: 'cursor', className: 'underline' },
    ]);
  });

  it('forgets the colour of a drawing that was drawn over, and keeps one still on', () => {
    const coloured = (source: string) => readOutput(source).map((line) => [line.kind, line.coloured]);
    expect(coloured(`${ESC}[32m10%${ESC}[0m\rerror: failed`)).toEqual([['error', false]]);
    expect(coloured(`${ESC}[32m10%\rerror: failed`)).toEqual([['error', true]]);
  });

  it('makes a ground of a background, or of reversed ink', () => {
    const danger = 'bg-intent-danger text-content-inverse';
    expect(readOutput(`${ESC}[41m A ${ESC}[0m${ESC}[7;31m B ${ESC}[0m${ESC}[7m C `)[0]?.pieces.map((piece) => piece.className))
      .toEqual([danger, danger, 'bg-content-primary text-surface-base']);
  });

  it('reads the first sixteen of the 256 colours, and leaves out one with no role', () => {
    expect(readOutput(`${ESC}[38;5;9ma${ESC}[38;5;200mb${ESC}[38;2;1;31;3mc${ESC}[1md`)[0]?.pieces.map((piece) => piece.className))
      .toEqual(['text-intent-danger', '', '', 'type-strong']);
  });

  // Each of these was read as the codes its numbers look like: 3 is italic, 0 resets, 1 is bold.
  it.each([
    ['a kind of underline is an underline', '4:3', 'underline'],
    ['4:0 takes off the underline alone', '31;1;4;4:0', 'text-intent-danger type-strong'],
    ['an underline’s palette colour is not the text’s', '31;58;5;1', 'text-intent-danger'],
    ['… nor is its full colour, and what follows is read', '58;2;1;0;3;9', 'line-through'],
    ['… nor either in colons', '31;58:5:4;58:2::1:0:3', 'text-intent-danger'],
    ['a palette colour in colons, and what follows', '38:5:9;1', 'text-intent-danger type-strong'],
    ['a full colour in colons has no role', '4;38:2::255:0:0;1', 'type-strong underline'],
    ['a ground in colons', '48:5:15;4', 'bg-content-primary text-surface-base underline'],
    ['the last of the sixteen has a role, and what follows is read', '38;5;15;4', 'text-content-primary underline'],
    ['… and the first past them has none', '31;38;5;16', ''],
    ['a colour is seen over dim, and 22 ends both weights', '1;2;31;22;3', 'text-intent-danger italic'],
    ['dim alone is ended by 22', '1;2;22', ''],
    ['a colour outranks dim', '2;32', 'text-intent-success'],
  ])('%s: %s', (_, codes, className) => {
    expect(readOutput(`${ESC}[${codes}mx`)[0]?.pieces).toEqual([{ text: 'x', className }]);
  });

  it('leaves out every other escape: cursor moves, titles, links', () => {
    expect(textOf(`${ESC}[2K${ESC}[1Ga${ESC}]0;title\u0007b${ESC}]8;;https://example.com${ESC}\\link${ESC}]8;;${ESC}\\${ESC}[?25l`)).toEqual(['ablink']);
  });

  it('keeps only the last drawing of a line that redraws itself', () => {
    expect(textOf(`10%\r${ESC}[32m55%\r100%${ESC}[0m\r\ndone`)).toEqual(['100%', 'done']);
  });
});

describe('readTranscript', () => {
  it('commands lose their prompt, and only the prompt it was given is one', () => {
    expect(readTranscript('❯ build\n$ 5', '❯').map((line) => [line.kind, line.pieces[0]?.text])).toEqual([['command', 'build'], ['output', '$ 5']]);
  });

  it('reads # as a comment, and the rest as output', () => {
    expect(readTranscript('# note\n$\n✕ no').map((line) => line.kind)).toEqual(['comment', 'command', 'error']);
  });
});
