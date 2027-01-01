import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { TypeSpecimen } from '../components/docs/figures/TypeSpecimen';
import type { TypeSet } from '../theme/type';

const meta: Meta<typeof TypeSpecimen> = {
  title: 'Foundations/Type Roles',
  component: TypeSpecimen,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'Every type role, with headings in four levels. A component asks for a role by what the text is, and the fonts, sizes and strengths behind it are settings that a level, a page or one container can swap.' } } },
};

export default meta;
type Story = StoryObj<typeof TypeSpecimen>;

/** Every role in both sets. `page` is for pages that are read: an article, a form. `dense` is for screens that are scanned: a dashboard, a table of records. */
export const Sets: Story = { args: { sets: ['page', 'dense'] } };

/** With no set named, one column in whatever set the container has. */
export const InPlace: Story = {};

/** The same markup with four settings swapped on its container: both text fonts, the strong weight and the label's own strength. */
export const Swapped: Story = {
  args: {
    style: { '--ds-font-body': 'var(--ds-font-mono)', '--ds-font-display': 'var(--ds-font-mono)', '--ds-weight-bold': 600, '--ds-role-label-strength': 400 } as CSSProperties,
  },
};

/** A set of your own beside `page`, from one rule in your own stylesheet: a title in sentence case, larger reading text and quieter labels. */
export const YourOwnSet: Story = {
  args: { sets: ['page', 'reading'] },
  render: (args) => (
    <>
      <style>{`[data-type-set="reading"] {
  --ds-role-heading-1-case: none;
  --ds-role-body-size: 1.125rem;
  --ds-role-label-strength: var(--ds-ink-weight);
}`}</style>
      <TypeSpecimen {...args} />
    </>
  ),
};

const LONG_TITLES: readonly (readonly [lang: string, text: string])[] = [
  ['de', 'Datenschutzgrundverordnung für Kleinunternehmen'],
  ['fi', 'Järjestelmänvalvojakäyttöoikeusasetukset'],
  ['en', 'acme.billing.release.checks.accessibility'],
];

/** Titles with a word longer than the line, in German, in Finnish and as a name with no spaces. A heading breaks the word, so it stays inside its box. */
export const LongWords: Story = {
  render: () => (
    <div className="flex w-64 flex-col gap-6 border border-edge-default p-4 text-content-primary">
      {LONG_TITLES.map(([lang, text]) => (
        <div key={lang} lang={lang} className="flex flex-col gap-2">
          <p className="m-0 type-heading-1">{text}</p>
          <p className="m-0 type-heading-2">{text}</p>
          <p className="m-0 type-heading-3">{text}</p>
          <p className="m-0 type-heading-4">{text}</p>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [, text] of LONG_TITLES) {
      for (const title of canvas.getAllByText(text)) await expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    }
  },
};

/** German titles as they are by default, and with `--ds-heading-hyphens: auto` on their container. Only a long word gets a hyphen, and the browser needs the page's `lang` to place it. */
export const Hyphens: Story = {
  render: () => (
    <div lang="de" className="flex flex-wrap gap-6 text-content-primary">
      {(['manual', 'auto'] as const).map((hyphens) => (
        <section key={hyphens} aria-label={hyphens} style={{ '--ds-heading-hyphens': hyphens } as CSSProperties} className="flex w-72 flex-col gap-2 border border-edge-default p-4">
          <p lang="en" className="m-0 type-note text-content-muted">{hyphens === 'auto' ? 'Hyphens on' : 'Hyphens off'}</p>
          <p className="m-0 type-heading-1">Datenschutzgrundverordnung</p>
          <p className="m-0 type-heading-2">Rechnungen automatisch verarbeiten und Kunden benachrichtigen</p>
          <h3 className="m-0 type-heading-3">Benachrichtigungseinstellungen für <code>notificationPreferencesOverride</code></h3>
          <p className="m-0 type-heading-4">Kennung <span className="type-code">notificationPreferencesOverride</span></p>
        </section>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const on = canvas.getByRole('region', { name: 'auto' });
    const off = canvas.getByRole('region', { name: 'manual' });
    await expect(getComputedStyle(on.querySelector('h3')!).hyphens).toBe('auto');
    await expect(getComputedStyle(on.querySelector('code')!).hyphens).toBe('manual');
    await expect(getComputedStyle(on.querySelector('.type-code')!).hyphens).toBe('manual');
    await expect(getComputedStyle(off.querySelector('h3')!).hyphens).toBe('manual');
  },
};

function Panel({ set }: { set: TypeSet }) {
  return (
    <figure data-type-set={set} className="m-0 flex min-w-0 flex-col gap-2 text-content-primary">
      <figcaption className="type-label text-content-muted">{set === 'page' ? 'Page' : 'Dense'}</figcaption>
      <section className="flex flex-1 flex-col gap-4 border border-edge-default bg-surface-raised p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 type-heading-3">Payouts</h3>
        <span className="type-status text-intent-success">Settled</span>
      </header>
      <p className="m-0 type-body text-content-secondary">Each payout is retried twice before it is handed to a person.</p>
      <div>
        <p className="m-0 type-label text-content-secondary">Paid this month</p>
        <p className="m-0 type-stat">£1,284.07</p>
        <p className="m-0 mt-1 type-note text-content-muted">21 payouts in 4 currencies</p>
      </div>
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-edge-subtle pt-3">
        {[['po_7f3a', '912.50'], ['po_81c0', '371.57']].map(([id, amount]) => (
          <div key={id} className="col-span-2 grid grid-cols-subgrid items-baseline">
            <dt className="type-code">{id}</dt>
            <dd className="m-0 type-data">{amount}</dd>
          </div>
        ))}
      </dl>
      </section>
    </figure>
  );
}

/** One panel in each set. The markup is the same; only `data-type-set` on the container differs. */
export const InUse: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-4">
      <Panel set="page" />
      <Panel set="dense" />
    </div>
  ),
};
