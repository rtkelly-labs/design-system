'use client';

import { useState } from 'react';
import { BarChart, SegmentedControl, type BarChartDatum, type SeriesColorStrategy } from '@rtkelly-labs/design-system';

const data: BarChartDatum[] = [
  { label: 'Mon', series: 'Phone', value: 24 },
  { label: 'Mon', series: 'Web', value: 31 },
  { label: 'Mon', series: 'Tablet', value: 12 },
  { label: 'Tue', series: 'Phone', value: 27 },
  { label: 'Tue', series: 'Web', value: 33 },
  { label: 'Tue', series: 'Tablet', value: 16 },
  { label: 'Wed', series: 'Phone', value: 30 },
  { label: 'Wed', series: 'Web', value: 35 },
  { label: 'Wed', series: 'Tablet', value: 13 },
];

export default function ColorsBarChart() {
  const [colors, setColors] = useState<SeriesColorStrategy>('categorical');
  return (
    <div className="flex flex-col items-start gap-4">
      <SegmentedControl
        label="Colours"
        value={colors}
        onValueChange={(next) => setColors(next as SeriesColorStrategy)}
        choices={[{ value: 'categorical', label: 'Different things' }, { value: 'emphasis', label: 'One that matters' }]}
      />
      <BarChart data={data} stacked colorStrategy={colors} emphasisSeries="Phone" width={560} height={300} ariaLabel="Visits by day, in thousands" />
    </div>
  );
}
