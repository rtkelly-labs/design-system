/**
 * This oracle owns the promise that a program's output is drawn as the program
 * asked, checked on the pieces `readOutput(source)` returns. It owns `restyle`,
 * `colourOf` and `classesOf` in `src/lib/terminalText.ts`.
 *
 * ```ts
 * readOutput('\u001b[31mno') // → 'no' in text-intent-danger
 * readOutput('\u001b[4:3mno') // → 'no' underlined, and not italic
 * readOutput('\u001b[1;4m\u001b[4:0mno') // → 'no' in bold, its underline gone
 * readOutput('\u001b[58;5;1mno') // → 'no' as it was: only the line under it has a colour
 * readOutput('\u001b[4;38:2::255:0:0mno') // → 'no' underlined: a colour past the sixteen has no role
 * ```
 *
 * `\u001b[4:3m` asks for a wavy underline. It has two numbers in it, and `3`
 * alone means italic, so is the text italic? A reader that takes every number
 * for a code says yes, and the page shows a style nobody asked for.
 *
 * Two parts decide how a word is drawn. An *instruction* is one thing the
 * program asks for, and may take several numbers to write: `1`, `4:3`,
 * `38;5;9`, `38:2::255:0:0`. The *style* is what the instructions so far add up
 * to, and it lasts over the ends of lines.
 *
 * For every output, each word has the attributes that the last instruction to
 * mention them left: "drawn as the program asked". The numbers inside an
 * instruction belong to it, whether `;` or `:` joins them, and are never codes
 * of their own. `4:0` takes the underline off, and `4:1` to `4:5` are kinds of
 * underline, which here are one. The colour after `58` is the underline's and
 * leaves the text alone. When this breaks, a warning loses its colour or a
 * plain word turns bold.
 *
 * For every output, the sixteen colours are drawn as roles, in whichever of
 * their forms they are written, and "colours past the sixteen have no role, so
 * they are left out": such a colour also ends the one before it. Reversed text
 * is its ink made a ground.
 *
 * The model never sees an escape. Histories are lists of words with the
 * instructions before each, and the model finds the last instruction that
 * mentions an attribute; only the driver's input has them written as codes. The
 * driver records each line's pieces. They are compared a character at a time,
 * and classes as sets: where a line is cut, and the order of its classes, draw
 * nothing.
 *
 * Limits. `21` is outside: terminals disagree on whether it underlines twice or
 * ends bold. So are malformed codes, every escape that is not a style, carriage
 * returns, and what a line without colours is taken for: `terminalText.test.ts`
 * has those.
 */
import { differs, oracleProperty, pass } from '@tanstack/oracles';
import fc from 'fast-check';
import { readOutput } from './terminalText';

// ── What a program can ask for ──────────────────────────────────────────────

/** How one of the sixteen colours is written: `31` or `91`, `38;5;1`, or `38:5:1`. */
type Form = 'code' | ';' | ':';

type Instruction =
  | { ask: 'reset' | 'bold' | 'dim' | 'italic' | 'underline' | 'inverse' | 'strike' | 'weight off' | 'italic off' | 'underline off' | 'inverse off' | 'strike off' | 'ink off' | 'ground off' | 'line colour off' }
  | { ask: 'line'; style: 0 | 1 | 2 | 3 | 4 | 5 }
  | { ask: 'role'; of: 'ink' | 'ground'; colour: number; bright: boolean; form: Form }
  | { ask: 'no role'; of: 'ink' | 'ground' | 'line'; colour: { entry: number } | { rgb: [number, number, number] }; form: ';' | ':' | '::' };

interface Word {
  after: Instruction[];
  text: string;
  /** Whether the word is the last on its line. */
  ends: boolean;
}

// ── How it is written ───────────────────────────────────────────────────────

const CODES = {
  reset: '0', bold: '1', dim: '2', italic: '3', underline: '4', inverse: '7', strike: '9',
  'weight off': '22', 'italic off': '23', 'underline off': '24', 'inverse off': '27', 'strike off': '29',
  'ink off': '39', 'ground off': '49', 'line colour off': '59',
} as const;

function written(instruction: Instruction): string {
  if (instruction.ask === 'line') return `4:${instruction.style}`;
  if (instruction.ask === 'role') {
    const { of, colour, bright, form } = instruction;
    if (form === 'code') return String((of === 'ink' ? 30 : 40) + (bright ? 60 : 0) + colour);
    return [of === 'ink' ? 38 : 48, 5, colour + (bright ? 8 : 0)].join(form);
  }
  if (instruction.ask === 'no role') {
    const { of, colour, form } = instruction;
    const start = { ink: 38, ground: 48, line: 58 }[of];
    const joint = form === '::' ? ':' : form;
    if ('entry' in colour) return [start, 5, colour.entry].join(joint);
    // With colons there may be a colour space before the red. Programs leave it empty: `38:2::r:g:b`.
    return [start, 2, ...(form === '::' ? [''] : []), ...colour.rgb].join(joint);
  }
  return CODES[instruction.ask];
}

const sourceOf = (words: readonly Word[]) =>
  words.map(({ after, text, ends }) => `${after.length ? `\u001b[${after.map(written).join(';')}m` : ''}${text}${ends ? '\n' : ''}`).join('');

// ── What it means ───────────────────────────────────────────────────────────

interface Attributes {
  bold: boolean;
  dim: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  inverse: boolean;
  ink: number | 'none';
  ground: number | 'none';
}

const PLAIN: Attributes = { bold: false, dim: false, italic: false, underline: false, strike: false, inverse: false, ink: 'none', ground: 'none' };

/** The attributes an instruction mentions, and what it leaves them as. */
function mentions(instruction: Instruction): Partial<Attributes> {
  switch (instruction.ask) {
    case 'reset': return PLAIN;
    case 'bold': return { bold: true };
    case 'dim': return { dim: true };
    case 'italic': return { italic: true };
    case 'underline': return { underline: true };
    case 'inverse': return { inverse: true };
    case 'strike': return { strike: true };
    case 'weight off': return { bold: false, dim: false };
    case 'italic off': return { italic: false };
    case 'underline off': return { underline: false };
    case 'inverse off': return { inverse: false };
    case 'strike off': return { strike: false };
    case 'ink off': return { ink: 'none' };
    case 'ground off': return { ground: 'none' };
    case 'line colour off': return {};
    case 'line': return { underline: instruction.style !== 0 };
    case 'role': return { [instruction.of]: instruction.colour };
    case 'no role': return instruction.of === 'line' ? {} : { [instruction.of]: 'none' };
  }
}

/** The roles, in the order of the eight colours: "red is a failure, not a hue". */
const INK = ['text-content-muted', 'text-intent-danger', 'text-intent-success', 'text-intent-warning', 'text-accent-primary', 'text-accent-tertiary', 'text-accent-primary', 'text-content-primary'];
const GROUND = [
  'bg-surface-raised text-content-primary', 'bg-intent-danger text-content-inverse', 'bg-intent-success text-content-inverse',
  'bg-status-ground-warning text-status-ink-warning', 'bg-accent-primary text-content-inverse', 'bg-accent-tertiary text-content-inverse',
  'bg-accent-primary text-content-inverse', 'bg-content-primary text-surface-base',
];

function classesFor(told: readonly Instruction[]): string[] {
  const last = <Name extends keyof Attributes>(name: Name): Attributes[Name] => {
    const mention = told.map(mentions).reverse().find((attributes) => name in attributes);
    return (mention?.[name] ?? PLAIN[name]) as Attributes[Name];
  };
  const ink = last('ink');
  const ground = last('ground');
  const colour = () => {
    if (ground !== 'none') return GROUND[ground]!;
    if (last('inverse')) return ink === 'none' ? 'bg-content-primary text-surface-base' : GROUND[ink]!;
    if (ink !== 'none') return INK[ink]!;
    return last('dim') ? 'text-content-muted' : '';
  };
  return [
    ...colour().split(' '),
    last('bold') ? 'font-bold' : '', last('italic') ? 'italic' : '', last('underline') ? 'underline' : '', last('strike') ? 'line-through' : '',
  ].filter((name) => name !== '').sort();
}

/** One line, a character at a time: where a line is cut into pieces is nobody's promise. */
type Drawn = Array<[character: string, classes: string]>;

function drawn(words: readonly Word[]): Drawn[] {
  const lines: Drawn[] = [[]];
  words.forEach(({ text, ends }, at) => {
    const classes = classesFor(words.slice(0, at + 1).flatMap((word) => word.after)).join(' ');
    lines.at(-1)!.push(...Array.from(text, (character): [string, string] => [character, classes]));
    if (ends && at < words.length - 1) lines.push([]);
  });
  return lines;
}

// ── Histories ───────────────────────────────────────────────────────────────

const simple: fc.Arbitrary<Instruction> = fc.record({ ask: fc.constantFrom(...(Object.keys(CODES) as Array<keyof typeof CODES>)) });
const line: fc.Arbitrary<Instruction> = fc.record({ ask: fc.constant('line' as const), style: fc.constantFrom(0 as const, 1 as const, 2 as const, 3 as const, 4 as const, 5 as const) });
const role: fc.Arbitrary<Instruction> = fc.record({
  ask: fc.constant('role' as const),
  of: fc.constantFrom('ink' as const, 'ground' as const),
  colour: fc.integer({ min: 0, max: 7 }),
  bright: fc.boolean(),
  form: fc.constantFrom<Form>('code', ';', ':'),
});
const noRole: fc.Arbitrary<Instruction> = fc.record({
  ask: fc.constant('no role' as const),
  of: fc.constantFrom('ink' as const, 'ground' as const, 'line' as const),
  colour: fc.oneof(
    fc.record({ entry: fc.integer({ min: 16, max: 255 }) }),
    // Small numbers, which would each be a code if they were read as one.
    fc.record({ rgb: fc.tuple(fc.integer({ min: 0, max: 49 }), fc.integer({ min: 0, max: 49 }), fc.integer({ min: 0, max: 255 })) }),
  ),
  form: fc.constantFrom(';' as const, ':' as const, '::' as const),
});
const instruction = fc.oneof({ weight: 3, arbitrary: simple }, line, { weight: 2, arbitrary: role }, noRole);
const word: fc.Arbitrary<Word> = fc.record({
  after: fc.array(instruction, { maxLength: 5 }),
  text: fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f', ' two words '),
  ends: fc.boolean(),
});

const say = (text: string, ...after: Instruction[]): Word => ({ after, text, ends: false });
const red: Instruction = { ask: 'role', of: 'ink', colour: 1, bright: false, form: 'code' };

oracleProperty({
  id: 'terminal-drawn-as-asked',
  owns: ['src/lib/terminalText.ts#restyle', 'src/lib/terminalText.ts#colourOf', 'src/lib/terminalText.ts#classesOf'],
  law: {
    statement:
      'For every output, each word has the attributes the last instruction to mention them left, the numbers inside an instruction are not codes of their own, and the sixteen colours are drawn as their roles.',
    authority:
      'src/lib/terminalText.ts: "ANSI colours are kept, as roles. Such a line is drawn as the program asked", and "Colours past the sixteen have no role, so they are left out". What a sequence asks for is ECMA-48 (SGR) and ITU-T T.416 for `:`; xterm.js reads these the same.',
    limits: 'Code 21, malformed codes, carriage returns, escapes that are not styles, and how a line without colours went.',
  },
  histories: {
    arbitrary: fc.array(word, { minLength: 1, maxLength: 6 }),
    states: ['a kind of underline', 'an underline taken off by 4:0', 'a colour for the underline', 'a full colour in colons', 'a colour with no role ends one with', 'reversed', 'a style kept over a line end'],
    runs: 300,
    fixedSeeds: [1],
    constructed: [
      { name: 'a wavy underline', enters: ['a kind of underline'], build: (base) => [say('a', { ask: 'line', style: 3 }), ...base.slice(0, 4)] },
      { name: 'an underline taken off, its colour kept', enters: ['an underline taken off by 4:0'], build: (base) => [say('a', red, { ask: 'underline' }), say('b', { ask: 'line', style: 0 }), ...base.slice(0, 3)] },
      { name: 'a red underline', enters: ['a colour for the underline'], build: (base) => [say('a', { ask: 'underline' }, { ask: 'no role', of: 'line', colour: { rgb: [1, 0, 9] }, form: ';' }), ...base.slice(0, 4)] },
      { name: 'a full colour in colons, after bold', enters: ['a full colour in colons'], build: (base) => [say('a', { ask: 'bold' }, { ask: 'no role', of: 'ink', colour: { rgb: [3, 0, 0] }, form: '::' }), ...base.slice(0, 4)] },
      { name: 'red, then a colour with no role', enters: ['a colour with no role ends one with'], build: (base) => [say('a', red), say('b', { ask: 'no role', of: 'ink', colour: { entry: 200 }, form: ';' }), ...base.slice(0, 3)] },
      { name: 'red reversed', enters: ['reversed'], build: (base) => [say('a', { ask: 'inverse' }, red), ...base.slice(0, 4)] },
      { name: 'red over a line end', enters: ['a style kept over a line end'], build: (base) => [{ ...say('a', red), ends: true }, say('b'), ...base.slice(0, 3)] },
    ],
    fixed: [
      { name: 'a red ground in each form', history: (['code', ';', ':'] as const).map((form) => say('a', { ask: 'role', of: 'ground', colour: 1, bright: true, form })) },
      { name: 'the last palette entry with a role, and the first without', history: [
        say('a', { ask: 'role', of: 'ink', colour: 7, bright: true, form: ';' }),
        say('b', { ask: 'no role', of: 'ink', colour: { entry: 16 }, form: ';' }),
      ] },
      { name: 'dim, and dim with a colour', history: [say('a', { ask: 'dim' }), say('b', red), say('c', { ask: 'weight off' })] },
      { name: 'every attribute on, then off one at a time', history: [
        say('a', { ask: 'bold' }, { ask: 'italic' }, { ask: 'underline' }, { ask: 'strike' }, { ask: 'inverse' }),
        say('b', { ask: 'weight off' }), say('c', { ask: 'italic off' }), say('d', { ask: 'underline off' }), say('e', { ask: 'strike off' }), say('f', { ask: 'inverse off' }),
      ] },
      { name: 'a colour for ink and ground, then off', history: [say('a', red, { ask: 'role', of: 'ground', colour: 3, bright: false, form: 'code' }), say('b', { ask: 'ground off' }), say('c', { ask: 'ink off' })] },
    ],
  },
  resolve: (words) => ({ words, source: sourceOf(words) }),
  model: ({ words }) => drawn(words),
  reached: function* ({ words }) {
    const told = words.flatMap(({ after }) => after);
    if (told.some((one) => one.ask === 'line' && one.style > 1)) yield 'a kind of underline';
    if (told.some((one, at) => one.ask === 'line' && one.style === 0 && told[at - 1]?.ask === 'underline')) yield 'an underline taken off by 4:0';
    if (told.some((one) => one.ask === 'no role' && one.of === 'line')) yield 'a colour for the underline';
    if (told.some((one) => one.ask === 'no role' && one.form !== ';' && 'rgb' in one.colour)) yield 'a full colour in colons';
    if (told.some((one, at) => one.ask === 'no role' && one.of !== 'line' && told.slice(0, at).some((before) => before.ask === 'role' && before.of === one.of))) yield 'a colour with no role ends one with';
    if (told.some((one) => one.ask === 'inverse')) yield 'reversed';
    if (words.some(({ after, ends }, at) => ends && after.length > 0 && at < words.length - 1)) yield 'a style kept over a line end';
  },
  driver: ({ source }, observe) => {
    try {
      observe('lines', readOutput(source).map(({ pieces }) => pieces));
    } catch (error) {
      observe('threw', String(error));
    }
  },
  check: (_plan, observations, expected) => {
    const threw = observations.find((o) => o.checkpoint === 'threw')?.value;
    if (threw !== undefined) return differs('threw', 'drawn as asked', threw, 'nothing') ?? pass;
    const lines = observations.find((o) => o.checkpoint === 'lines')?.value as ReturnType<typeof readOutput>[number]['pieces'][];
    const seen = lines.map((pieces) => pieces.flatMap(({ text, className }) => {
      const classes = String(className).split(' ').filter((name) => name !== '').sort().join(' ');
      return Array.from(text, (character) => [character, classes]);
    }));
    return differs('lines', 'drawn as asked', seen, expected) ?? pass;
  },
  calibrations: [
    {
      name: 'a wavy underline read as italic too',
      law: 'drawn as asked',
      history: { constructed: 'a wavy underline' },
      corrupt: (trace) => trace.map((o) => ({ ...o, value: (o.value as Array<Array<{ text: string; className: string }>>).map((pieces, row) => pieces.map((piece, at) => (row + at === 0 ? { ...piece, className: `italic ${piece.className}` } : piece))) })),
    },
    {
      name: 'the colour lost at a line end',
      law: 'drawn as asked',
      history: { constructed: 'red over a line end' },
      corrupt: (trace) => trace.map((o) => ({ ...o, value: (o.value as Array<Array<{ text: string; className: string }>>).map((pieces, row) => (row === 1 ? pieces.map((piece, at) => (at === 0 ? { ...piece, className: '' } : piece)) : pieces)) })),
    },
  ],
});
