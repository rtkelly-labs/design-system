import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { SEVERITY_ACCENTS, severityAccent } from '../lib/severity';
import { SeverityBadge } from './SeverityBadge';

describe('SeverityBadge', () => {
  it('labels and colours from the fixed vocabulary, and forwards its ref', () => {
    const ref = createRef<HTMLSpanElement>();
    render(<SeverityBadge ref={ref} severity="warn" />);
    expect(screen.getByText('Warn')).toBeTruthy();
    expect(ref.current?.getAttribute('data-severity')).toBe('warn');
    expect(ref.current?.getAttribute('data-slot')).toBe('severity-badge');
  });

  it('maps every failure word to danger and falls back to quiet', () => {
    expect(['error', 'fatal', 'firing', 'critical'].map(severityAccent)).toEqual(['danger', 'danger', 'danger', 'danger']);
    expect(severityAccent('resolved')).toBe('success');
    expect(severityAccent('nonsense')).toBe('quiet');
    expect(Object.keys(SEVERITY_ACCENTS)).toHaveLength(13);
  });

  it('accepts its own text', () => {
    render(<SeverityBadge severity="firing">3 firing</SeverityBadge>);
    expect(screen.getByText('3 firing')).toBeTruthy();
  });

  it('says severity and state in one badge, coloured by the severity', () => {
    render(<SeverityBadge severity="warning" state="firing" data-testid="badge" />);
    const badge = screen.getByTestId('badge');
    expect(badge.textContent).toBe('Warning Firing');
    expect(badge.dataset).toMatchObject({ severity: 'warning', state: 'firing' });
    expect(badge.className).toContain('bg-status-ground-warning');
  });

  it('fills only while firing, and gives a pending alert a coloured edge', () => {
    const { rerender } = render(<SeverityBadge severity="critical" state="firing" data-testid="badge" />);
    const badge = screen.getByTestId('badge');
    const drawn = () => ({ filled: 'filled' in badge.dataset, edge: badge.classList.contains('border-intent-danger'), word: badge.firstElementChild!.className });
    expect(drawn()).toMatchObject({ filled: true, edge: false });
    rerender(<SeverityBadge severity="critical" state="pending" data-testid="badge" />);
    expect(drawn()).toEqual({ filled: false, edge: true, word: 'text-intent-danger' });
    rerender(<SeverityBadge severity="critical" state="acknowledged" data-testid="badge" />);
    expect(drawn()).toEqual({ filled: false, edge: false, word: 'text-intent-danger' });
    for (const state of ['silenced', 'resolved'] as const) {
      rerender(<SeverityBadge severity="critical" state={state} data-testid="badge" />);
      expect(drawn()).toEqual({ filled: false, edge: false, word: 'text-content-secondary' });
    }
  });

  it('tells firing from pending by shape as well, for info, which has no fill', () => {
    const { rerender } = render(<SeverityBadge severity="info" state="firing" data-testid="badge" />);
    const shape = () => screen.getByTestId('badge').querySelector('svg')?.innerHTML;
    const firing = shape();
    rerender(<SeverityBadge severity="info" state="pending" data-testid="badge" />);
    expect(firing).toBeTruthy();
    expect(shape()).toBeTruthy();
    expect(shape()).not.toBe(firing);
  });

  it('puts its own text in place of the state', () => {
    render(<SeverityBadge severity="critical" state="firing" data-testid="badge">Ongoing · 42m</SeverityBadge>);
    expect(screen.getByTestId('badge').textContent).toBe('Critical Ongoing · 42m');
  });
});
