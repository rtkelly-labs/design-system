'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Badge, Button, Checkbox, Input, Progress, SegmentedControl, Sparkline, Switch } from '@rtkelly-labs/design-system';

const RUNS = { day: [4, 7, 5, 9, 8, 12, 10], week: [12, 9, 14, 11, 18, 16, 24] };

function Part({ name, use, children }: { name: string; use: string; children: ReactNode }) {
  return (
    <li className="grid grid-rows-[1fr_auto] gap-6 border-t-2 border-accent-secondary pt-3 pb-10">
      <div className="grid min-h-36 min-w-0 content-center gap-4">{children}</div>
      <div>
        <h3 className="m-0 text-xl font-bold">{name}</h3>
        <p className="mt-1 mb-0 text-content-secondary">{use}</p>
      </div>
    </li>
  );
}

/** Six parts that work where they stand. */
export function Parts() {
  const [share, setShare] = useState(64);
  const [unit, setUnit] = useState<keyof typeof RUNS>('week');
  return (
    <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
      <Part name="Button" use="One loud one on a page, and quiet ones beside it">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" weight="strong">Promote</Button>
          <Button variant="danger">Roll back</Button>
        </div>
      </Part>
      <Part name="Progress" use="How far along something is, in words as well">
        <Progress label="Rolling out" value={share} showValue />
        <div className="flex flex-wrap gap-3">
          <Button size="sm" variant="secondary" onClick={() => setShare(Math.max(0, share - 12))}>Back</Button>
          <Button size="sm" variant="secondary" onClick={() => setShare(Math.min(100, share + 12))}>Forward</Button>
        </div>
      </Part>
      <Part name="Sparkline" use="The shape of a week, with no axes">
        <SegmentedControl
          label="Runs each"
          value={unit}
          onValueChange={(next) => setUnit(next as keyof typeof RUNS)}
          choices={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]}
        />
        <Sparkline data={RUNS[unit]} width={240} height={56} accent="secondary" ariaLabel={`Runs each ${unit}`} className="max-w-full" />
      </Part>
      <Part name="Input" use="Its label, its help and its error, all joined up">
        <Input label="Release note" defaultValue="Retry on conflict" />
      </Part>
      <Part name="Switch and Checkbox" use="Something that happens now, and something you agree to">
        <Switch label="Email me when a run fails" defaultChecked />
        <Checkbox label="Keep the old version" defaultChecked />
      </Part>
      <Part name="Badge" use="A state in one word, never by colour alone">
        <div className="flex flex-wrap gap-3">
          <Badge accent="success">Passed</Badge>
          <Badge accent="warning">Waiting</Badge>
          <Badge accent="danger">Failed</Badge>
        </div>
      </Part>
    </ul>
  );
}
