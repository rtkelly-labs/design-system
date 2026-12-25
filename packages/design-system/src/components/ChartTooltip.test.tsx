import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChartTooltip } from './ChartTooltip';

describe('ChartTooltip', () => {
  it('renders title and children with brutalist tokens', () => {
    render(
      <ChartTooltip title="METRICS">
        <span>42 events</span>
      </ChartTooltip>,
    );

    expect(screen.getByText('[ METRICS ]')).toBeDefined();
    expect(screen.getByText('42 events')).toBeDefined();
  });
});
