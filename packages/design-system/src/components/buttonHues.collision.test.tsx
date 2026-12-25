import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../theme/levels';
import { Button } from './Button';
import { ButtonGroup } from './ButtonGroup';
import { findHueCollisions, type ButtonColourRole } from './buttonHues';

// No shipped Level gives an accent danger's hue, so the rule is exercised
// against one that does: sketch with `accent.tertiary` declared red.
//
// The suite shares one module graph per worker (`isolate: false`), so this
// swaps sketch's definition on the shared LEVELS object and puts it back,
// rather than mocking the module: a module mock with `resetModules` depended on
// what the worker had already loaded, and failed in some file orders.
const levels = LEVELS as Record<keyof typeof LEVELS, (typeof LEVELS)[keyof typeof LEVELS]>;
const shippedSketch = LEVELS.sketch;

const tertiary: ButtonColourRole = { kind: 'accent', role: 'tertiary' };
const danger: ButtonColourRole = { kind: 'intent', role: 'danger' };

describe('the danger hue rule against a Level that collides', () => {
  beforeEach(() => {
    levels.sketch = { ...shippedSketch, accentHue: { ...shippedSketch.accentHue, tertiary: 'red' } };
  });
  afterEach(() => {
    levels.sketch = shippedSketch;
    vi.restoreAllMocks();
  });

  it('flags danger beside an accent of the same hue, on that Level only', () => {
    const hits = findHueCollisions([tertiary, danger]);
    expect(hits.map((h) => h.level)).toEqual(['sketch']);
    expect(hits[0]?.hue).toBe('red');
    expect(hits[0]?.danger).toEqual([1]);
    expect(hits[0]?.others).toEqual([0]);
  });

  it('can be narrowed to one Level', () => {
    expect(findHueCollisions([tertiary, danger], ['sketch'])).toHaveLength(1);
    expect(findHueCollisions([tertiary, danger], ['midnight'])).toEqual([]);
  });

  it('warns once, naming the hue and the Level', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button variant="tertiary">Keep</Button>
        <Button variant="danger">Delete</Button>
        <Button variant="tertiary">Also</Button>
      </ButtonGroup>,
    );
    // One message, not repeated for the third button.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('red on sketch');
    expect(String(warn.mock.calls[0]?.[0])).toContain('danger');
  });
});
