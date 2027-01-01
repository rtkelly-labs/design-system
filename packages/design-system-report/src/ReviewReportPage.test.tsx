import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { diffAnchor } from '@umbound/design-system';
import { ReviewReportPage } from './ReviewReportPage';
import { DEFAULT_REVIEW_REPORT } from './__fixtures__/reviewReport';

describe('ReviewReportPage', () => {
  it('leads with the verdict, then provenance, then the detail', () => {
    const { container } = render(<ReviewReportPage report={DEFAULT_REVIEW_REPORT} />);
    const order = ['verdict-band', 'provenance-strip', 'review-report-figures', 'change-index'].map((slot) => container.querySelector(`[data-slot="${slot}"]`)!);
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(screen.getByRole('status').getAttribute('data-outcome')).toBe('none');
  });

  it('draws every changed file and opens only the largest', () => {
    const { container } = render(<ReviewReportPage report={DEFAULT_REVIEW_REPORT} />);
    const files = [...container.querySelectorAll('details[data-slot="diff-view"]')] as HTMLDetailsElement[];
    expect(files).toHaveLength(3);
    expect(files.filter((f) => f.open).map((f) => f.id)).toEqual([diffAnchor('metrics/Parquet.SourceGenerator.metrics.txt')]);
  });

  it('marks a move against a column direction', () => {
    render(<ReviewReportPage report={DEFAULT_REVIEW_REPORT} />);
    const table = screen.getByRole('table', { name: 'Hand-written code · complexity.v1' });
    expect(within(table).getAllByText(/against the preferred direction/).length).toBe(3);
  });

  it('omits sections it has no data for', () => {
    render(<ReviewReportPage report={{ ...DEFAULT_REVIEW_REPORT, measurements: undefined, records: undefined, figures: undefined }} />);
    expect(screen.queryByRole('heading', { name: 'Measured drift' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Records by identity' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Changed files' })).toBeTruthy();
  });

  it('keeps the caveats when there are no measurements', () => {
    const caveats = [{ title: 'Methodology', body: 'Counts are per assembly.' }];
    render(<ReviewReportPage report={{ ...DEFAULT_REVIEW_REPORT, measurements: undefined, caveats }} />);
    expect(screen.queryByRole('heading', { name: 'Measured drift' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Caveats' })).toBeTruthy();
    expect(screen.getByText('Counts are per assembly.')).toBeTruthy();
  });

  it('gives the components it draws their words, and the measurements a locale', () => {
    const column = { label: 'Bytes' };
    const report = {
      ...DEFAULT_REVIEW_REPORT,
      outcome: 'none' as const,
      measurements: [{ caption: 'Size', identityLabel: 'File', columns: [column], rows: [{ identity: 'a', values: [{ after: 1234567 }] }] }],
      records: { caption: 'Records', identityLabel: 'Id', columns: [column], rows: [{ identity: 'r', change: 'added' as const, values: [{ after: 1 }] }] },
    };
    render(
      <ReviewReportPage
        report={report}
        locale="de"
        partLabels={{
          changeIndex: { lines: () => 'im Verzeichnis' },
          deltaValue: { new: 'Neu' },
          diffView: { lines: () => 'in der Datei' },
          keyedDiff: { added: 'Hinzugefügt' },
          provenanceStrip: { label: 'Herkunft' },
          vocabulary: { outcome: () => 'Kein Urteil' },
        }}
      />,
    );
    for (const words of ['im Verzeichnis', 'Neu', 'in der Datei', 'Hinzugefügt', 'Kein Urteil']) expect(screen.getAllByText(words).length, words).toBeGreaterThan(0);
    expect(screen.getByText('1.234.567')).toBeTruthy();
    expect(screen.getByLabelText('Herkunft')).toBeTruthy();
  });
});
