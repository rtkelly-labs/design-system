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
 * DESIGN.md §6: quiet is the default everywhere. A page that opts nothing in renders nothing strong.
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

/** The utility a class token applies, after its last variant (`@md:`, `[&>*]:` and all). */
const utilityOf = (token: string): string => token.slice(token.lastIndexOf(':') + 1);
/** The variants in front of it. Bracketed ones may hold a colon, so split outside brackets. */
const variantsOf = (token: string): string[] => token.slice(0, token.lastIndexOf(':') + 1).split(/:(?![^[]*\])/).filter(Boolean);
/** Gated by `strong:`, or by an interaction — the affordance, not emphasis at rest. */
const gated = (token: string): boolean =>
  variantsOf(token).some(
    (v) => v === 'strong' || /^(not-)?(hover|active|focus|focus-visible|group-hover)$/.test(v) || v.startsWith('aria-') || v.startsWith('data-'),
  );

/** A hard shadow drawn at rest. */
const isRestShadow = (token: string): boolean => utilityOf(token).startsWith('shadow-hard') && !gated(token);

/** A `border.strong` frame drawn at rest. */
const isRestStrongFrame = (token: string): boolean =>
  /^(border|divide)(-[trblxy])?-edge-strong$/.test(utilityOf(token)) && !gated(token);

/**
 * A control's edge is its affordance — the thing that says it can be pressed or typed in — so a
 * button, a field or a page item keeps `border.strong` at either weight. A specimen is drawn as it
 * is. Everything else that frames content at rest in `border.strong` is the strong drawing.
 */
const FRAME_EXEMPT =
  'button, a, input, select, textarea, [role="tab"], [role="option"], [data-slot="avatar"], ' +
  // Pagination's disabled end and its mobile "n / N" stand in the row of page controls and keep
  // their box, so the row reads as one control.
  '[data-slot="pagination"] span';

describe('a bare page renders nothing strong (DESIGN.md §6)', () => {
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

  it('frames no content in border.strong at rest — only controls keep that edge', () => {
    const { container } = render(<BarePage />);
    const offenders: string[] = [];
    for (const el of container.querySelectorAll<HTMLElement>('*')) {
      if (el.matches(FRAME_EXEMPT) || el.closest('button, a')) continue;
      const slot = el.getAttribute('data-slot') ?? el.tagName.toLowerCase();
      for (const token of (el.getAttribute('class') ?? '').split(/\s+/)) {
        if (isRestStrongFrame(token)) offenders.push(`${slot}: ${token}`);
      }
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
    ['@md:shadow-hard-md', true],
    ['[&>*]:shadow-hard-sm', true],
    ['strong:[&>*]:shadow-hard-sm', false],
  ] as const)('%s → %s', (token, expected) => {
    expect(isRestShadow(token)).toBe(expected);
  });
});
