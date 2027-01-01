import { describe, expect, it } from 'vitest';
import { scanOverrideRules } from './overrideRules';

const PARTS = {
  slots: new Set(['button', 'badge', 'card', 'card-title']),
  looks: new Map([['Button', new Set(['ground', 'border', 'padding-x'])], ['Card', new Set(['border', 'padding-x', 'padding-y'])]]),
};
const css = (source: string) => scanOverrideRules('a.css', source, PARTS).map((f) => f.match);
const tsx = (source: string) => scanOverrideRules('a.tsx', source, PARTS).map((f) => f.match);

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
    expect(scanOverrideRules('a.html', '<!--\n<i style="--ds-space-1: 0"></i>\n-->', PARTS)).toEqual([]);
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

describe('restyledComponent', () => {
  const app = (jsx: string) => tsx(`import { Button as Go, Card, Menu, SearchIcon } from '@umbound/design-system';\n${jsx}`);

  it('finds a class that writes over a look the component sets', () => {
    expect(app('<Go className="w-full bg-surface-raised px-2">a</Go>')).toEqual(['<Button> bg-surface-raised', '<Button> px-2']);
    expect(app('<Card\n  id="a"\n  className="p-4!"\n/>')).toEqual(['<Card> p-4!']);
    expect(app("<Card className={cn('mt-2', open && 'lg:border-2', `pt-1 ${tight ? 'pb-0' : ''}`)} />")).toEqual(['<Card> lg:border-2', '<Card> pt-1', '<Card> pb-0']);
    expect(app("<Card className={size === 'large' ? 'p-4' : 'p-2'} />")).toEqual(['<Card> p-4', '<Card> p-2']);
    expect(app('<Card onClick={() => a > b} className="[padding:0]" />')).toHaveLength(1);
  });

  it('leaves a class that places or sizes it, or sets what it leaves alone', () => {
    expect(app('<Go className="ml-auto h-9 w-full max-sm:hidden text-center">a</Go>')).toEqual([]);
    expect(app('<Go className="py-2 type-strong">a</Go> <SearchIcon className="text-content-muted" />')).toEqual([]);
    expect(app('<Card className="[&_svg]:p-2 before:border" />')).toEqual([]);
    expect(app("<Card className={size === 'p-4' ? 'w-4' : border} />")).toEqual([]);
  });

  it("leaves another element's class, and a component that is the consumer's own", () => {
    expect(app(`<Card title={<b className="p-4">Don't</b>}><i className="p-4" /></Card>`)).toEqual([]);
    expect(app('<Menu trigger={<Go className="border-0">a</Go>} />')).toEqual(['<Button> border-0']);
    expect(tsx('import { Card } from "./ui";\n<Card className="p-4" />')).toEqual([]);
  });
});

it('says which line, in a stylesheet, a component and a page with styles', () => {
  const line = (file: string, source: string) => scanOverrideRules(file, source, PARTS).map((f) => f.line);
  expect(line('a.css', '/* a\n b */\n:root {\n  --ds-space-1: 0;\n}')).toEqual([4]);
  expect(line('a.tsx', '/* a */\n\nconst a = { "--ds-space-1": 0 };')).toEqual([3]);
  expect(line('a.html', '<p>a</p>\n<style>\n[data-slot=card] { color: red }\n</style>\n<i style="--ds-space-1: 0"></i>')).toEqual([3, 5]);
  const style = '<style>\n[data-slot=card] { color: red }\n</style>\n';
  expect(line('a.html', style + style)).toEqual([2, 5]);
});
