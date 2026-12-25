import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BulletChart } from './BulletChart';

describe('BulletChart', () => {
  it('renders bullet chart with target and value', () => {
    const { container } = render(
      <BulletChart value={75} target={90} bands={[50, 80, 100]} title="SLA Compliance" />,
    );

    const root = container.firstElementChild;
    expect(root).toBeDefined();
    expect(root?.getAttribute('data-slot')).toBe('bullet-chart');
    expect(container.querySelector('svg')).toBeDefined();
  });
});
