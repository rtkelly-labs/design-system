import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { ChartIcon, DropletIcon, InboxIcon, LayersIcon, PrinterIcon, ReceiptIcon, StampIcon, TruckIcon } from '../icons';
import { IndexShell, ShellPage, ShellPageTitle, ShellPanel } from '../components/IndexShell';
import type { IndexShellGroup, IndexShellLive, IndexShellPage, IndexShellSection } from '../components/IndexShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Progress } from '../components/Progress';
import { LinkProvider } from '../components/LinkProvider';
import type { LinkComponentProps } from '../components/LinkProvider';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';

const meta: Meta<typeof IndexShell> = {
  title: 'Components/Layout/IndexShell',
  component: IndexShell,
  subcomponents: { ShellPage, ShellPageTitle, ShellPanel },
  tags: ['autodocs', 'stable'],
  parameters: {
    layout: 'fullscreen',
    // Each shell fills a window and listens for its own shortcut, so on the
    // docs page each one gets a window.
    docs: { story: { inline: false, height: '640px' } },
  },
  argTypes: {
    show: { control: 'check', options: ['icon', 'description', 'status'] },
    renderDetail: { control: false },
    groups: { control: false }, children: { control: false }, settings: { control: false }, facts: { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof IndexShell>;

// A print works: unrelated to the application the shell was cut from.
const GROUPS: IndexShellGroup[] = [
  {
    label: 'Today',
    items: [
      { id: 'orders', icon: InboxIcon, description: 'What came in, newest first', label: 'Orders', href: '#orders', note: '14 new', keywords: 'sales inbox' },
      { id: 'proofs', icon: StampIcon, description: 'Waiting for a yes', label: 'Proofs', href: '#proofs', note: '2 to check', noteIntent: 'warning', keywords: 'approve review' },
      { id: 'dispatch', icon: TruckIcon, description: 'Parcels and couriers', label: 'Dispatch', href: '#dispatch', keywords: 'shipping courier' },
    ],
  },
  {
    label: 'Workshop',
    items: [
      { id: 'presses', icon: PrinterIcon, description: 'What is running now', label: 'Presses', href: '#presses', note: '1 stopped', noteIntent: 'danger', keywords: 'machines' },
      { id: 'paper', icon: LayersIcon, description: 'Reams on the shelf', label: 'Paper stock', href: '#paper', keywords: 'inventory reorder' },
      { id: 'inks', icon: DropletIcon, description: 'Tins, and what to mix', label: 'Inks', href: '#inks', keywords: 'inventory colour' },
    ],
  },
  {
    label: 'Records',
    items: [
      { id: 'invoices', icon: ReceiptIcon, description: 'Sent, due and overdue', label: 'Invoices', href: '#invoices', keywords: 'billing accounts' },
      { id: 'reports', icon: ChartIcon, description: 'Sheets, hours and waste', label: 'Reports', href: '#reports', keywords: 'figures' },
    ],
  },
  {
    label: 'Customers',
    searchOnly: true,
    items: ['Alder Books', 'Fenwick Tea', 'Harbour Theatre', 'Marlow Museum'].map((label) => ({
      id: label,
      label,
      href: `#${label.toLowerCase().replace(' ', '-')}`,
    })),
  },
];

// What some of the pages have to say now. The rest have nothing, and stay small.
const LIVE: Record<string, IndexShellLive> = {
  presses: { figure: '1 stopped', text: ['Heidelberg 2: paper jam', 'Four running'] },
  proofs: { text: 'Tea labels and one more' },
  orders: { figure: 14, text: 'New since yesterday' },
  invoices: { text: '£2,530 is due this week' },
};
const LIVE_GROUPS = GROUPS.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, live: LIVE[item.id] })) }));

const CUSTOMERS = ['Alder Books', 'Fenwick Tea', 'Harbour Theatre', 'Marlow Museum'];
const JOBS = ['Letterpress cards', 'Exhibition posters', 'Tea labels', 'Season programme', 'Bookplates'];
const ORDERS = Array.from({ length: 28 }, (_, index) => ({
  id: 2041 - index,
  customer: CUSTOMERS[index % CUSTOMERS.length],
  job: JOBS[index % JOBS.length],
  sheets: 250 + ((index * 370) % 1900),
}));

function Orders({ rows = ORDERS }: { rows?: typeof ORDERS }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Job</TableHead>
          <TableHead>Sheets</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((order) => (
          <TableRow key={order.id}>
            <TableCell>{order.id}</TableCell>
            <TableCell>{order.customer}</TableCell>
            <TableCell>{order.job}</TableCell>
            <TableCell>{order.sheets}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * A page with nothing to keep on screen: the floating icon. The title and its
 * action scroll away with the page, and the icon stays in a margin the page
 * leaves for it. Scroll the page to see that nothing passes under it.
 */
export const Default: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'orders' },
  render: (args) => (
    <IndexShell {...args}>
      <ShellPage title="Orders" count={ORDERS.length} actions={<Button size="sm">New order</Button>}>
        <Orders />
      </ShellPage>
    </IndexShell>
  ),
};

/**
 * `menu="launcher"`: a tile for each page. One with something `live` to say is
 * bigger: a `figure` makes it large, `text` makes it wide. It is narrower than
 * the list, so more of the page stays in view. One tile is filled, for the most
 * pressing thing there is. The arrow keys move across and down.
 */
export const Launcher: Story = {
  args: { label: 'Works menu', groups: LIVE_GROUPS, activeId: 'orders', menu: 'launcher', defaultOpen: true },
  render: Default.render,
  play: async ({ canvas }) => {
    const entry = (name: RegExp) => canvas.getByRole('link', { name });
    entry(/^Orders/).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(entry(/^Proofs/)).toHaveFocus();
    // Past the large tile, and not to the row beside it.
    entry(/^Orders/).focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(entry(/^Presses/)).toHaveFocus();
  },
};

/** `highlight="current"`: the filled tile is the page you are on. What needs acting on has its count. */
export const LauncherCurrent: Story = {
  ...Launcher,
  args: { ...Launcher.args, highlight: 'current' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: /^Orders/ })).toHaveAttribute('data-filled');
  },
};

/** Names and figures longer than their tiles, an entry with no icon, and nothing that needs acting on, so nothing is filled. */
export const LauncherLongText: Story = {
  ...Launcher,
  args: {
    ...Launcher.args,
    activeId: 'terms',
    groups: [{
      label: 'Company',
      items: [
        { id: 'turnover', icon: ChartIcon, label: 'Turnover before returns and discounts', href: '#turnover', live: { figure: '£1,234,567.89', text: ['Up on the same week of last year, by a little', 'The books close on Friday'] } },
        { id: 'terms', label: 'Internationalisation', href: '#terms' },
        { id: 'stock', icon: LayersIcon, label: 'Stock taking and counting', href: '#stock' },
        { id: 'fleet', icon: TruckIcon, label: 'Delivery vans and couriers', href: '#fleet', live: { text: 'Six out, two in the yard and one at the garage until the end of next week' } },
      ],
    }],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-filled]')).toBeNull();
    for (const tile of canvasElement.querySelectorAll('[data-tile]')) await expect(tile.scrollWidth).toBeLessThanOrEqual(tile.clientWidth);
  },
};

/**
 * `dock` names the few pages people go between all day. With a mouse on a wide
 * screen they wait under the bottom edge, and only a handle is left on the page;
 * it keeps the count of what needs acting on. Pointing at it, or reaching it
 * with Tab, brings them up. The last button opens the menu, so there is no
 * corner control. Touch and narrow screens have the corner and no dock.
 */
export const Dock: Story = {
  args: { label: 'Works menu', groups: LIVE_GROUPS, activeId: 'orders', menu: 'launcher', dock: ['orders', 'proofs', 'presses', 'reports'] },
  render: Default.render,
};

/** The dock when it is reached for. Its last button opens the launcher. */
export const DockRaised: Story = {
  ...Dock,
  play: async ({ canvasElement }) => {
    const dock = canvasElement.querySelector<HTMLElement>('[data-slot="index-shell-dock"]')!;
    // Where there is no pointer to hover with, there is the corner instead.
    if (getComputedStyle(dock).display === 'none') return;
    within(dock).getByRole('link', { name: /^Orders/ }).focus();
    await waitFor(() => expect(dock.querySelector('ul')!.getBoundingClientRect().bottom).toBeLessThan(window.innerHeight));
  },
};

/**
 * An index longer than its window. A line at the end says there is more, and
 * names the groups that are out of view: cut between two groups, a list looks
 * finished. It goes when the end is reached, and pressing it moves on.
 */
export const MoreBelow: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'orders', defaultOpen: true, className: 'h-96' },
  render: (args) => (
    <IndexShell {...args}>
      <ShellPage title="Orders">
        <Orders />
      </ShellPage>
    </IndexShell>
  ),
  play: async ({ canvasElement }) => {
    const more = await within(canvasElement).findByRole('button', { name: /^More below: Records/ });
    const list = canvasElement.querySelector('[data-slot="index-shell-nav"]')!;
    list.scrollTop = list.scrollHeight;
    await waitFor(() => expect(more).not.toBeInTheDocument());
    list.scrollTop = 0;
    await within(canvasElement).findByRole('button', { name: /^More below/ });
  },
};

/**
 * The same page with something that must stay on screen: a selection, and the
 * button that acts on it. Passing `context` is what gives the page its bar.
 * The control has not moved.
 */
export const WithContext: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'orders' },
  render: (args) => (
    <IndexShell {...args}>
      <ShellPage
        title="Orders"
        context={
          <>
            <Badge accent="primary">3 selected</Badge>
            <Button size="sm" variant="primary">
              Send to press
            </Button>
          </>
        }
      >
        <Orders />
      </ShellPage>
    </IndexShell>
  ),
};

/**
 * `layout="panes"`: the page fills the window and its parts scroll. With
 * `titlePlacement="content"` the title sits at the top of the list, so the
 * proof beside it has the full height of the window. Below desktop width the
 * title goes back to the bar; showing one pane at a time is the page's own.
 */
export const Panes: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'proofs' },
  render: (args) => (
    <IndexShell {...args}>
      <ShellPage title="Proofs" count={5} layout="panes" titlePlacement="content">
        <div className="flex w-full shrink-0 flex-col border-edge-strong lg:w-72 lg:border-r-2">
          <ShellPageTitle />
          <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
            {JOBS.map((job, index) => (
              <li key={job}>
                <a
                  href={`#proof-${index}`}
                  aria-current={index === 1 ? 'true' : undefined}
                  className="block px-6 py-4 text-content-primary no-underline hover:bg-surface-raised aria-[current=true]:bg-surface-raised"
                >
                  <span className="block font-bold">{job}</span>
                  <span className="text-sm text-content-secondary">{CUSTOMERS[index % CUSTOMERS.length]}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden min-w-0 flex-1 flex-col gap-4 p-6 lg:flex">
          <h2 className="font-display text-3xl font-bold">Exhibition posters</h2>
          <p className="text-content-secondary">Two colours on 300gsm cotton. Fenwick Tea asked for a warmer red.</p>
          <div className="min-h-0 flex-1 border-2 border-edge-default bg-surface-sunken" />
        </div>
      </ShellPage>
    </IndexShell>
  ),
};

const FACTS = [
  { label: 'Presses', value: '1 stopped', intent: 'danger' as const, detail: 'Press 2 stopped at 09:40. The feeder is out of paper.' },
  { label: 'Signed in', value: 'Ada' },
];

/**
 * `settings` and `facts`, given once. With a mouse on a wide screen they are a
 * status bar, and each setting opens a menu of what it could be. By touch, or
 * on a narrow screen, one control in the bottom left opens them all.
 */
export const FooterWithOptions: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'orders', defaultOpen: true, facts: FACTS },
  // Held here so the story changes nothing outside itself. An application reads
  // and sets its theme with `useTheme`.
  render: function WithSettings(args) {
    const [theme, setTheme] = useState('sketch');
    const [rows, setRows] = useState('roomy');
    return (
      <IndexShell
        {...args}
        settings={[
          { label: 'Theme', value: theme, onValueChange: setTheme, choices: [{ value: 'slate', label: 'Slate' }, { value: 'sketch', label: 'Sketch' }] },
          { label: 'Rows', value: rows, onValueChange: setRows, choices: [{ value: 'roomy', label: 'Roomy' }, { value: 'snug', label: 'Snug' }, { value: 'tight', label: 'Tight' }] },
        ]}
      >
        <ShellPage title="Orders" count={ORDERS.length} actions={<Button size="sm">New order</Button>}>
          <Orders />
        </ShellPage>
      </IndexShell>
    );
  },
};

/**
 * `footer="corner"` for a product whose readers visit rather than live in it:
 * the one control on every screen, and no bar.
 */
export const FooterInTheCorner: Story = {
  args: { ...FooterWithOptions.args, footer: 'corner' },
  render: FooterWithOptions.render,
};

/**
 * The index, open on load. The page has moved aside and is still in view;
 * pressing it, Escape or the corner puts it back. Type to search: what does
 * not match dims in place, Enter opens the first match, and customers, which
 * are too many to list, appear only once they match.
 */
export const IndexOpen: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'orders', defaultOpen: true, facts: [{ label: 'Signed in', value: 'Ada' }] },
  render: Default.render,
};

/**
 * `show` decides what every entry carries: here an icon, a description and its
 * status. It is one choice for the whole index, so an application looks the
 * same in every section; the entries only supply the facts.
 */
export const IndexWithEverything: Story = {
  args: { ...IndexOpen.args, show: ['icon', 'description', 'status'] },
  render: Default.render,
};

const KEYS: Record<string, string> = { orders: 'G O', proofs: 'G P', dispatch: 'G D', presses: 'G R', invoices: 'G I' };

/**
 * `renderDetail` puts something of the application's own at the end of every
 * line, drawn by one function: here, the keys that open each page.
 */
export const CustomDetail: Story = {
  args: { ...IndexOpen.args, show: ['icon'], renderDetail: (item) => KEYS[item.id] && <kbd>{KEYS[item.id]}</kbd> },
  render: Default.render,
};

// The presses as a section: three pages, and a look at the floor.
const SECTIONS: IndexShellGroup[] = GROUPS.map((group) => ({
  ...group,
  items: group.items.map((item) => (item.id === 'presses'
    ? {
        id: 'presses',
        label: 'Presses',
        href: '#presses',
        icon: PrinterIcon,
        items: [
          { id: 'queue', label: 'Job queue', href: '#queue', note: 6 },
          { id: 'maintenance', label: 'Maintenance', href: '#maintenance', note: '1 stopped', noteIntent: 'danger' as const },
          { id: 'rota', label: 'Rota', href: '#rota' },
        ],
        overview: (accent) => (
          <div className="grid gap-6">
            <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-4">
              {[['Sheets today', '4,120'], ['Running now', '2 of 3']].map(([term, value]) => (
                <div key={term}>
                  <dt className="text-sm text-content-secondary">{term}</dt>
                  <dd className="m-0 font-display text-3xl font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <Progress label="Exhibition posters" value={64} accent={accent} />
          </div>
        ),
      }
    : item)),
}));

/**
 * An item with pages of its own is a section, marked with an arrow. What needs
 * acting on inside it shows on it: the stopped press is a note on one of its
 * pages.
 */
export const Sections: Story = {
  args: { ...IndexOpen.args, groups: SECTIONS },
  render: Default.render,
};

/**
 * Stepped into Presses. The way back, the title and the pages are the shell's;
 * the figures under them are the section's `overview`, which can be anything. It
 * is given the group's accent, so the bar matches the section.
 */
export const SteppedIn: Story = {
  args: Sections.args,
  render: Default.render,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Presses/ }));
  },
};

const place = (label: string, more: Partial<IndexShellPage> = {}): IndexShellPage => ({ id: label, label, href: `#${label.toLowerCase().replaceAll(' ', '-')}`, ...more });

// A printed sheet, small: enough to tell one design from another.
function Sheet({ title, lines, wide = false }: { title: string; lines: readonly string[]; wide?: boolean }) {
  return (
    <div className={`border border-edge-default bg-surface-raised p-4 text-content-primary ${wide ? 'w-72' : 'w-48'}`}>
      <p className="m-0 mb-2 border-b-4 border-accent-primary pb-2 type-heading-3">{title}</p>
      {lines.map((line) => <p key={line} className="m-0 type-note text-content-secondary">{line}</p>)}
    </div>
  );
}

const DESIGNS: IndexShellSection = {
  id: 'designs',
  label: 'Designs',
  href: '#designs',
  groups: [
    {
      label: 'Cards',
      items: [
        place('Calling card', {
          description: 'Two sides, one ink',
          preview: [
            { label: 'Front', content: <Sheet title="Ada Marlow" lines={['Printer']} /> },
            { label: 'Back', content: <Sheet title="Marlow Press" lines={['12 Canal Street', 'Open Tuesday to Saturday']} /> },
          ],
        }),
        place('Invitation', { description: 'Folded once', preview: <Sheet title="You are invited" lines={['Saturday 14 March', 'Seven until late']} /> }),
        place('Thank you note', { description: 'No design yet' }),
      ],
    },
    {
      label: 'Posters',
      items: [
        place('Exhibition', { description: 'A2, three inks', preview: <Sheet wide title="Forms in Ink" lines={['Marlow Museum', '3 April to 20 June']} /> }),
        place('Season programme', { description: 'A1, folded to A5', preview: <Sheet wide title="Spring at the Harbour" lines={['Eleven plays', 'Four concerts']} /> }),
      ],
    },
    { label: 'Labels', items: [place('Tea tin', { preview: <Sheet title="Assam" lines={['Loose leaf', '125 g']} /> }), place('Bookplate'), place('Jar')] },
  ],
};

/**
 * A section too long for one list has `groups` in place of `items`: its parts,
 * with the pages of one beside them. The index opens on the part you are in.
 * Down from the search field goes to your page, left to the parts, and right
 * back in.
 */
export const SectionInParts: Story = {
  args: {
    label: 'Works menu',
    groups: [GROUPS[0]!, { label: 'Library', items: [{ ...DESIGNS, groups: DESIGNS.groups?.map((part) => ({ ...part, items: part.items.map((item) => ({ ...item, preview: undefined })) })) }] }],
    activeId: 'Exhibition',
    defaultOpen: true,
  },
  render: (args) => <IndexShell {...args}><ShellPage title="Exhibition"><Orders rows={ORDERS.slice(0, 5)} /></ShellPage></IndexShell>,
};

/**
 * The same section with a `preview` on its pages, which is all that adds the
 * panel. It shows the page you are on, then whatever the pointer rests on or
 * the keyboard reaches. An entry can have several: right steps through them. On a
 * phone or a touch screen the pages are tiles instead, two or more to a row.
 */
export const WithPreviews: Story = {
  args: { ...SectionInParts.args, groups: [GROUPS[0]!, { label: 'Library', items: [DESIGNS] }], activeId: 'Calling card' },
  render: (args) => <IndexShell {...args}><ShellPage title="Calling card"><Orders rows={ORDERS.slice(0, 5)} /></ShellPage></IndexShell>,
};

/** A small index can have previews too, with no section to step into. */
export const PreviewsInAList: Story = {
  args: {
    label: 'Designs',
    groups: DESIGNS.groups!.slice(0, 2),
    activeId: 'Invitation',
    defaultOpen: true,
  },
  render: (args) => <IndexShell {...args}><ShellPage title="Invitation"><Orders rows={ORDERS.slice(0, 5)} /></ShellPage></IndexShell>,
};

/**
 * A section in a section is stepped into the same way, and the index opens as
 * deep as you are. The way back goes out one step at a time. A search says
 * which "Service log" is which.
 */
export const DeepSections: Story = {
  args: {
    label: 'Works menu',
    groups: [
      GROUPS[0]!,
      {
        label: 'Workshop',
        items: ['Letterpress', 'Litho'].map((room) => ({
          id: room,
          label: room,
          items: ['Press 1', 'Press 2'].map((press) => ({
            id: `${room} ${press}`,
            label: press,
            items: [
              place('Running now', { id: `${room} ${press} now`, note: '620 of 1,000' }),
              place('Service log', { id: `${room} ${press} log`, ...(press === 'Press 2' && { note: 'Overdue', noteIntent: 'warning' as const }) }),
            ],
          })),
        })),
      },
    ],
    activeId: 'Litho Press 2 log',
    defaultOpen: true,
  },
  render: (args) => <IndexShell {...args}><ShellPage title="Service log"><Orders rows={ORDERS.slice(0, 5)} /></ShellPage></IndexShell>,
};

/**
 * What the page adds. This one renders a `ShellPanel` with two places on it, one
 * thing to do, and content of its own. The shell draws the heading and the
 * entries as it draws the rest, the search finds them, and they are gone when
 * the page is. An action closes the index first, then runs.
 */
export const PageAddsToIt: Story = {
  args: { label: 'Works menu', groups: GROUPS, activeId: 'presses', defaultOpen: true },
  render: (args) => (
    <IndexShell {...args}>
      <ShellPage title="Heidelberg 1">
        <ShellPanel
          label="This press"
          items={[
            { id: 'today', label: 'On it today', href: '#today', note: ORDERS.length },
            { id: 'service', label: 'Service log', href: '#service' },
            { id: 'stop', label: 'Stop the press', onSelect: () => {} },
          ]}
        >
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm text-content-secondary">Tea labels, 620 of 1,000 sheets</p>
            <Progress label="Tea labels" value={62} />
          </div>
        </ShellPanel>
        <Orders />
      </ShellPage>
    </IndexShell>
  ),
};

/**
 * Interactive: links go through the `LinkProvider`, as a client-side router
 * would take them, and each page says for itself whether it has a bar.
 * Invoices has a filter to keep on screen; the others do not.
 */
export const Navigating: Story = {
  render: () => <NavigatingExample />,
};

// Paths rather than hashes: the `LinkProvider` leaves an in-page `#` link to the browser.
const ROUTED = GROUPS.map((group) => ({
  ...group,
  items: group.items.map((item) => ({ ...item, ...(item.href && { href: item.href.replace('#', '/') }) })),
}));

function NavigatingExample() {
  const [active, setActive] = useState('orders');
  const [customer, setCustomer] = useState<string>();
  const title = ROUTED.flatMap((group) => group.items).find((item) => item.id === active)?.label ?? 'Orders';
  const [Link] = useState(() => function Link({ href, onClick, children, ...rest }: LinkComponentProps) {
    return (
      <a
        href={href}
        {...rest}
        onClick={(event) => {
          event.preventDefault();
          onClick?.(event);
          // One that would open another tab leaves this page as it is.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const next = ROUTED.flatMap((group) => group.items).find((item) => item.href === href);
          if (next) setActive(next.id);
        }}
      >
        {children}
      </a>
    );
  });
  const filter = CUSTOMERS.map((name) => (
    <Button
      key={name}
      size="sm"
      aria-pressed={customer === name}
      variant={customer === name ? 'primary' : 'quiet'}
      onClick={() => setCustomer(customer === name ? undefined : name)}
    >
      {name}
    </Button>
  ));

  return (
    <LinkProvider component={Link}>
      <IndexShell label="Works menu" groups={ROUTED} activeId={active}>
        <ShellPage key={active} title={title} context={active === 'invoices' ? filter : undefined}>
          <Orders rows={active === 'invoices' && customer ? ORDERS.filter((o) => o.customer === customer) : ORDERS} />
        </ShellPage>
      </IndexShell>
    </LinkProvider>
  );
}
