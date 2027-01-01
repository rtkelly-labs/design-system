'use client';

import { createElement, useMemo, type ElementType, type ReactNode } from 'react';
import {
  BarChart, BoxPlot, BulletChart, DataTable, DependencyCircle, Gauge, HeatGrid, IncidentTimeline, LatencyHeatmap, LatencyHistogram, RankChart, ScatterChart, ServiceMap, Sparkline, StatCard, TimeSeriesChart,
} from '@rtkelly-labs/design-system';
import { isSpec, isWritten, specOf, type Plan, type Spec } from '@/lib/charts/spec';

/** A spec is untyped here and typed in the code it prints, which `charts.test.ts` compiles. */
const COMPONENTS: Readonly<Record<string, ElementType>> = {
  BarChart, BoxPlot, BulletChart, DataTable: DataTable as ElementType, DependencyCircle, Gauge, HeatGrid, IncidentTimeline, LatencyHeatmap, LatencyHistogram, RankChart, ScatterChart, ServiceMap, Sparkline, StatCard, TimeSeriesChart,
};

/** A table's cell may be a chart of its own, which its column gives as a spec. */
const columnsOf = (columns: readonly Record<string, unknown>[]) => columns.map((column) => {
  const { accessor } = column;
  return isWritten(accessor) ? { ...column, accessor: (row: never) => draw(accessor(row) as Spec) } : column;
});

function draw(spec: Spec | string, key?: number): ReactNode {
  if (!isSpec(spec)) return spec;
  const props = spec.el === 'DataTable' ? { ...spec.props, columns: columnsOf(spec.props.columns as Record<string, unknown>[]) } : spec.props;
  return createElement(COMPONENTS[spec.el] ?? spec.el, { ...props, key }, ...(spec.children ?? []).map(draw));
}

/** One chart, drawn from the same plan as its code. */
export function ChartPreview({ plan }: { plan: Plan }) {
  const spec = useMemo(() => specOf(plan), [plan]);
  return draw(spec);
}
