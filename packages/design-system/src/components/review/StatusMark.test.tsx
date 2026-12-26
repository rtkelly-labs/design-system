import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusMark } from './StatusMark';
import { CheckIcon, FailedIcon, WarningIcon } from '../../icons';
import { STATUS_APPEARANCE } from './vocabulary';

describe('StatusMark', () => {
  it('prints the word and hides the glyph from assistive technology', () => {
    render(<StatusMark vocabulary="outcome" status="needs-review" />);
    const mark = screen.getByText('needs review').parentElement!;
    expect(mark.getAttribute('data-status')).toBe('needs-review');
    expect(mark.querySelector('[aria-hidden="true"]')?.textContent).toBe('?');
    expect(mark.className).toContain('text-intent-info');
  });

  it('never colours a comparison result as a verdict', () => {
    render(<StatusMark vocabulary="delta" status="changed" />);
    const mark = screen.getByText('changed').parentElement!;
    expect(mark.className).not.toMatch(/text-intent-/);
  });

  it('draws could-not-tell states dashed and muted', () => {
    render(<StatusMark vocabulary="trust" status="missing" />);
    const mark = screen.getByText('missing').parentElement!;
    expect(mark.className).toContain('border-dashed');
    expect(mark.className).toContain('text-content-muted');
  });

  it('keeps the glyph and colour when the word is translated', () => {
    render(<StatusMark vocabulary="outcome" status="fail" label="échec" />);
    const mark = screen.getByText('échec').parentElement!;
    expect(mark.className).toContain('text-status-ink-danger');
  });

  it('fills warning and danger at every weight, and leaves success an ink (DESIGN.md §6)', () => {
    const { rerender } = render(<StatusMark vocabulary="outcome" status="warn" />);
    const mark = () => document.querySelector('[data-slot="status-mark"]')!;
    expect(mark().className).toContain('bg-status-ground-warning');
    expect(mark().className).toContain('strong:shadow-hard-sm');
    expect(mark().hasAttribute('data-filled')).toBe(true);
    rerender(<StatusMark vocabulary="outcome" status="fail" />);
    expect(mark().className).toContain('bg-status-ground-danger');
    rerender(<StatusMark vocabulary="outcome" status="pass" />);
    expect(mark().className).toContain('text-intent-success');
    expect(mark().className).not.toMatch(/bg-status-ground/);
    expect(mark().hasAttribute('data-filled')).toBe(false);
  });

  it('has one mark for each meaning, whichever document says it', () => {
    const { outcome, delta, evidence, trust } = STATUS_APPEARANCE;
    expect(outcome.pass.glyph).toBe(CheckIcon);
    for (const failed of [outcome.fail, delta.invalid, evidence.invalid, trust.corrupt]) expect(failed.glyph).toBe(FailedIcon);
    for (const warned of [outcome.warn, trust.untrusted]) expect(warned.glyph).toBe(WarningIcon);
  });

  it('gives every status in every vocabulary a distinct glyph-and-word pair', () => {
    for (const table of Object.values(STATUS_APPEARANCE)) {
      const pairs = Object.values(table).map((a) => `${typeof a.glyph === 'string' ? a.glyph : a.glyph.displayName} ${a.word}`);
      expect(new Set(pairs).size).toBe(pairs.length);
    }
  });
});
