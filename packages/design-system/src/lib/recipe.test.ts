import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTROL_SIZES } from '../theme/media';
import { cn, recipe } from './recipe';

/**
 * The control scale's utilities are names the class merger does not know
 * (ADR 0011). Without the merge config, `text-control-md` is read as a colour
 * and silently dropped beside `text-content-primary`.
 */
describe('the control scale through the class merger', () => {
  const control = recipe({ base: 'h-control-md px-control-md text-control-md text-content-primary' });

  it('keeps a control size beside a text colour', () => {
    expect(control()).toContain('text-control-md');
    expect(control()).toContain('text-content-primary');
    expect(cn('text-control-sm', 'text-content-primary')).toBe('text-control-sm text-content-primary');
  });

  it("lets a caller's height, padding and size replace the step's", () => {
    expect(control({ class: 'h-8 px-2 text-xs' }).split(' ')).toEqual(['text-content-primary', 'h-8', 'px-2', 'text-xs']);
    expect(cn('h-control-md', 'h-control-sm')).toBe('h-control-sm');
    expect(cn('size-control-md-glyph', 'size-4')).toBe('size-4');
  });

  it('names only utilities theme.css backs', () => {
    // A class with no theme key behind it compiles to nothing, and a test that
    // only reads class strings would still pass.
    const css = readFileSync(resolve(process.cwd(), 'src/theme.css'), 'utf8');
    for (const size of CONTROL_SIZES) {
      for (const key of [
        `--height-control-${size}:`,
        `--width-control-${size}:`,
        `--min-width-control-${size}:`,
        `--padding-control-${size}:`,
        `--text-control-${size}:`,
        `--text-control-${size}--line-height:`,
        `--size-control-${size}-glyph:`,
      ]) {
        expect(css, key).toContain(key);
      }
    }
  });

  it('backs every control utility a component writes with the namespace Tailwind reads it from', () => {
    // Which theme namespace each utility reads is Tailwind's, not ours: `min-w-`
    // reads `--min-width-*` and never `--width-*`, so `min-w-control-md` with
    // only a width key compiled to nothing. Each prefix is mapped here as
    // Tailwind 4 resolves it.
    const NAMESPACE: Record<string, string> = {
      h: 'height',
      'min-h': 'height',
      w: 'width',
      'min-w': 'min-width',
      px: 'padding',
      text: 'text',
      size: 'size',
    };
    const css = readFileSync(resolve(process.cwd(), 'src/theme.css'), 'utf8');
    const dir = resolve(process.cwd(), 'src/components');
    const used = new Set<string>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))) {
      for (const m of readFileSync(resolve(dir, file), 'utf8').matchAll(/\b(min-h|min-w|h|w|px|text|size)-(control-[a-z]+(?:-glyph)?)\b/g)) {
        used.add(`${m[1]}-${m[2]}`);
      }
    }
    expect(used.size).toBeGreaterThan(10);
    for (const utility of used) {
      const [, prefix, key] = /^(min-h|min-w|h|w|px|text|size)-(.+)$/.exec(utility)!;
      expect(css, `${utility} needs --${NAMESPACE[prefix!]}-${key}`).toContain(`--${NAMESPACE[prefix!]}-${key}:`);
    }
  });
});

describe('recipe', () => {
  const card = recipe({
    slots: { root: 'p-4 text-sm', title: 'font-bold' },
    variants: {
      size: { sm: { root: 'p-2' }, lg: { root: 'p-8', title: 'text-lg' } },
      open: { true: { root: 'flex' }, false: { root: 'hidden' } },
      columns: { 1: {}, 2: { root: 'grid-cols-2' } },
    },
    compoundVariants: [{ size: ['sm', 'lg'], open: true, class: { root: 'p-0' } }],
    defaultVariants: { size: 'lg' },
  });

  it('resolves base, variants, compound variants and the caller, later over earlier', () => {
    expect(card({ size: 'sm' }).root()).toBe('text-sm p-2 hidden');
    expect(card({ size: 'sm', open: true }).root()).toBe('text-sm flex p-0');
    expect(card({ size: 'sm', open: true }).root({ class: 'p-1 block' })).toBe('text-sm p-1 block');
    expect(card().root({ className: ['p-1', false, ['m-1']] })).toBe('text-sm hidden p-1 m-1');
  });

  it('takes the default for a choice left out or undefined, and false where there is none', () => {
    expect(card().title()).toBe('font-bold text-lg');
    expect(card({ size: undefined }).title()).toBe('font-bold text-lg');
    expect(card({ size: 'sm' }).root()).toContain('hidden');
  });

  it('takes a number for a numbered variant', () => {
    expect(card({ columns: 2 }).root()).toContain('grid-cols-2');
  });

  it('lets one element differ from the choices of the rest', () => {
    const styles = card({ size: 'sm' });
    expect(styles.root({ open: true, class: 'm-1' })).toBe('text-sm flex p-0 m-1');
    // Undefined is not a choice, so the component's stands.
    expect(styles.root({ size: undefined })).toBe('text-sm p-2 hidden');
    expect(styles.root()).toBe('text-sm p-2 hidden');
  });

  it("does not carry one caller's class over to the next", () => {
    expect(card().title({ class: 'font-normal' })).toBe('text-lg font-normal');
    expect(card().title()).toBe('font-bold text-lg');
  });

  it('returns a string for a recipe of one element', () => {
    const tag = recipe({ base: 'px-2', variants: { tone: { loud: 'px-4 font-bold' } }, compoundVariants: [{ tone: 'loud', class: 'uppercase' }] });
    expect(tag()).toBe('px-2');
    expect(tag({ tone: 'loud', class: 'px-0' })).toBe('font-bold uppercase px-0');
  });

  it("extends another recipe's slots, variants and defaults", () => {
    const wide = recipe({ extend: card, slots: { root: 'p-6', foot: 'mt-2' }, variants: { open: { true: { foot: 'flex' } } } });
    expect(wide({ size: 'sm', open: true }).root()).toBe('text-sm flex p-0');
    expect(wide({ open: true }).foot()).toBe('mt-2 flex');
    expect(wide().title()).toBe('font-bold text-lg');
    expect(card({ open: true }).root()).toBe('text-sm flex p-0');
  });

  it('refuses a slot, a variant or a value it does not have', () => {
    // @ts-expect-error -- no such slot
    recipe({ slots: { root: '' }, variants: { on: { true: { rot: '' } } } });
    // @ts-expect-error -- no such value
    recipe({ slots: { root: '' }, variants: { on: { true: {} } }, defaultVariants: { on: 'yes' } });
    // @ts-expect-error -- no such value
    card({ size: 'xl' });
    // @ts-expect-error -- no such variant
    card({ sise: 'sm' });
  });
});

describe('cn', () => {
  it('lets the last of two conflicting classes win, whatever it is given', () => {
    expect(cn('p-2', ['p-4', [null, 'm-1']], false, undefined, 0)).toBe('p-4 m-1');
    expect(cn()).toBe('');
  });

  it('puts each of our scales in the group it competes in', () => {
    expect(cn('shadow-hard-md', 'shadow-none')).toBe('shadow-none');
    expect(cn('hover:shadow-hard-accent-primary', 'hover:shadow-none')).toBe('hover:shadow-none');
    expect(cn('text-xs font-mono uppercase type-strong', 'type-body')).toBe('type-body');
    expect(cn('type-body', 'type-strong', 'text-content-muted')).toBe('type-body type-strong text-content-muted');
    expect(cn('type-strong', 'font-normal')).toBe('font-normal');
  });
});
