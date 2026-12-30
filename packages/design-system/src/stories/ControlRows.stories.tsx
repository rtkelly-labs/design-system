import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ButtonGroup } from '../components/ButtonGroup';
import { Checkbox } from '../components/Checkbox';
import { FieldAction } from '../components/FieldAction';
import { FilterBar } from '../components/FilterBar';
import { Input } from '../components/Input';
import { NerdIcon } from '../components/NerdIcon';
import { Pagination } from '../components/Pagination';
import { SegmentedControl } from '../components/SegmentedControl';
import { Select } from '../components/Select';
import { Switch } from '../components/Switch';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../components/Tabs';
import { Tag } from '../components/Tag';
import { TimeRangePicker, TimeRangeProvider } from '../components/TimeRange';
import { Card } from '../components/Card';
import { Inline } from '../components/Inline';
import { PageHeader } from '../components/PageHeader';
import { Stack } from '../components/Stack';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';
import { Toolbar } from '../components/Toolbar';
import { CONTROL_SIZES } from '../theme/media';
import type { ControlSize } from '../theme/media';

/**
 * Controls composed on one line — the detector for ADR 0011.
 *
 * Every row here is marked `data-control-row`, and the `Control rows` check in
 * `tests/visual.spec.ts` measures each one in a real browser: every control in
 * a line must have the same border-box height and the same centre line, and
 * every label, badge or toggle beside them must sit on that centre line, to
 * half a pixel. `aligned` rows must pass. `flagged` rows are the sample
 * applications' rows exactly as they are written today, and must be caught —
 * the proof the check is not passing by measuring nothing. They sit in `WrongOnPurpose`.
 *
 * Both Levels render side by side: a Level varies colour, never geometry
 * (ADR 0004), and a row that aligns on one and not the other would say it does.
 */
const meta: Meta = {
  title: 'Foundations/Control Rows',
  tags: ['autodocs', 'stable'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Controls composed on one line, at every step of the control scale (`xs` 28px, `sm` 32px, `md` 40px, `lg` 48px) and on both Levels. Every control in a row is one border-box height with one centre line, and a label, badge or toggle beside them sits on that line — measured in a browser by the `Control rows` check (ADR 0011). A row picks one step: rows that break the rule are kept in a section marked "Wrong on purpose", and the check must flag them.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const VIEWS = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }];
const NOW = Date.UTC(2026, 9, 22, 14, 0);

/** The icon-button square that matches each labelled step. */
const ICON = { xs: 'icon-xs', sm: 'icon', md: 'icon-touch', lg: 'icon-lg' } as const;

const ASSIGNEES = [
  { value: 'all', label: 'Everyone' },
  { value: 'rk', label: 'RK' },
  { value: 'jm', label: 'JM' },
];

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
];

const ALIGN = { center: 'items-center', end: 'items-end', stretch: 'items-stretch' } as const;

/** One row the check measures. `expect` is what the check requires of it. */
function Row({
  name,
  expect = 'aligned',
  align = 'center',
  children,
}: {
  name: string;
  expect?: 'aligned' | 'flagged';
  align?: 'center' | 'end' | 'stretch';
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="m-0 text-xs text-content-muted">{name}</p>
      <div
        data-control-row={expect}
        data-row-name={name}
        className={`flex flex-wrap gap-3 ${ALIGN[align]}`}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * A field's frame fills its container, as it does in a stacked form, so a row
 * gives each field a width — as the samples do — or the field takes the line.
 */
function Slot({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return <div className={wide ? 'w-72' : 'w-48'}>{children}</div>;
}

/**
 * The rows that are out of line, kept apart from the ones to copy. They are here because the check has
 * to catch them: without a row that fails, a check that measured nothing would pass.
 */
function WrongOnPurpose({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Wrong on purpose" className="mt-4 flex flex-col gap-5 border-l-4 border-dashed border-intent-danger pl-4">
      <div className="flex flex-col gap-1">
        <h4 className="m-0 type-heading text-intent-danger">Wrong on purpose</h4>
        <p className="m-0 type-note text-content-secondary">Do not copy these. They show that the alignment check catches a row that is out of line.</p>
      </div>
      {children}
    </section>
  );
}

/** The same rows on both Levels. */
function OnBothLevels({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      {(['slate', 'sketch'] as const).map((level) => (
        <section
          key={level}
          data-theme={level}
          aria-label={level}
          className="flex flex-col gap-5 bg-surface-base p-4 text-content-primary"
        >
          <h3 className="m-0 font-display text-sm font-bold uppercase">{level}</h3>
          {children}
        </section>
      ))}
    </div>
  );
}

function RowsAt({ size }: { size: ControlSize }) {
  return (
    <>
      <h4 className="m-0 text-xs font-bold uppercase text-content-secondary">{size}</h4>
      <Row name={`${size} · two search fields, a button and a label`}>
        <Slot wide>
          <Input size={size} label="Find" labelPlacement="beside" type="search" placeholder="title" />
        </Slot>
        <Slot>
          <Input size={size} aria-label="Owner" type="search" placeholder="owner" />
        </Slot>
        <Button size={size} variant="primary">
          Search
        </Button>
        <Badge accent="quiet">12 results</Badge>
      </Row>
      <Row name={`${size} · filter bar`}>
        <Slot>
          <Select size={size} aria-label="Status" options={STATUSES} defaultValue="open" />
        </Slot>
        <Slot>
          <Input size={size} aria-label="Filter" placeholder="id or title" />
        </Slot>
        <ButtonGroup aria-label="View">
          <Button size={size}>List</Button>
          <Button size={size} variant="secondary">
            Board
          </Button>
        </ButtonGroup>
        <Tag text="frontend" />
      </Row>
      <Row name={`${size} · form row, label beside`}>
        <Slot wide>
          <Input size={size} label="Email" labelPlacement="beside" placeholder="you@example.com" />
        </Slot>
        <Button size={size} variant="primary">
          Subscribe
        </Button>
      </Row>
      <Row name={`${size} · form row, labels above`} align="end">
        <Slot>
          <Input size={size} label="Title" placeholder="card title" />
        </Slot>
        <Slot>
          <Select size={size} label="Assignee" options={ASSIGNEES} defaultValue="all" />
        </Slot>
        <Button size={size} variant="primary">
          Add
        </Button>
      </Row>
      <Row name={`${size} · toolbar`}>
        <Button size={ICON[size]} aria-label="Settings">
          <NerdIcon name="settings" />
        </Button>
        <TimeRangeProvider now={NOW}>
          <TimeRangePicker size={size} />
        </TimeRangeProvider>
        <Slot>
          <Select size={size} aria-label="Service" options={ASSIGNEES} defaultValue="all" />
        </Slot>
        <Button size={size}>Refresh</Button>
        <div>
          <Checkbox label="Live" defaultChecked />
        </div>
        <div>
          <Switch label="Compact" />
        </div>
      </Row>
    </>
  );
}

/**
 * Every step of the control scale, in the four rows controls most often share:
 * a search row, a filter bar, a form row with its label beside and with labels
 * above, and a toolbar with an icon button and a segmented control.
 */
export const Scale: Story = {
  render: () => (
    <OnBothLevels>
      {CONTROL_SIZES.map((size) => (
        <RowsAt key={size} size={size} />
      ))}
    </OnBothLevels>
  ),
};

/**
 * The composites `FilterBar` and `Pagination`, each beside the controls they
 * usually share a line with. Both take their container's step (ADR 0012); here
 * none is declared, so it is `md`.
 */
export const Composites: Story = {
  render: () => (
    <OnBothLevels>
      <Row name="md · filter bar beside its actions">
        <div className="min-w-0 flex-1">
          <FilterBar hideLabel defaultFilters={[{ key: 'status', operator: '=', value: 'open' }]} />
        </div>
        <Button variant="primary">Apply</Button>
        <Button size="icon-touch" aria-label="Clear">
          <NerdIcon name="close" />
        </Button>
      </Row>
    </OnBothLevels>
  ),
};

/**
 * `Pagination` beside the page-size `Select` it usually shares a line with. On
 * one Level only: its `nav` carries a fixed accessible name, and two on one page
 * would be two landmarks with one name. Geometry does not vary by Level (ADR
 * 0004); `Composites` shows the bordered composite on both.
 */
export const PaginationRow: Story = {
  render: () => (
    <section data-theme="slate" aria-label="slate" className="bg-surface-base p-4 text-content-primary">
      <Row name="md · pagination beside a page size">
        <div className="min-w-0 flex-1">
          <Pagination totalPages={12} currentPage={4} className="p-0" />
        </div>
        <Slot>
          <Select aria-label="Page size" options={[{ value: '25', label: '25 / page' }]} defaultValue="25" />
        </Slot>
      </Row>
    </section>
  ),
};

/**
 * The rows the owner's sample applications put on one line, reproduced with
 * the same components and the same props (`design-system-samples`,
 * `src/apps/kanban/board.tsx` and `src/apps/editor/workbench.tsx`).
 *
 * Here every control in a line has one size. The rows as the samples wrote them,
 * with two sizes on one line that no scale can align, are at the end, and the
 * check must flag them.
 */
export const SampleRows: Story = {
  render: () => (
    <OnBothLevels>
      <Row name="kanban · filter row, one size" align="end">
        <div className="w-64">
          <Input label="Filter" type="search" placeholder="id or title" />
        </div>
        <div className="w-52">
          <Select label="Assignee" options={ASSIGNEES} defaultValue="all" />
        </div>
        <Button variant="primary">
          New card
        </Button>
        <Button>Stress +20</Button>
        <Button>Clear filter</Button>
      </Row>
      <Row name="kanban · inline add" align="end">
        <ButtonGroup className="gap-2" aria-label="Add card">
          <Button type="button" size="sm" variant="primary">
            Add
          </Button>
          <Button type="button" size="sm">
            Done
          </Button>
        </ButtonGroup>
      </Row>
      <Row name="editor · title bar, one size">
        <Button size="icon" aria-label="Open file explorer">
          <NerdIcon name="folder" size="sm" />
        </Button>
        <span className="font-display text-base font-bold text-accent-primary">
          Editor
        </span>
        <Slot wide>
          <Input size="sm" type="search" aria-label="Search commands" placeholder="Search commands" />
        </Slot>
        <ButtonGroup aria-label="Editor view" className="flex-nowrap gap-2">
          <Button size="sm" variant="primary" aria-pressed>
            wrap
          </Button>
          <Button size="sm">
            slate
          </Button>
        </ButtonGroup>
      </Row>
      <WrongOnPurpose>
        <Row name="kanban · filter row" expect="flagged" align="end">
          <div className="w-64">
            <Input label="Filter" type="search" placeholder="id or title" />
          </div>
          <div className="w-52">
            <Select label="Assignee" options={ASSIGNEES} defaultValue="all" />
          </div>
          <Button variant="primary">
            New card
          </Button>
          <Button size="xs">Stress +20</Button>
          <Button size="xs">Clear filter</Button>
        </Row>
        <Row name="editor · title bar" expect="flagged">
          <Button size="icon" aria-label="Open file explorer">
            <NerdIcon name="folder" size="sm" />
          </Button>
          <span className="font-display text-base font-bold text-accent-primary">
            Editor
          </span>
          <ButtonGroup aria-label="Editor view" className="flex-nowrap gap-2">
            <Button size="xs" variant="primary" aria-pressed>
              wrap
            </Button>
            <Button size="xs">
              slate
            </Button>
          </ButtonGroup>
        </Row>
        <Tabs defaultValue="problems" variant="underline">
          <Row name="editor · panel tabs and close" expect="flagged" align="stretch">
            <TabsList label="Panel views" className="min-w-0 flex-1">
              <TabsTab value="problems">
                Problems <Badge accent="tertiary">3</Badge>
              </TabsTab>
              <TabsTab value="terminal">Terminal</TabsTab>
            </TabsList>
            <Button size="icon" aria-label="Close panel">
              <NerdIcon name="close" size="xs" />
            </Button>
          </Row>
          <TabsPanel value="problems">3 problems</TabsPanel>
          <TabsPanel value="terminal">$</TabsPanel>
        </Tabs>
      </WrongOnPurpose>
    </OnBothLevels>
  ),
};

/**
 * What a row the check measures is expected to do, as attributes to spread on a
 * container that is itself the row — an `Inline`, a `Toolbar`, a table row —
 * so the measured element is the one that owns the composition.
 */
function measured(
  name: string,
  {
    expect = 'aligned',
    step,
    baseline = false,
    wraps = false,
  }: { expect?: 'aligned' | 'flagged' | 'wraps'; step?: ControlSize; baseline?: boolean; wraps?: boolean } = {},
) {
  return {
    'data-control-row': expect,
    'data-row-name': name,
    ...(step ? { 'data-expect-step': step } : {}),
    ...(baseline ? { 'data-row-mode': 'baseline' } : {}),
    ...(wraps ? { 'data-row-wraps': '' } : {}),
  };
}

/** A field label's type, larger than the system sets it. */
const LARGE_LABELS = { '--ds-role-label-size': '1.25rem' } as CSSProperties;

function ViewSwitch() {
  const [view, setView] = useState('list');
  return <SegmentedControl label="View" hideLabel choices={VIEWS} value={view} onValueChange={setView} />;
}

/** A caption above a measured container, saying what it is. */
function Caption({ children }: { children: ReactNode }) {
  return <p className="m-0 text-xs text-content-muted">{children}</p>;
}

/**
 * Rows composed by their container (ADR 0012): the step is declared once, on
 * an `Inline`, and no control in it is given a size. Each is checked against
 * the step's *absolute* height, so inheritance that silently fell back to `md`
 * fails here even though every control would still agree. `sm` inside `lg`
 * shows the nearest declaration winning; a field row keeps its controls level
 * past helper and error text; badges in running text share the sentence's
 * baseline. The same rows composed the wrong way are at the end.
 */
export const Composition: Story = {
  render: () => (
    <OnBothLevels>
      {CONTROL_SIZES.map((size) => (
        <Stack key={size} gap="sm">
          <Caption>{`${size} · declared on the row, no control told a size`}</Caption>
          <Inline controlSize={size} {...measured(`${size} · declared on the row`, { step: size })}>
            <Slot>
              <Input aria-label="Filter" type="search" placeholder="id or title" />
            </Slot>
            <Slot>
              <Select aria-label="Assignee" options={ASSIGNEES} defaultValue="all" />
            </Slot>
            <TimeRangeProvider now={NOW}>
              <TimeRangePicker />
            </TimeRangeProvider>
            <ViewSwitch />
            <Button variant="primary">Add</Button>
            <Button square aria-label="Settings">
              <NerdIcon name="settings" />
            </Button>
            <Badge accent="quiet">12</Badge>
          </Inline>
        </Stack>
      ))}
      <Caption>sm row inside an lg column: the nearest declaration wins</Caption>
      <Stack controlSize="lg" gap="sm">
        <Inline {...measured('lg column, its own row', { step: 'lg' })}>
          <Slot wide>
            <Input aria-label="Search" type="search" placeholder="anything" />
          </Slot>
          <Button variant="primary">Search</Button>
        </Inline>
        <Inline controlSize="sm" {...measured('sm row nested in the lg column', { step: 'sm' })}>
          <Button>Recent</Button>
          <Button>Starred</Button>
          <Button square aria-label="More">
            <NerdIcon name="settings" />
          </Button>
        </Inline>
      </Stack>
      <Caption>field row: labels above, helper and error text under two fields, submit level with the controls</Caption>
      <Inline align="field" {...measured('field row, helper and error text')}>
        <Slot>
          <Input label="Title" placeholder="card title" helperText="Shown on the board" />
        </Slot>
        <Slot>
          <Select label="Assignee" options={ASSIGNEES} defaultValue="all" error="Pick a person" />
        </Slot>
        <Slot>
          <Input label="Estimate" placeholder="points" />
        </Slot>
        <FieldAction>
          <Button variant="primary">Add</Button>
        </FieldAction>
      </Inline>
      <Caption>field row with labels set larger: the empty label grows with them</Caption>
      <Inline align="field" style={LARGE_LABELS} {...measured('field row, larger labels')}>
        <Slot>
          <Input label="Title" placeholder="card title" />
        </Slot>
        <FieldAction>
          <Button variant="primary">Add</Button>
        </FieldAction>
      </Inline>
      <Caption>marks in running text, on the baseline</Caption>
      <Inline
        as="p"
        align="baseline"
        gap="sm"
        className="m-0 text-base"
        {...measured('badges in running text', { baseline: true })}
      >
        <span>Deployed to</span>
        <Tag text="production" />
        <span>with</span>
        <Badge accent="quiet">3 warnings</Badge>
        <span>and no failed checks.</span>
      </Inline>
      <WrongOnPurpose>
        <Caption>a row declared lg, held to the height of sm</Caption>
        <Inline controlSize="lg" {...measured('declared lg, checked as sm', { expect: 'flagged', step: 'sm' })}>
          <Button>One</Button>
          <Button>Two</Button>
        </Inline>
        <Caption>one lg button in an sm row</Caption>
        <Inline controlSize="sm" {...measured('an override breaks the row', { expect: 'flagged' })}>
          <Button>Keep</Button>
          <Button size="lg">Override</Button>
        </Inline>
        <Caption>a field row whose button has no FieldAction round it, so no label line above it</Caption>
        <Inline align="field" {...measured('field row, bare button', { expect: 'flagged' })}>
          <Slot>
            <Input label="Title" placeholder="card title" />
          </Slot>
          <Button variant="primary">Add</Button>
        </Inline>
        <Caption>larger labels on one field, not on the whole row</Caption>
        <Inline align="field" {...measured('field row, larger labels on the field only', { expect: 'flagged' })}>
          <div className="w-48" style={LARGE_LABELS}>
            <Input label="Title" placeholder="card title" />
          </div>
          <FieldAction>
            <Button variant="primary">Add</Button>
          </FieldAction>
        </Inline>
        <Caption>a field row lined up along the bottom, where help text pushes two fields up</Caption>
        <Inline align="end" {...measured('field row bottom-aligned', { expect: 'flagged' })}>
          <Slot>
            <Input label="Title" placeholder="card title" helperText="Shown on the board" />
          </Slot>
          <Slot>
            <Select label="Assignee" options={ASSIGNEES} defaultValue="all" error="Pick a person" />
          </Slot>
          <Slot>
            <Input label="Estimate" placeholder="points" />
          </Slot>
          <Button variant="primary">Add</Button>
        </Inline>
        <Caption>badges in a sentence, centred and not on its baseline</Caption>
        <Inline
          as="p"
          gap="sm"
          className="m-0 text-base"
          {...measured('badges in running text, centred', { expect: 'flagged', baseline: true })}
        >
          <span>Deployed to</span>
          <Tag text="production" />
          <span>with</span>
          <Badge accent="quiet">3 warnings</Badge>
          <span>and no failed checks.</span>
        </Inline>
      </WrongOnPurpose>
    </OnBothLevels>
  ),
};

/**
 * The rows the package composes itself, and the ones a page writes most: a
 * page header with its actions, a panel header in a card, a dialog footer with
 * a caller's buttons, controls in a table row, and a segmented tab strip beside
 * a button — the last not on the scale yet, so flagged until it is.
 */
export const InContext: Story = {
  render: () => (
    <OnBothLevels>
      <Caption>page header: the title's line carries the actions</Caption>
      <div {...measured('page header with actions', { step: 'md' })}>
        <PageHeader
          title="Runs"
          subtitle="Everything that ran today"
          actions={
            <>
              <Button>Export</Button>
              <Button variant="primary">New run</Button>
              <Button square aria-label="Settings">
                <NerdIcon name="settings" />
              </Button>
            </>
          }
        />
      </div>
      <Caption>panel header in a quiet card, xs</Caption>
      <Card variant="panel" weight="quiet">
        <Toolbar
          controlSize="xs"
          {...measured('card panel header', { step: 'xs' })}
          actions={
            <>
              <Button>Filter</Button>
              <Button square aria-label="Close panel">
                <NerdIcon name="close" />
              </Button>
            </>
          }
        >
          <span data-shape="title" className="font-display text-sm font-bold uppercase">
            Problems
          </span>
          <Badge accent="quiet">3</Badge>
        </Toolbar>
      </Card>
      <Caption>dialog footer, declared sm as Modal declares it, with a caller&apos;s buttons</Caption>
      <ButtonGroup controlSize="sm" aria-label="Dialog actions" {...measured('dialog footer with caller buttons', { step: 'sm' })}>
        <Button>Cancel</Button>
        <Button variant="secondary">Save draft</Button>
        <Button variant="primary">
          Publish
        </Button>
      </ButtonGroup>
      <Caption>controls in a table row, the table declared xs</Caption>
      <Table label="Deploys" data-control-size="xs">
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow {...measured('table row of xs controls', { step: 'xs' })}>
            <TableCell>api</TableCell>
            <TableCell>
              <Badge status accent="quiet">Live</Badge>
            </TableCell>
            <TableCell>
              <Select aria-label="Target" options={STATUSES} defaultValue="open" />
            </TableCell>
            <TableCell>
              <Inline gap="xs">
                <Button>Roll back</Button>
                <Button square aria-label="More">
                  <NerdIcon name="settings" />
                </Button>
              </Inline>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <WrongOnPurpose>
        <Caption>one control in a table row told md, the table declared xs</Caption>
        <Table label="Deploys, mixed" data-control-size="xs">
          <TableBody>
            <TableRow {...measured('table row with one control told md', { expect: 'flagged' })}>
              <TableCell>web</TableCell>
              <TableCell>
                <Badge status accent="quiet">Live</Badge>
              </TableCell>
              <TableCell>
                <Select aria-label="Target" options={STATUSES} defaultValue="open" />
              </TableCell>
              <TableCell>
                <Button size="md">Roll back</Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Caption>segmented tabs beside a button (tabs are not on the scale yet)</Caption>
        <Tabs defaultValue="list" variant="segmented">
          <Inline {...measured('segmented tabs beside a button', { expect: 'flagged' })}>
            <TabsList label="View">
              <TabsTab value="list">List</TabsTab>
              <TabsTab value="board">Board</TabsTab>
            </TabsList>
            <Button>Refresh</Button>
          </Inline>
          <TabsPanel value="list">list</TabsPanel>
          <TabsPanel value="board">board</TabsPanel>
        </Tabs>
      </WrongOnPurpose>
    </OnBothLevels>
  ),
};

/**
 * At the width the owner reviews on (390px): a toolbar too long for one line
 * wraps, and every line it wraps onto is one height and one centre. Its flagged
 * twin wraps the same way with one control on another step. The `Control rows`
 * check renders this story at 390px.
 */
export const Phone: Story = {
  render: () => (
    <OnBothLevels>
      <Caption>a filter toolbar, wrapped</Caption>
      <Toolbar
        label="Board"
        controlSize="sm"
        {...measured('toolbar wrapped at 390px', { expect: 'wraps', step: 'sm' })}
        actions={
          <>
            <Button>Clear</Button>
            <Button variant="primary">
              New card
            </Button>
          </>
        }
      >
        <Slot>
          <Input aria-label="Filter" type="search" placeholder="id or title" />
        </Slot>
        <Slot>
          <Select aria-label="Assignee" options={ASSIGNEES} defaultValue="all" />
        </Slot>
        <Button square aria-label="Settings">
          <NerdIcon name="settings" />
        </Button>
      </Toolbar>
      <WrongOnPurpose>
        <Caption>the toolbar above with one button told xs</Caption>
        <Toolbar
          label="Board, mixed"
          controlSize="sm"
          {...measured('toolbar wrapped, one control xs', { expect: 'flagged', wraps: true })}
          actions={
            <>
              <Button size="xs">Clear</Button>
              <Button variant="primary">
                New card
              </Button>
            </>
          }
        >
          <Slot>
            <Input aria-label="Filter" type="search" placeholder="id or title" />
          </Slot>
          <Slot>
            <Select aria-label="Assignee" options={ASSIGNEES} defaultValue="all" />
          </Slot>
        </Toolbar>
      </WrongOnPurpose>
    </OnBothLevels>
  ),
};
