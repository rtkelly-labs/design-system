import { readFileSync } from 'node:fs';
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
        `--padding-control-${size}:`,
        `--text-control-${size}:`,
        `--text-control-${size}--line-height:`,
        `--size-control-${size}-glyph:`,
      ]) {
        expect(css, key).toContain(key);
      }
    }
  });
});
