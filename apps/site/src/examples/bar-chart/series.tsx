'use client';

import { useState } from 'react';
import { BarChart, SegmentedControl, type BarChartDatum } from '@rtkelly-labs/design-system';

const data: BarChartDatum[] = [
  { label: 'Cart', series: 'Low', value: 14 },
  { label: 'Cart', series: 'Medium', value: 9 },
  { label: 'Cart', series: 'High', value: 4 },
  { label: 'Search', series: 'Low', value: 8 },
  { label: 'Search', series: 'Medium', value: 21 },
  { label: 'Search', series: 'High', value: 6 },
  { label: 'Mail', series: 'Low', value: 17 },
  { label: 'Mail', series: 'Medium', value: 12 },
  { label: 'Mail', series: 'High', value: 11 },
];

export default function SeriesBarChart() {
  const [stacked, setStacked] = useState(false);
  return (
    <div className="flex flex-col items-start gap-4">
      <SegmentedControl
        label="Bars"
        value={stacked ? 'stacked' : 'beside'}
        onValueChange={(next) => setStacked(next === 'stacked')}
        choices={[{ value: 'beside', label: 'Side by side' }, { value: 'stacked', label: 'Stacked' }]}
      />
      <BarChart
        data={data}
        stacked={stacked}
        colorStrategy="ordered"
        width={560}
        height={300}
        ariaLabel="Open tickets by team and priority"
      />
    </div>
  );
}
