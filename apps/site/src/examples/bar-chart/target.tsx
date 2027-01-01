'use client';

import { BarChart } from '@rtkelly-labs/design-system';
import { REGION_LATENCY } from '@/data/fixtures';

export default function TargetBarChart() {
  return (
    <BarChart
      data={[...REGION_LATENCY]}
      target={{ value: 150, label: 'Objective' }}
      width={560}
      height={280}
      ariaLabel="p95 latency by region, last 7 days, in milliseconds"
    />
  );
}
