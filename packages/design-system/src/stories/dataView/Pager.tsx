import { useState } from 'react';
import type { ReactNode } from 'react';
import { TablePagination } from '../..';
import type { TablePaginationProps, Weight } from '../..';
import { LoudFoot } from './LoudPager';
import { ChartNote, PagerChart } from './PagerChart';
import type { Stretch } from './PagerChart';
import type { Shape } from './shape';

export interface TablePagerProps extends Omit<TablePaginationProps, 'className'> {
  weight?: Weight;
  /** The result to draw. Without it the quiet pager has no chart, and the loud one draws its pages as bars of one height. */
  shape?: Shape;
  /** A stretch of the chart to set against the rest. */
  stretch?: Stretch | null;
  onStretch?: (stretch: Stretch | null) => void;
  /** Controls for the chart. */
  tools?: ReactNode;
}

/** `TablePagination` with the two things it does not do yet: a chart of the pages, and a loud drawing. */
export function TablePager({ weight = 'quiet', shape, stretch, onStretch, tools, ...foot }: TablePagerProps) {
  const [near, setNear] = useState<number | null>(null);
  const { currentPage: page, pageSize, rowCount, rowCountIs = 'exact', label = 'Pages', onPageChange } = foot;
  const totalPages = rowCount !== undefined && rowCountIs === 'exact' ? Math.max(1, Math.ceil(rowCount / pageSize)) : undefined;
  if (weight === 'strong') return <LoudFoot {...foot} label={label} totalPages={totalPages} hasNext={totalPages ? page < totalPages : foot.hasNext ?? true} shape={shape} stretch={stretch} onStretch={onStretch} tools={tools} />;
  return (
    <>
      <TablePagination {...foot} />
      {shape && totalPages !== undefined && totalPages > 1 && (
        <div className="pt-3 font-sans text-sm">
          <PagerChart shape={shape} page={page} totalPages={totalPages} label={`${label}, drag to a page`} onPageChange={onPageChange} onDraft={setNear} onOver={setNear} stretch={stretch} onStretch={onStretch} before={<p className="text-sm">{shape.by}</p>} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><ChartNote shape={shape} page={near} />{tools && <div className="flex gap-2">{tools}</div>}</div>
        </div>
      )}
    </>
  );
}
