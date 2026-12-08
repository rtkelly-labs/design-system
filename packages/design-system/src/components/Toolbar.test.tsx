import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Toolbar } from './Toolbar';
import { Button } from './Button';
import { CONTROL_SIZE_ATTRIBUTE } from '../theme/media';

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('Toolbar', () => {
  it('puts the leading cluster first and the actions at the end', () => {
    const { container } = render(
      <Toolbar controlSize="sm" actions={<Button>SAVE</Button>}>
        <span>Title</span>
      </Toolbar>,
    );
    const root = container.querySelector('[data-slot="toolbar"]');
    expect(root?.getAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe('sm');
    const [start, end] = root?.children ?? [];
    expect(start.getAttribute('data-slot')).toBe('toolbar-start');
    expect(end.getAttribute('data-slot')).toBe('toolbar-end');
    expect(classes(end)).toContain('ms-auto');
    for (const el of [root, start, end]) expect(classes(el ?? null)).toEqual(expect.arrayContaining(['flex-wrap', 'items-center', 'gap-control']));
  });

  it('is a labelled group when named, and never claims the toolbar role', () => {
    render(
      <>
        <Toolbar label="Board">a</Toolbar>
        <Toolbar>b</Toolbar>
      </>,
    );
    expect(screen.getByRole('group', { name: 'Board' })).toBeTruthy();
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('renders only the clusters it is given', () => {
    const { container } = render(<Toolbar actions={<Button>GO</Button>} />);
    expect(container.querySelector('[data-slot="toolbar-start"]')).toBeNull();
    expect(container.querySelector('[data-slot="toolbar-end"]')).not.toBeNull();
  });
});
