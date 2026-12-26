import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stack } from './Stack';
import { Inline } from './Inline';
import { Button } from './Button';
import { CONTROL_SIZE_ATTRIBUTE } from '../theme/media';

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('Stack', () => {
  it('is a column spaced by the gap of its step', () => {
    const { container } = render(<Stack>a</Stack>);
    const column = container.querySelector('[data-slot="stack"]');
    expect(classes(column)).toEqual(expect.arrayContaining(['flex', 'flex-col', 'gap-control', 'items-stretch']));
  });

  it('declares a step that a nested container can override, nearest first', () => {
    const { container } = render(
      <Stack controlSize="lg">
        <Inline controlSize="sm">
          <Button>GO</Button>
        </Inline>
      </Stack>,
    );
    expect(container.querySelector('[data-slot="stack"]')?.getAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe('lg');
    // The browser resolves which declaration is nearest (custom-property
    // inheritance); `Control rows` measures it. Here: both are declared.
    expect(container.querySelector('[data-slot="inline"]')?.getAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe('sm');
  });

  it('passes props through and takes a gap step', () => {
    const { container } = render(
      <Stack as="section" gap="sm" aria-label="Form" align="start">
        a
      </Stack>,
    );
    const column = container.querySelector('section');
    expect(column?.getAttribute('aria-label')).toBe('Form');
    expect(classes(column)).toEqual(expect.arrayContaining(['gap-control-sm', 'items-start']));
  });
});
