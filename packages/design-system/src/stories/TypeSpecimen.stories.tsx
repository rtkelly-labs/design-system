import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TypeSpecimen } from '../components/docs/figures/TypeSpecimen';
import type { TypeSet } from '../theme/type';

const meta: Meta<typeof TypeSpecimen> = {
  title: 'Foundations/Type Roles',
  component: TypeSpecimen,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'The nine type roles. A component asks for a role by what the text is, and the fonts, sizes and strengths behind it are settings that a level, a page or one container can swap.' } } },
};

export default meta;
type Story = StoryObj<typeof TypeSpecimen>;

/** The sizes for pages that are read: an article, a form, a settings page. */
export const Page: Story = { args: { set: 'page' } };

/** The sizes for screens that are scanned: a dashboard, a console, a table of records. Nothing goes below 13px. */
export const Dense: Story = { args: { set: 'dense' } };

/** The same markup with four settings swapped on its container: both text fonts, the strong weight and the label's own strength. */
export const Swapped: Story = {
  args: {
    set: 'page',
    style: { '--ds-font-body': 'var(--ds-font-mono)', '--ds-font-display': 'var(--ds-font-mono)', '--ds-weight-bold': 600, '--ds-role-label-strength': 400 } as CSSProperties,
  },
};

/** Your own set, from one rule in your own stylesheet: quieter labels, larger reading text and a title in sentence case. */
export const YourOwnSet: Story = {
  args: { set: 'reading' },
  render: (args) => (
    <>
      <style>{`[data-type-set="reading"] {
  --ds-role-title-case: none;
  --ds-role-body-size: 1.125rem;
  --ds-role-label-strength: var(--ds-ink-weight);
}`}</style>
      <TypeSpecimen {...args} />
    </>
  ),
};

function Panel({ set }: { set: TypeSet }) {
  return (
    <section data-type-set={set} className="flex min-w-0 flex-col gap-4 border border-edge-default bg-surface-raised p-4 text-content-primary">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 type-heading">Payouts</h3>
        <span className="type-stamp text-intent-success">Settled</span>
      </header>
      <p className="m-0 type-body text-content-secondary">Each payout is retried twice before it is handed to a person.</p>
      <div>
        <p className="m-0 type-label text-content-secondary">Paid this month</p>
        <p className="m-0 type-stat">£1,284.07</p>
        <p className="m-0 type-note text-content-muted">21 payouts in 4 currencies</p>
      </div>
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-edge-subtle pt-3">
        {[['po_7f3a', '912.50'], ['po_81c0', '371.57']].map(([id, amount]) => (
          <div key={id} className="col-span-2 grid grid-cols-subgrid">
            <dt className="type-code">{id}</dt>
            <dd className="m-0 type-data">{amount}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** One panel in each set. The markup is the same; only `data-type-set` on the container differs. */
export const InUse: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Panel set="page" />
      <Panel set="dense" />
    </div>
  ),
};
