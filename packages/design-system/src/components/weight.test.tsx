import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_WEIGHT, WEIGHT_ATTRIBUTE } from '../lib/theme';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { ColophonCard } from './ColophonCard';
import { DataTable } from './DataTable';
import { ErrorSummary } from './ErrorSummary';
import { NoteBlock } from './NoteBlock';
import { Pagination } from './Pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './Table';
import { TelemetryGauge } from './TelemetryGauge';
import { TLDR } from './TLDR';
import { TrackCard } from './TrackCard';
import { CTASection } from './marketing/CTASection';
import { StatusMark } from './review/StatusMark';
import { VerdictBand } from './review/VerdictBand';

/**
 * ADR 0010: quiet is the default everywhere. A page that opts nothing in renders nothing strong.
 *
 * jsdom compiles no Tailwind, so this cannot measure a drawn shadow. It is a detector over what
 * the components write instead — the weight attribute, the class tokens and the inline styles —
 * which is where a strong drawing at rest would have to come from:
 *
 * - no element declares `data-weight="strong"`;
 * - no class token draws a hard shadow at rest: every `shadow-hard*` sits behind `strong:` or an
 *   interaction (`hover:`, `focus-visible:` …), or is `shadow-none`;
 * - no inline `box-shadow`, which no variant can reach.
 *
 * Floating layers (Tooltip, Select's list, ChartTooltip, Toast, TickerTape, LogViewer's jump
 * control) keep their shadow as elevation, a separate decision, and are not rendered here.
 */
function BarePage() {
  return (
    <main>
      <Button>Cancel</Button>
      <Button variant="primary">Publish</Button>
      <Button variant="secondary">Save draft</Button>
      <Button variant="tertiary">Tertiary</Button>
      <Button variant="inverse">Inverse</Button>
      <Button variant="danger">Delete</Button>
      <Button href="/go" variant="primary">Go</Button>
      <Card variant="panel" accent="danger" badge="NEW" title="Panel">
        <Badge accent="warning">DEGRADED</Badge>
        <Badge accent="danger">FAILED</Badge>
        <Badge accent="success">OK</Badge>
        <Badge>v1</Badge>
      </Card>
      <Card variant="card" title="A post" description="d" href="#post" />
      <StatusMark vocabulary="outcome" status="warn" />
      <StatusMark vocabulary="outcome" status="fail" />
      <StatusMark vocabulary="outcome" status="pass" />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Node</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>edge-1</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <DataTable columns={[{ header: 'Name', accessor: 'name' }]} data={[{ name: 'a' }]} />
      <NoteBlock type="note">n</NoteBlock>
      <NoteBlock type="tip">t</NoteBlock>
      <NoteBlock type="warning">w</NoteBlock>
      <NoteBlock type="important">i</NoteBlock>
      <TLDR>short</TLDR>
      <Avatar fallback="RK" />
      <ErrorSummary errors={[{ id: 'f', message: 'Enter a value' }]} />
      <Pagination totalPages={3} currentPage={2} onPageChange={() => {}} />
      <TelemetryGauge state="cruise" value={50} />
      <ColophonCard authorName="RK" />
      <TrackCard
        trackNumber="01"
        title="Track"
        items={[{ id: '1', number: '01', title: 'Now', duration: '5 min', status: 'current' as const }]}
      />
      <VerdictBand outcome="fail" title="Two budgets exceeded." />
      <CTASection title="Start today" />
    </main>
  );
}

/** A hard shadow with no variant in front of it, or only weight-neutral ones. */
const REST_SHADOW = /^(?:[a-z-]*:)*shadow-hard/;
const isRestShadow = (token: string): boolean => {
  if (!REST_SHADOW.test(token)) return false;
  const variants = token.split(':').slice(0, -1);
  // `strong:` is opt-in; an interaction is the affordance, not emphasis at rest.
  const gated = variants.some((v) =>
    v === 'strong' || /(^|-)(hover|active|focus|focus-visible|group-hover)$/.test(v) || v.startsWith('aria-') || v.startsWith('data-'),
  );
  return !gated;
};

describe('a bare page renders nothing strong (ADR 0010)', () => {
  it('quiet is the default weight', () => {
    expect(DEFAULT_WEIGHT).toBe('quiet');
  });

  it('declares no strong weight anywhere', () => {
    const { container } = render(<BarePage />);
    expect(container.querySelectorAll(`[${WEIGHT_ATTRIBUTE}="strong"]`)).toHaveLength(0);
  });

  it('draws no hard shadow at rest, in a class or inline', () => {
    const { container } = render(<BarePage />);
    const offenders: string[] = [];
    for (const el of container.querySelectorAll<HTMLElement>('*')) {
      const slot = el.getAttribute('data-slot') ?? el.tagName.toLowerCase();
      for (const token of (el.getAttribute('class') ?? '').split(/\s+/)) {
        if (isRestShadow(token)) offenders.push(`${slot}: ${token}`);
      }
      if (el.style.boxShadow && el.style.boxShadow !== 'none') offenders.push(`${slot}: style ${el.style.boxShadow}`);
    }
    expect(offenders).toEqual([]);
  });

  it('opting in is explicit: a strong card and a strong button are the only strong things', () => {
    const { container } = render(
      <main>
        <Card variant="panel" weight="strong">attention</Card>
        <Card variant="panel">quiet</Card>
        <Button variant="primary" weight="strong">Publish</Button>
        <Button>Cancel</Button>
      </main>,
    );
    const strong = [...container.querySelectorAll(`[${WEIGHT_ATTRIBUTE}="strong"]`)].map((el) => el.textContent);
    expect(strong).toEqual(['attention', 'Publish']);
  });
});

describe('the rest-shadow detector', () => {
  it.each([
    ['shadow-hard-md', true],
    ['sm:shadow-hard-md', true],
    ['strong:shadow-hard-md', false],
    ['hover:shadow-hard-lg', false],
    ['not-disabled:not-aria-disabled:hover:shadow-hard-lg', false],
    ['shadow-none', false],
  ] as const)('%s → %s', (token, expected) => {
    expect(isRestShadow(token)).toBe(expected);
  });
});
