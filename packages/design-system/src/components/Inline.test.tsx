import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { Button } from './Button';
import type { FieldAction } from './FieldAction';
import { Inline } from './Inline';
import { CONTROL_SIZE_ATTRIBUTE } from '../theme/media';

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('Inline', () => {
  it('declares the control step for its subtree, and nothing when given none', () => {
    const { container } = render(
      <>
        <Inline controlSize="sm">
          <Button>Go</Button>
        </Inline>
        <Inline>
          <Button>Go</Button>
        </Inline>
      </>,
    );
    const [declared, bare] = container.querySelectorAll('[data-slot="inline"]');
    expect(declared.getAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe('sm');
    expect(bare.hasAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe(false);
    // The control is told nothing: it reads the step the container declares.
    expect(classes(declared.querySelector('[data-slot="button"]'))).toContain('h-control');
  });

  it("spaces its items by the step's gap, or the step it is given", () => {
    const { container } = render(
      <>
        <Inline>a</Inline>
        <Inline gap="lg">b</Inline>
        <Inline gap="none">c</Inline>
      </>,
    );
    const [inherited, large, none] = container.querySelectorAll('[data-slot="inline"]');
    expect(classes(inherited)).toContain('gap-control');
    expect(classes(large)).toContain('gap-control-lg');
    expect(classes(large)).not.toContain('gap-control');
    expect(classes(none)).toContain('gap-0');
  });

  it('centres on the control line by default, and wraps', () => {
    const { container } = render(<Inline>a</Inline>);
    const row = container.querySelector('[data-slot="inline"]');
    expect(classes(row)).toEqual(expect.arrayContaining(['flex', 'items-center', 'flex-wrap']));
  });

  it('offers baseline alignment for marks in running text, and a field row', () => {
    const { container } = render(
      <>
        <Inline align="baseline">a</Inline>
        <Inline align="field">b</Inline>
      </>,
    );
    const [baseline, field] = container.querySelectorAll('[data-slot="inline"]');
    expect(classes(baseline)).toContain('items-baseline');
    expect(classes(field)).toContain('items-start');
    // Nothing about its items: a label's height is the field's business.
    expect(field.getAttribute('class')).not.toContain('[');
  });

  it('renders the element asked for, passes props through, and writes no weight', () => {
    const { container } = render(
      <Inline as="ul" aria-label="Tags" className="mt-2">
        <li>a</li>
      </Inline>,
    );
    const row = container.querySelector('ul');
    expect(row?.getAttribute('data-slot')).toBe('inline');
    expect(row?.getAttribute('aria-label')).toBe('Tags');
    expect(classes(row)).toContain('mt-2');
    expect(row?.hasAttribute('data-weight')).toBe(false);
  });
});

describe('a button in a field row', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  /** The warning is given once, so each case takes the modules afresh. */
  async function warnings(row: (parts: { Row: typeof Inline; Go: typeof Button; Action: typeof FieldAction }) => ReactElement) {
    vi.resetModules();
    const parts = {
      Row: (await import('./Inline')).Inline,
      Go: (await import('./Button')).Button,
      Action: (await import('./FieldAction')).FieldAction,
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(row(parts));
    return warn.mock.calls.map(([message]) => String(message));
  }

  it('is warned about once when it has no FieldAction, inside another component too', async () => {
    const said = await warnings(({ Row, Go }) => {
      const Wrapped = () => <Go>Add</Go>;
      return (
        <>
          <Row align="field"><Wrapped /></Row>
          <Row align="field"><Go>Add</Go></Row>
        </>
      );
    });
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('FieldAction');
  });

  it('is silent in a FieldAction, and in any other row', async () => {
    const said = await warnings(({ Row, Go, Action }) => (
      <>
        <Row align="field"><Action><Go>Add</Go></Action></Row>
        <Row><Go>Add</Go></Row>
      </>
    ));
    expect(said).toEqual([]);
  });

  it('is silent in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(await warnings(({ Row, Go }) => <Row align="field"><Go>Add</Go></Row>)).toEqual([]);
  });
});
