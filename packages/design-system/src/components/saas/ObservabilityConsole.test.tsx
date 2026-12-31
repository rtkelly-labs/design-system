import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OBSERVABILITY_LOGS, OBSERVABILITY_TRACES } from './observabilityData';
import { ObservabilityConsole } from './ObservabilityConsole';

describe('ObservabilityConsole', () => {
  it('opens on the overview with the shared time range', () => {
    render(<ObservabilityConsole />);
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1h' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('13:00 – 14:00 UTC')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Latency' })).toBeTruthy();
  });

  it('navigates between views from the menu, and the time range stays', () => {
    render(<ObservabilityConsole />);
    const choose = (name: RegExp) => {
      fireEvent.click(document.querySelector('[data-slot="app-shell-corner"]')!);
      fireEvent.click(screen.getByRole('link', { name }));
    };
    choose(/^Service map/);
    expect(screen.getByRole('heading', { level: 1, name: 'Service map' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1h' })).toBeTruthy();
    choose(/^Alerts/);
    expect(screen.getByText('INC-482 · Checkout payments failing')).toBeTruthy();
  });

  it('opens a view at its top when something outside chose it', () => {
    const { rerender } = render(<ObservabilityConsole view="overview" />);
    const page = document.querySelector<HTMLElement>('[data-slot="shell-page"]')!;
    page.scrollTop = 200;
    rerender(<ObservabilityConsole view="logs" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Logs' })).toBeTruthy();
    expect(page.scrollTop).toBe(0);
  });

  it('opens the view its address names, as a link opened in another tab does', () => {
    window.location.hash = '#traces';
    render(<ObservabilityConsole />);
    expect(screen.getByRole('heading', { level: 1, name: 'Traces' })).toBeTruthy();
    window.location.hash = '';
  });

  it('filters logs with the filter bar', () => {
    render(<ObservabilityConsole defaultView="logs" />);
    const payments = OBSERVABILITY_LOGS.filter((entry) => entry.service === 'payments').length;
    expect(screen.getByText(`${payments} of ${OBSERVABILITY_LOGS.length} lines`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Remove filter service = payments/ }));
    expect(screen.getByText(`${OBSERVABILITY_LOGS.length} of ${OBSERVABILITY_LOGS.length} lines`)).toBeTruthy();
  });

  it('opens a trace in the replayable viewer, and switches between failing traces', () => {
    render(<ObservabilityConsole defaultView="traces" />);
    const failing = screen.getByRole('region', { name: 'Failing traces' });
    const choices = within(failing).getAllByRole('button');
    expect(choices.length).toBeGreaterThan(1);
    fireEvent.click(choices[1]!);
    const chosen = OBSERVABILITY_TRACES.filter((trace) => trace.failed)[1]!;
    expect(screen.getByRole('region', { name: `POST /checkout · ${chosen.traceId.slice(0, 8)}` })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Replay' })).toBeTruthy();
  });

  it('opens a failing trace on the timed-out acquirer call, not the root', () => {
    render(<ObservabilityConsole defaultView="traces" />);
    const details = screen.getByRole('complementary', { name: 'Span details' });
    expect(within(details).getByText('POST /v1/charges')).toBeTruthy();
    expect(within(details).getByText('acquirer')).toBeTruthy();
  });
});
