import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ButtonGroup } from '../components/ButtonGroup';
import { Checkbox } from '../components/Checkbox';
import { FilterBar } from '../components/FilterBar';
import { Input } from '../components/Input';
import { NerdIcon } from '../components/NerdIcon';
import { Pagination } from '../components/Pagination';
import { Select } from '../components/Select';
import { Switch } from '../components/Switch';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../components/Tabs';
import { Tag } from '../components/Tag';
import { TimeRangePicker, TimeRangeProvider } from '../components/TimeRange';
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
 * the proof the check is not passing by measuring nothing.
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
          'Controls composed on one line, at every step of the control scale (`xs` 28px, `sm` 32px, `md` 40px, `lg` 48px) and on both Levels. Every control in a row is one border-box height with one centre line, and a label, badge or toggle beside them sits on that line — measured in a browser by the `Control rows` check (ADR 0011). A row picks one step: the sample rows written with two steps on one line are reproduced as they are, and the check flags them.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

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
      <p className="m-0 text-xs text-content-muted">
        {name}
        {expect === 'flagged' ? ' — as the sample writes it; the check must flag it' : ''}
      </p>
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

/** The same rows on both Levels. */
function OnBothLevels({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      {(['midnight', 'sketch'] as const).map((level) => (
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
          SEARCH
        </Button>
        <Badge accent="quiet">12 RESULTS</Badge>
      </Row>
      <Row name={`${size} · filter bar`}>
        <Slot>
          <Select size={size} aria-label="Status" options={STATUSES} defaultValue="open" />
        </Slot>
        <Slot>
          <Input size={size} aria-label="Filter" placeholder="id or title" />
        </Slot>
        <ButtonGroup aria-label="View">
          <Button size={size}>LIST</Button>
          <Button size={size} variant="secondary">
            BOARD
          </Button>
        </ButtonGroup>
        <Tag text="frontend" />
      </Row>
      <Row name={`${size} · form row, label beside`}>
        <Slot wide>
          <Input size={size} label="Email" labelPlacement="beside" placeholder="you@example.com" />
        </Slot>
        <Button size={size} variant="primary" bracketed>
          SUBSCRIBE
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
          ADD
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
        <Button size={size}>REFRESH</Button>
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
 * The composites that size themselves to the `md` step: `FilterBar` and
 * `Pagination`, each beside the controls they usually share a line with.
 */
export const Composites: Story = {
  render: () => (
    <OnBothLevels>
      <Row name="md · filter bar beside its actions">
        <div className="min-w-0 flex-1">
          <FilterBar hideLabel defaultFilters={[{ key: 'status', operator: '=', value: 'open' }]} />
        </div>
        <Button variant="primary">APPLY</Button>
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
    <section data-theme="midnight" aria-label="midnight" className="bg-surface-base p-4 text-content-primary">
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
 * Each appears twice. As the sample writes it, it is `flagged`: the sample puts
 * two sizes on one line, which no scale can align, and the check must say so.
 * Its twin gives every control in the line one size, which is the sample-side
 * fix, and must pass.
 */
export const SampleRows: Story = {
  render: () => (
    <OnBothLevels>
      <Row name="kanban · filter row" expect="flagged" align="end">
        <div className="w-64">
          <Input label="Filter" type="search" placeholder="id or title" />
        </div>
        <div className="w-52">
          <Select label="Assignee" options={ASSIGNEES} defaultValue="all" />
        </div>
        <Button variant="primary" bracketed>
          NEW CARD
        </Button>
        <Button size="xs">STRESS +20</Button>
        <Button size="xs">CLEAR FILTER</Button>
      </Row>
      <Row name="kanban · filter row, one size" align="end">
        <div className="w-64">
          <Input label="Filter" type="search" placeholder="id or title" />
        </div>
        <div className="w-52">
          <Select label="Assignee" options={ASSIGNEES} defaultValue="all" />
        </div>
        <Button variant="primary" bracketed>
          NEW CARD
        </Button>
        <Button>STRESS +20</Button>
        <Button>CLEAR FILTER</Button>
      </Row>
      <Row name="kanban · inline add" align="end">
        <ButtonGroup className="gap-2" aria-label="Add card">
          <Button type="button" size="sm" variant="primary">
            ADD
          </Button>
          <Button type="button" size="sm">
            DONE
          </Button>
        </ButtonGroup>
      </Row>
      <Row name="editor · title bar" expect="flagged">
        <Button size="icon" aria-label="Open file explorer">
          <NerdIcon name="folder" size="sm" />
        </Button>
        <span className="font-display text-base font-bold uppercase tracking-wider text-accent-primary">
          [ rtk.edit ]
        </span>
        <ButtonGroup aria-label="Editor view" className="flex-nowrap gap-2">
          <Button size="xs" variant="primary" bracketed aria-pressed>
            wrap
          </Button>
          <Button size="xs" bracketed>
            midnight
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
      <Row name="editor · title bar, one size">
        <Button size="icon" aria-label="Open file explorer">
          <NerdIcon name="folder" size="sm" />
        </Button>
        <span className="font-display text-base font-bold uppercase tracking-wider text-accent-primary">
          [ rtk.edit ]
        </span>
        <Slot wide>
          <Input size="sm" type="search" aria-label="Search commands" placeholder="Search commands" />
        </Slot>
        <ButtonGroup aria-label="Editor view" className="flex-nowrap gap-2">
          <Button size="sm" variant="primary" bracketed aria-pressed>
            wrap
          </Button>
          <Button size="sm" bracketed>
            midnight
          </Button>
        </ButtonGroup>
      </Row>
    </OnBothLevels>
  ),
};
