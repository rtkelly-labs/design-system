import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Levels from '../theme/levels';
import type { ButtonColourRole } from './buttonHues';

// No shipped Level gives an accent danger's hue, so the rule is exercised
// against one that does: sketch with `accent.tertiary` declared red. The
// modules are re-imported under the mock because the suite shares a registry.
async function loadColliding() {
  vi.resetModules();
  vi.doMock('../theme/levels', async (importOriginal) => {
    const actual = await importOriginal<typeof Levels>();
    const sketch = actual.LEVELS.sketch;
    return {
      ...actual,
      LEVELS: {
        ...actual.LEVELS,
        sketch: { ...sketch, accentHue: { ...sketch.accentHue, tertiary: 'red' } },
      },
    };
  });
  const [{ findHueCollisions }, { Button }, { ButtonGroup }] = await Promise.all([
    import('./buttonHues'),
    import('./Button'),
    import('./ButtonGroup'),
  ]);
  return { findHueCollisions, Button, ButtonGroup };
}

const tertiary: ButtonColourRole = { kind: 'accent', role: 'tertiary' };
const danger: ButtonColourRole = { kind: 'intent', role: 'danger' };

describe('the danger hue rule against a Level that collides', () => {
  let mods: Awaited<ReturnType<typeof loadColliding>>;
  beforeEach(async () => {
    mods = await loadColliding();
  });
  afterEach(() => {
    vi.doUnmock('../theme/levels');
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('flags danger beside an accent of the same hue, on that Level only', () => {
    const hits = mods.findHueCollisions([tertiary, danger]);
    expect(hits.map((h) => h.level)).toEqual(['sketch']);
    expect(hits[0]?.hue).toBe('red');
    expect(hits[0]?.danger).toEqual([1]);
    expect(hits[0]?.others).toEqual([0]);
  });

  it('can be narrowed to one Level', () => {
    expect(mods.findHueCollisions([tertiary, danger], ['sketch'])).toHaveLength(1);
    expect(mods.findHueCollisions([tertiary, danger], ['midnight'])).toEqual([]);
  });

  it('warns once, naming the hue and the Level', () => {
    const { Button, ButtonGroup } = mods;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button variant="tertiary">KEEP</Button>
        <Button variant="danger">DELETE</Button>
        <Button variant="tertiary">ALSO</Button>
      </ButtonGroup>,
    );
    // One message, not repeated for the third button.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('red on sketch');
    expect(String(warn.mock.calls[0]?.[0])).toContain('danger');
  });
});
