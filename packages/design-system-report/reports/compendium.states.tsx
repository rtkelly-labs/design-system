/**
 * What a control looks like in each state it has, as one table: its kinds down the side, its states
 * across the top (or the other way round, where a field needs the width). A cell a state made a reader
 * hold one box in mind while looking for the next; in a table the difference is beside its neighbour.
 *
 * Each table is typed against the component's own props (`Partial<Props>`), so a prop the component
 * does not have is a compile error, and `compendium.test.ts` proves no two cells of a table look the
 * same, so a prop that does nothing (an invented state) fails too.
 *
 * Not here, because they cannot be shown in a static document: `:hover`, `:focus`, `:active`,
 * `:focus-visible`, and open popups. They are not simulated with classes, which would show a state the
 * stylesheet does not have.
 */

import { type ComponentProps, type ComponentType, type ReactNode } from 'react';
import { Button } from '../../design-system/src/components/Button';
import { Checkbox } from '../../design-system/src/components/Checkbox';
import { Input, TextArea } from '../../design-system/src/components/Input';
import { NerdIcon } from '../../design-system/src/components/NerdIcon';
import { Radio, RadioGroup } from '../../design-system/src/components/RadioGroup';
import { Select } from '../../design-system/src/components/Select';
import { Switch } from '../../design-system/src/components/Switch';
import type { PlateState } from './compendium.registry';

export interface Comparison<P> {
  /** Props every cell starts from. */
  base: P;
  /** Props by label. A cell is `base`, then its row, then its column. */
  rows: Readonly<Record<string, Partial<P>>>;
  columns: Readonly<Record<string, Partial<P>>>;
  /** Columns never narrower than their content, for a control that sizes to its label; the rest share the width. */
  hug?: boolean;
}

/** The attributes that carry required / read-only without drawing it. Stripped to compare looks. */
const STATE_ONLY_ATTRS = /\s(?:data-required|data-readonly|aria-required|aria-readonly|required|readOnly)(?:="[^"]*")?(?=[\s/>])/g;
export const stripStateOnlyAttrs = (html: string) => html.replace(STATE_ONLY_ATTRS, '');

function cellProps<P extends object>(c: Comparison<P>, row: string, column: string): P {
  return { ...c.base, ...c.rows[row], ...c.columns[column] };
}

function ComparisonTable<P extends object>({ of: Component, comparison: c }: { of: ComponentType<P>; comparison: Comparison<P> }) {
  const columns = Object.keys(c.columns);
  // A pending button sits in its press, 4px over: the right padding is the room it needs.
  const inset = c.hug ? 'pl-1.5 pr-1' : 'pl-3';
  const track = c.hug ? 'minmax(max-content, 1fr)' : 'minmax(0, 1fr)';
  return (
    // A table to a screen reader, a grid to the eye. Roles rather than `<table>`, which cannot give one column its
    // content's width and share the rest equally.
    <div role="table" className="grid" style={{ gridTemplateColumns: `auto repeat(${columns.length}, ${track})` }}>
      <div role="row" className="contents">
        <span role="cell" />
        {columns.map((column) => (
          <span key={column} role="columnheader" className={`type-label pb-2 text-content-secondary ${inset}`}>
            {column}
          </span>
        ))}
      </div>
      {Object.keys(c.rows).map((row) => (
        <div key={row} role="row" className="contents">
          <span role="rowheader" className="type-label border-t border-edge-default py-3 text-content-primary">
            {row}
          </span>
          {columns.map((column) => (
            <div key={column} role="cell" className={`border-t border-edge-default py-2.5 ${inset}`}>
              <Component {...cellProps(c, row, column)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

type ButtonP = ComponentProps<typeof Button>;
export const BUTTON_VARIANTS: Comparison<ButtonP> = {
  base: { children: 'Save changes' },
  rows: {
    Quiet: { variant: 'quiet' },
    Secondary: { variant: 'secondary' },
    Primary: { variant: 'primary' },
    Tertiary: { variant: 'tertiary' },
    Inverse: { variant: 'inverse' },
    Danger: { variant: 'danger' },
  },
  columns: { Enabled: {}, Disabled: { disabled: true }, Pending: { pending: true, pendingLabel: 'Saving' } },
  hug: true,
};
export const BUTTON_SIZES: Comparison<ButtonP> = {
  base: { children: 'Save' },
  rows: { Text: {}, Icon: { children: <NerdIcon name="close" aria-hidden="true" />, square: true, 'aria-label': 'Close' } as Partial<ButtonP> },
  columns: { 'Extra small': { size: 'xs' }, Small: { size: 'sm' }, Medium: { size: 'md' }, Large: { size: 'lg' } },
  hug: true,
};

type CheckboxP = ComponentProps<typeof Checkbox>;
export const CHECKBOX: Comparison<CheckboxP> = {
  base: { label: 'Accept the terms' },
  rows: { Unchecked: {}, Checked: { defaultChecked: true }, Mixed: { indeterminate: true } },
  columns: { Enabled: {}, Disabled: { disabled: true }, Invalid: { error: 'Accept to continue' } },
};

type SwitchP = ComponentProps<typeof Switch>;
export const SWITCH: Comparison<SwitchP> = {
  base: { label: 'Send reports' },
  rows: { Off: {}, On: { defaultChecked: true } },
  columns: { Enabled: {}, Disabled: { disabled: true }, Invalid: { error: 'Set by policy' } },
};

type RadioGroupP = ComponentProps<typeof RadioGroup>;
export const RADIO_GROUP: Comparison<RadioGroupP> = {
  base: { legend: 'Deployment', children: [<Radio key="c" value="cloud" label="Cloud" />, <Radio key="h" value="hybrid" label="Hybrid" />] },
  rows: { 'None chosen': {}, 'One chosen': { defaultValue: 'cloud' } },
  columns: { Enabled: {}, Disabled: { disabled: true }, Invalid: { error: 'Choose one' } },
};

type SelectP = ComponentProps<typeof Select>;
export const SELECT: Comparison<SelectP> = {
  base: {
    label: 'Region',
    defaultValue: 'us-east-1',
    options: [
      { label: 'us-east-1', value: 'us-east-1' },
      { label: 'eu-west-2', value: 'eu-west-2' },
    ],
  },
  rows: { Enabled: {}, Disabled: { disabled: true }, Invalid: { error: 'Pick a region' } },
  columns: { Styled: {}, Native: { native: true } },
};

type FieldP = Pick<ComponentProps<typeof Input> & ComponentProps<typeof TextArea>, 'label' | 'defaultValue' | 'helperText' | 'error' | 'disabled' | 'required' | 'readOnly'> & { multiline?: boolean };
function Field({ multiline, ...props }: FieldP) {
  return multiline ? <TextArea rows={2} {...props} /> : <Input {...props} />;
}
export const INPUT: Comparison<FieldP> = {
  base: { label: 'Project name', defaultValue: 'edge-cache' },
  rows: { Enabled: {}, 'With help': { helperText: 'Shown in the dashboard' }, Disabled: { disabled: true }, Invalid: { error: 'Too long by 3 characters' } },
  columns: { Input: {}, TextArea: { multiline: true, label: 'Notes', defaultValue: 'Rolled back at noon' } },
};

const plate = <P extends object>(id: string, Component: ComponentType<P>, comparison: Comparison<P>): PlateState => ({
  id,
  from: 'custom',
  render: () => <ComparisonTable of={Component} comparison={comparison} />,
});

const AnyButton = Button as ComponentType<ButtonP>;
export const buttonStates = () => [plate('variants', AnyButton, BUTTON_VARIANTS), plate('sizes', AnyButton, BUTTON_SIZES)];
export const checkboxStates = () => [plate('states', Checkbox, CHECKBOX)];
export const switchStates = () => [plate('states', Switch, SWITCH)];
export const inputStates = () => [plate('states', Field, INPUT)];
export const selectStates = () => [plate('states', Select, SELECT)];
export const radioGroupStates = () => [plate('states', RadioGroup, RADIO_GROUP)];

export interface ComparisonUnderTest {
  name: string;
  cells: { id: string; node: ReactNode }[];
  /** The first cell again, with each state the component carries and no stylesheet draws. */
  undrawn: { id: string; node: ReactNode }[];
}

function underTest<P extends object>(name: string, Component: ComponentType<P>, c: Comparison<P>, undrawn: Readonly<Record<string, Partial<P>>> = {}): ComparisonUnderTest {
  const columns = Object.keys(c.columns);
  const cells = Object.keys(c.rows).flatMap((row) => columns.map((column) => ({ id: `${row} / ${column}`, node: <Component {...cellProps(c, row, column)} /> })));
  const first = cellProps(c, Object.keys(c.rows)[0]!, columns[0]!);
  return { name, cells, undrawn: Object.entries(undrawn).map(([id, props]) => ({ id, node: <Component {...first} {...props} /> })) };
}

/**
 * Every table with its component, for the test that no state is invented. The last argument is what the
 * markup carries and nothing draws (`required`, `read-only`): left out of the plate, and proven to differ
 * in those attributes alone, so it cannot hide a state that does change the look. Giving them a cue is a
 * design-system decision, not a plate fix; when a component gains one, the test fails and the state
 * belongs in its table.
 */
export const COMPARISONS: readonly ComparisonUnderTest[] = [
  underTest('Button variants', AnyButton, BUTTON_VARIANTS),
  underTest('Button sizes', AnyButton, BUTTON_SIZES),
  underTest('Checkbox', Checkbox, CHECKBOX, { required: { required: true } }),
  underTest('Switch', Switch, SWITCH, { required: { required: true } }),
  underTest('Input', Field, INPUT, { required: { required: true }, 'read-only': { readOnly: true } }),
  underTest('Select', Select, SELECT, { required: { required: true } }),
  underTest('RadioGroup', RadioGroup, RADIO_GROUP, { required: { required: true }, 'read-only': { readOnly: true } }),
];
