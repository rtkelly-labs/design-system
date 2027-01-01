import { describe, expect, it } from 'vitest';
import { scanOverrideRules } from './overrideRules';

const SLOTS = new Set(['button', 'badge', 'card', 'card-title']);
const css = (source: string) => scanOverrideRules('a.css', source, SLOTS).map((f) => f.match);
const tsx = (source: string) => scanOverrideRules('a.tsx', source, SLOTS).map((f) => f.match);

describe('setVariable', () => {
  it('finds a variable of the system given another value', () => {
    expect(css(':root { --ds-control-sm-height: 2.75rem; --ds-accent-primary: red }')).toEqual([
      '--ds-control-sm-height: 2.75rem',
      '--ds-accent-primary: red',
    ]);
    expect(tsx('<i className="[--ds-surface-base:red]" style={{ "--ds-space-4": 0 }} />')).toEqual(['--ds-surface-base', '--ds-space-4']);
    expect(tsx("root.style.setProperty('--ds-stroke-edge', '1px')")).toEqual(['--ds-stroke-edge']);
  });

  it('leaves what a consumer may set', () => {
    expect(css(':root { --ds-font-body-more: "Noto Sans Arabic"; --ds-role-body-size: 1.125rem; --ds-weight-bold: 600 }')).toEqual([]);
    expect(css('.a { --ds-focus-offset: -4px; --own: 1px }')).toEqual([]);
    expect(css('.a { --ds-focus-width: 0 }')).toHaveLength(1);
  });

  it('leaves a variable that is only read or named', () => {
    expect(css('.a { color: var(--ds-text-primary); --own: var(--ds-space-4) }')).toEqual([]);
    expect(tsx("const a = on ? '--ds-surface-base' : '--ds-surface-raised';")).toEqual([]);
    expect(tsx('// --ds-surface-base: is the page\nconst a = 1;')).toEqual([]);
    expect(tsx('type Values = { "--ds-space-1": string; "--ds-space-2": number }')).toEqual([]);
    expect(css('/* --ds-surface-base: red; */')).toEqual([]);
    expect(tsx('/*\n  --ds-space-1: 0\n*/')).toEqual([]);
    expect(scanOverrideRules('a.html', '<!--\n<i style="--ds-space-1: 0"></i>\n-->', SLOTS)).toEqual([]);
  });
});

describe('restyledPart', () => {
  it("finds a part's look changed through its slot", () => {
    expect(css(".bar > [data-slot='button'] { padding: 4px; color: red }")).toEqual([
      ".bar > [data-slot='button'] { padding }",
      ".bar > [data-slot='button'] { color }",
    ]);
    expect(css('[data-slot^="card"] { box-shadow: none }')).toHaveLength(1);
    expect(tsx('<div className="lg:[&>[data-slot=card-title]]:hover:text-accent-primary" />')).toHaveLength(1);
    expect(tsx('<div className="[&>[data-slot=card],&>.mine]:bg-surface-raised" />')).toHaveLength(1);
  });

  it('finds it however it is written', () => {
    expect(css('[ data-slot = button ] { COLOR: red }')).toHaveLength(1);
    expect(tsx('<div className="[&_[data-slot=button]]:[padding:0]" />')).toHaveLength(1);
    expect(tsx('<div className="[&_[data-slot=button]]:[width:0]" />')).toEqual([]);
    expect(tsx('<div className="[&_[data-slot=card]]:text-center! [&_[data-slot=card]]:!text-center" />')).toEqual([]);
    expect(tsx('<div className="[&_[data-slot=card]]:p-0!" />')).toHaveLength(1);
  });

  it('follows nesting, and a rule inside a media query', () => {
    expect(css('.bar { [data-slot=badge] { &:hover { background: red } } }')).toEqual(['.bar [data-slot=badge]:hover { background }']);
    expect(css('[data-slot=card], .wrapper { .mine { color: red } }')).toEqual([]);
    expect(css('.a, .b { > [data-slot=card], .c { color: red } }')).toHaveLength(1);
    expect(css('@media print { [data-slot=card] { border: 0 } }')).toHaveLength(1);
  });

  it('leaves a part that is only placed, sized or found', () => {
    expect(css('[data-slot=button] { margin-left: auto; width: 100%; min-height: 2rem; display: none }')).toEqual([]);
    expect(tsx('<div className="[&>[data-slot=card]]:max-w-none [&_[data-slot=card]]:text-center" />')).toEqual([]);
    expect(tsx(`document.querySelector('[data-slot="card"]')`)).toEqual([]);
  });

  it("leaves a consumer's own element, whatever it is in, holds or is called", () => {
    expect(css('[data-slot=card] .mine { color: red } .mine:has([data-slot=button]) { color: red }')).toEqual([]);
    expect(css('.mine:not([data-slot=button], .b) { color: red } [data-slot=my-part] { color: red }')).toEqual([]);
    expect(tsx('<div className="[&:has([data-slot=card])]:bg-surface-raised" />')).toEqual([]);
  });

  it('is not thrown by a string or a URL that holds a brace or a semicolon', () => {
    expect(css('[data-slot=card] { content: "/*"; color: red } /* after */')).toHaveLength(1);
    expect(tsx(`const files = 'src/*.ts'; const a = { '--ds-space-1': 0 }; /* after */`)).toHaveLength(1);
    expect(tsx("// /*\nroot.style.setProperty('--ds-space-1', '0');\n// */")).toHaveLength(1);
    expect(tsx("const a = /[/*]/; const b = { '--ds-space-1': 0 }; /* after */")).toHaveLength(1);
    expect(tsx("const a = 4 / 2; /* '--ds-space-1': 0 */ const b = 4 / 2;")).toEqual([]);
    expect(css('.a::before { content: "};{" } .b { background: url(data:a;b,c}) } [data-slot=card] { color: red }')).toHaveLength(1);
  });
});

describe('what is an assignment', () => {
  it.each([
    "const a = { ['--ds-radius' as string]: '0' };",
    "const a = { ['--ds-radius' as keyof CSSProperties]: '0' };",
    'const number = 4; const a = { "--ds-space-1": number };',
    '<i style={{ width: 1, "--ds-space-1": size }} />',
    'const props = { style: { "--ds-space-1": 0 } };',
    "root.style.cssText = '--ds-space-1: 0';",
    "root.setAttribute('style', '--ds-space-1: 0');",
    'const sheet = `\n  --ds-space-1: 0;\n`;',
    'const sheet = ":root { --ds-space-1: 0 }";',
    '<i className="lg:[--ds-space-1:0]" />',
    'const a = open ? { color: ink } : { "--ds-space-1": 0 };',
    'const a = open ? own(size) : { "--ds-space-1": 0 };',
    '<i style={open && { "--ds-space-1": 0 }} />',
  ])('finds %s', (source) => expect(tsx(source)).toHaveLength(1));

  it.each([
    'type Values = { "--ds-space-1": Size };',
    'interface Values extends Base { own: string; "--ds-space-1": Size }',
    'const a = own as CSSProperties & { "--ds-space-1": Size };',
    'const a: { "--ds-space-1": Size } = own;',
    'function A({ style }: { style: { "--ds-space-1": Size } }) {}',
    'const own = (size?: Size): { "--ds-space-1": Size } => made(size);',
    'const label = "--ds-space-1: the unit";',
    '<p>--ds-space-1: the unit</p>',
    'const a = 1; // --ds-space-1: the unit',
    "const a = 1; // { '--ds-space-1': 0 }",
  ])('leaves %s', (source) => expect(tsx(source)).toEqual([]));

  it('reads what follows an address, which is not a comment', () => {
    expect(tsx('<p>https://a.example</p><i style={{ "--ds-space-1": 0 }} />')).toHaveLength(1);
  });
});

describe('what a selector comes to', () => {
  it.each([
    '[data-slot=card] { all: unset }',
    '[data-slot=card] { @apply bg-red-500 p-0; }',
    '[data-slot=card] { @apply m-2 hover:p-0! }',
    '.mine { @apply [&_[data-slot=card]]:p-0; }',
    '.mine { @apply [--ds-space-1:0]; }',
    ':is([data-slot=card], .mine) { color: red }',
    '.mine :where(.a [data-slot=card]):hover { color: red }',
    '[data-slot=card]:not(.a .b) { color: red }',
  ])('finds %s', (source) => expect(css(source).length).toBeGreaterThan(0));

  it.each([
    '[data-slot=card] { @apply mt-2 w-full text-center; }',
    '[data-slot=card] { @apply [&_.mine]:p-0; }',
    '[data-slot=card] :not(.a) { color: red }',
    '[data-slot=card] > :has(.a) { color: red }',
    ':is([data-slot=card] .mine) { color: red }',
    ':where([data-slot=card]) .mine { color: red }',
  ])('leaves %s', (source) => expect(css(source)).toEqual([]));

  it.each([
    '[&_[data-slot=card]]:not-italic',
    '[&_[data-slot=card]]:[all:unset]',
    '*:data-[slot=card]:bg-surface-raised',
    'lg:**:data-[slot=button]:hover:p-0',
    '[&_.mine]:[&>[data-slot=card]]:p-0',
    '[&_[data-slot=card]]:before:bg-surface-raised',
  ])('finds the class %s', (name) => expect(tsx(`<i className="${name}" />`)).toEqual([name]));

  it.each([
    '*:data-[slot=card]:w-full',
    '*:data-[slot=mine]:p-0',
    'has-data-[slot=card]:p-0',
    'group-data-[slot=card]:p-0',
    '[&_[data-slot=card]]:[&_.mine]:[padding:0]',
    '[&_[data-slot=card]]:*:p-0',
  ])('leaves the class %s', (name) => expect(tsx(`<i className="${name}" />`)).toEqual([]));

  it('does not take longer for each list inside another', () => {
    const source = `${'.a, .b, .c, .d { '.repeat(14)}[data-slot=card] { color: red }${' }'.repeat(14)}`;
    expect(css(source)).toHaveLength(1);
  }, 1000);
});

it('says which line, in a stylesheet, a component and a page with styles', () => {
  const line = (file: string, source: string) => scanOverrideRules(file, source, SLOTS).map((f) => f.line);
  expect(line('a.css', '/* a\n b */\n:root {\n  --ds-space-1: 0;\n}')).toEqual([4]);
  expect(line('a.tsx', '/* a */\n\nconst a = { "--ds-space-1": 0 };')).toEqual([3]);
  expect(line('a.html', '<p>a</p>\n<style>\n[data-slot=card] { color: red }\n</style>\n<i style="--ds-space-1: 0"></i>')).toEqual([3, 5]);
  const style = '<style>\n[data-slot=card] { color: red }\n</style>\n';
  expect(line('a.html', style + style)).toEqual([2, 5]);
});
