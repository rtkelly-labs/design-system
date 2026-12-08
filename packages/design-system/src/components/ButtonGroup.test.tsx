import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { ButtonGroup } from './ButtonGroup';
import { findHueCollisions } from './buttonHues';
import type { ButtonColourRole } from './buttonHues';

const accent = (role: 'primary' | 'secondary' | 'tertiary' | 'quiet'): ButtonColourRole => ({
  kind: 'accent',
  role,
});
const danger: ButtonColourRole = { kind: 'intent', role: 'danger' };
const neutral: ButtonColourRole = { kind: 'neutral' };

describe('findHueCollisions', () => {
  it('passes danger beside every accent, on both Levels', () => {
    for (const role of ['primary', 'secondary', 'tertiary', 'quiet'] as const) {
      expect(findHueCollisions([accent(role), danger]), role).toEqual([]);
    }
  });

  it('passes danger beside a neutral button', () => {
    expect(findHueCollisions([neutral, danger, neutral])).toEqual([]);
  });

  it('does not count two danger buttons as a collision', () => {
    expect(findHueCollisions([danger, danger])).toEqual([]);
  });

  it('passes a group with no danger button at all', () => {
    expect(findHueCollisions([accent('tertiary'), accent('tertiary')])).toEqual([]);
  });

});

describe('ButtonGroup', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders role="group"', () => {
    render(
      <ButtonGroup aria-label="Actions">
        <Button>ONE</Button>
      </ButtonGroup>,
    );
    expect(screen.getByRole('group', { name: 'Actions' })).toBeDefined();
  });

  it('is silent for danger beside tertiary, which shares its hue on neither Level', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button variant="tertiary">KEEP</Button>
        <Button variant="danger">DELETE</Button>
        <Button variant="tertiary">ALSO</Button>
      </ButtonGroup>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('is silent for danger beside quiet or secondary', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button>CANCEL</Button>
        <Button variant="secondary">SAVE</Button>
        <Button variant="danger">DELETE</Button>
      </ButtonGroup>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('is silent outside a group, however the buttons are coloured', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <>
        <Button variant="tertiary">A</Button>
        <Button variant="danger">B</Button>
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once when a group holds two primary buttons', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button variant="primary">SAVE</Button>
        <Button variant="primary">PUBLISH</Button>
      </ButtonGroup>,
    );
    expect(warn.mock.calls.filter(([m]) => String(m).includes('primary Buttons'))).toHaveLength(1);
  });

  it('does not warn for one primary beside quiet buttons', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ButtonGroup>
        <Button>CANCEL</Button>
        <Button variant="primary">SAVE</Button>
      </ButtonGroup>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
