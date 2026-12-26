import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import { cn } from './lib/recipe';
import { CONTROL_SIZES, CONTROL_SIZE_ATTRIBUTE } from './theme/media';

/**
 * The inherited control step (ADR 0012), compiled for real.
 *
 * A container declares `data-control-size` and every control inside it given no
 * `size` takes that step. That only works if the current-step utilities read
 * `--ds-control-height` *where they are used*. Declared through a plain
 * `@theme`, Tailwind would put `--height-control: var(--ds-control-height)` on
 * `:root`, where it resolves once to `md`, and every container would inherit
 * that literal: every control would be `md`, every row would still agree, and
 * no alignment check would notice. So this compiles the consumer's CSS and
 * reads the rules.
 */

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const themeCss = readFileSync(path.join(ROOT, 'src/theme.css'), 'utf8');

async function loadStylesheet(id: string, base: string) {
  const file = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : path.resolve(base, id);
  return { path: file, base: path.dirname(file), content: readFileSync(file, 'utf8') };
}

async function build(candidates: string[]) {
  const compiler = await compile('@import "tailwindcss";\n@import "./src/theme.css";\n', { base: ROOT, loadStylesheet });
  return compiler.build(candidates);
}

/** The declarations of one utility's rule. */
function ruleFor(css: string, candidate: string): string {
  const selector = '.' + candidate.replace(/[:[\]]/g, (c) => `\\${c}`);
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no rule for ${candidate}`);
  return css.slice(start, css.indexOf('}', start));
}

describe('the inherited control step', () => {
  it('compiles every current-step utility to the variable a container re-declares', async () => {
    const css = await build(['h-control', 'w-control', 'min-w-control', 'min-h-control', 'px-control', 'text-control', 'size-control-glyph', 'gap-control']);
    expect(ruleFor(css, 'h-control')).toContain('height: var(--ds-control-height)');
    expect(ruleFor(css, 'w-control')).toContain('width: var(--ds-control-height)');
    expect(ruleFor(css, 'min-h-control')).toContain('min-height: var(--ds-control-height)');
    expect(ruleFor(css, 'min-w-control')).toContain('min-width: var(--ds-control-height)');
    expect(ruleFor(css, 'px-control')).toContain('var(--ds-control-inset)');
    expect(ruleFor(css, 'text-control')).toContain('font-size: var(--ds-control-size)');
    expect(ruleFor(css, 'text-control')).toContain('var(--ds-control-leading)');
    expect(ruleFor(css, 'size-control-glyph')).toContain('var(--ds-control-glyph)');
    expect(ruleFor(css, 'gap-control')).toContain('gap: var(--ds-control-gap)');
  });

  it('compiles the arbitrary classes the composition layer writes', async () => {
    const field = '[&>:not(:has([data-slot=field-label]))]:mt-[calc(var(--ds-role-label-size,0.8125rem)*var(--ds-role-label-leading,1.4)+0.375rem)]';
    const preset = 'px-[max(0.5rem,calc(var(--ds-control-inset)-0.25rem))]';
    const css = await build([field, preset]);
    expect(css).toContain(':not(:has([data-slot=field-label]))');
    expect(css).toContain('margin-top: calc(var(--ds-role-label-size,0.8125rem) * var(--ds-role-label-leading,1.4) + 0.375rem)');
    expect(css).toContain('max(0.5rem, calc(var(--ds-control-inset) - 0.25rem))');
  });

  it('keeps the named steps, gap included', async () => {
    const css = await build(CONTROL_SIZES.flatMap((s) => [`h-control-${s}`, `gap-control-${s}`, `min-w-control-${s}`]));
    for (const size of CONTROL_SIZES) {
      expect(ruleFor(css, `h-control-${size}`)).toContain('height');
      // `min-w-*` reads its own namespace; this compiled to nothing once.
      expect(ruleFor(css, `min-w-control-${size}`)).toContain(`min-width: var(--min-width-control-${size})`);
      expect(ruleFor(css, `gap-control-${size}`)).toContain('gap');
    }
  });

  it('declares md on :root and every step under the attribute, md first', () => {
    const root = themeCss.indexOf(`:root, [${CONTROL_SIZE_ATTRIBUTE}="md"] {`);
    expect(root).toBeGreaterThan(-1);
    for (const size of CONTROL_SIZES) {
      const at = themeCss.indexOf(`[${CONTROL_SIZE_ATTRIBUTE}="${size}"]`);
      expect(at, size).toBeGreaterThan(-1);
      expect(at, `${size} after :root`).toBeGreaterThanOrEqual(root);
      for (const field of ['height', 'inset', 'size', 'leading', 'glyph', 'gap']) {
        expect(themeCss, `${size} ${field}`).toContain(`--ds-control-${field}: var(--ds-control-${size}-${field});`);
      }
    }
  });

  it('lets a size prop override the inherited step through the class merger', () => {
    expect(cn('h-control px-control text-control', 'h-control-lg px-control-lg text-control-lg')).toBe(
      'h-control-lg px-control-lg text-control-lg',
    );
    expect(cn('text-control', 'text-content-primary')).toBe('text-control text-content-primary');
    expect(cn('gap-control', 'gap-control-sm')).toBe('gap-control-sm');
    expect(cn('size-control-glyph', 'size-control-lg-glyph')).toBe('size-control-lg-glyph');
  });
});
