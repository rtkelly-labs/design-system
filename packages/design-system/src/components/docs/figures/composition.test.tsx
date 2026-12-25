import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChangeSummary, FigureFrame, Timeline, UptimeStrip } from './index';

describe('documentation figure composition', () => {
  it('puts related renderers under one caption and one figure landmark', () => {
    const { container } = render(
      <FigureFrame title="Incident">
        <Timeline events={[{ date: '14:02', label: 'Degraded' }]} />
        <UptimeStrip days="ok down ok" />
      </FigureFrame>,
    );

    expect(screen.getAllByRole('figure')).toHaveLength(1);
    expect(screen.getByRole('figure', { name: 'Incident' })).toBeTruthy();
    expect(container.querySelectorAll('figcaption')).toHaveLength(1);
    expect(screen.getByText('Degraded')).toBeTruthy();
    expect(screen.getByText('67%')).toBeTruthy();
  });

  it('renders a semantic visual without a frame when the author does not need one', () => {
    render(<ChangeSummary rows={[{ label: 'docs', value: '2 files', sign: 'add' }]} />);
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.getByLabelText('add: docs 2 files')).toBeTruthy();
  });
});
