'use client';

import { Badge, Button, StatCard, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@rtkelly-labs/design-system';

const ROWS = [
  { name: 'checkout-api', state: 'Healthy', accent: 'success', p95: '182 ms' },
  { name: 'ledger-sync', state: 'Degraded', accent: 'warning', p95: '940 ms' },
  { name: 'receipts', state: 'Failing', accent: 'danger', p95: '4.1 s' },
] as const;

/**
 * One small composition, the same wherever it is drawn: a heading, two stats, a
 * table with every status in it and a row of buttons. The Levels card and the
 * presentations proposal draw it inside different scopes, so any difference
 * between two drawings is the scope and nothing else.
 */
export function MiniApp({ quiet = false, title = 'Services' }: { quiet?: boolean; title?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className={quiet ? 'font-display text-base font-bold' : 'font-display text-base font-extrabold uppercase'}>
          {title}
        </span>
        <Badge accent="primary">3 of 12</Badge>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard title="Requests" value="48.2k" change="+4.1%" changeType="positive" appearance={quiet ? 'quiet' : 'boxed'} />
        <StatCard title="Errors" value="312" change="+18%" changeType="negative" appearance={quiet ? 'quiet' : 'boxed'} />
      </div>
      <Table label={title} density="compact" appearance={quiet ? 'quiet' : 'grid'}>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Service</TableHead>
            <TableHead scope="col">State</TableHead>
            <TableHead scope="col">p95</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((row) => (
            <TableRow key={row.name}>
              <TableCell className="font-mono">{row.name}</TableCell>
              <TableCell>
                <Badge accent={row.accent}>{row.state}</Badge>
              </TableCell>
              <TableCell className="font-mono">{row.p95}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary">
          Deploy
        </Button>
        <Button size="sm" variant="secondary">
          Roll back
        </Button>
        <Button size="sm" variant="quiet">
          Logs
        </Button>
      </div>
    </div>
  );
}
