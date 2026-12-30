import * as React from 'react';
import { cn } from '../../../lib/recipe';
import { shapeClass } from '../../../lib/shape';
import { TYPE_ROLES, TYPE_SET_ATTRIBUTE, type TypeRole, type TypeSet } from '../../../theme/type';

export interface TypeSpecimenProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The sets to compare, one column each: `page` for reading, `dense` for dashboards and tools, or the name of a set of your own. Omit to draw one column in the container's set. */
  sets?: readonly (TypeSet | (string & {}))[];
  /** Your own words for any role, so a specimen can be read in the language and names it will carry. */
  samples?: Partial<Record<TypeRole, string>>;
  /** Accessible name for the table. */
  label?: string;
}

/* Written out in full: Tailwind finds a utility by reading its name in the source. */
const ROLE_CLASS: Record<TypeRole, string> = {
  'heading-1': 'type-heading-1',
  'heading-2': 'type-heading-2',
  'heading-3': 'type-heading-3',
  'heading-4': 'type-heading-4',
  body: 'type-body',
  label: 'type-label',
  note: 'type-note',
  data: 'type-data',
  stat: 'type-stat',
  code: 'type-code',
  status: 'type-status',
  group: 'type-group',
};

const SAMPLES: Record<TypeRole, string> = {
  'heading-1': 'Payouts',
  'heading-2': 'This month',
  'heading-3': 'Waiting on a bank',
  'heading-4': 'Bank details',
  body: 'Each payout is retried twice before it is handed to a person.',
  label: 'Paid this month',
  note: '21 payouts in 4 currencies',
  data: '26 Dec, 912.50',
  stat: '1,284.07',
  code: 'po_7f3a',
  status: 'Settled',
  group: 'Repository',
};

const ROLES = Object.keys(TYPE_ROLES) as TypeRole[];
const CELL = 'border-t border-edge-subtle py-2 pr-4 text-left align-top';
/** A set's name as a heading: sentence case, like the text round it. */
const heading = (set: string) => set.charAt(0).toUpperCase() + set.slice(1);

/** Every type role in the settings of the place it is put, with what each one is for, and one column for each set you name. */
export const TypeSpecimen = React.forwardRef<HTMLDivElement, TypeSpecimenProps>(function TypeSpecimen({ sets, samples, label = 'Type roles', className, ...rest }, ref) {
  const columns: readonly (string | undefined)[] = sets?.length ? sets : [undefined];
  // Focusable and named because it scrolls on a narrow screen; `Table` says why.
  return (
    <div ref={ref} data-slot="type-specimen" role="region" tabIndex={0} aria-label={`${label} scroll area`} {...rest} className={cn('min-w-0 overflow-x-auto text-content-primary', className)}>
      <table aria-label={label} className="w-full table-fixed border-collapse">
        <thead className={sets?.length ? undefined : 'sr-only'}>
          <tr>
            <th scope="col" className="w-[8.5rem] pb-2 pr-4 text-left align-baseline type-label text-content-muted">Role</th>
            {columns.map((set, i) => <th key={set ?? i} scope="col" className="pb-2 pr-4 text-left align-baseline type-label text-content-muted">{set ? heading(set) : 'Sample'}</th>)}
          </tr>
        </thead>
        <tbody>
          {ROLES.map((role) => (
            <tr key={role} data-role={role}>
              {/* The name and its use keep one size, whatever the columns are drawn in. */}
              <th scope="row" className={CELL} {...{ [TYPE_SET_ATTRIBUTE]: 'page' }}>
                <span data-shape="label" className={cn('block type-code', shapeClass('label'))}>{role}</span>
                <span data-shape="line" className={cn('block type-note text-content-muted', shapeClass('line'))}>{TYPE_ROLES[role].use}</span>
              </th>
              {columns.map((set, i) => (
                <td key={set ?? i} className={CELL} {...(set ? { [TYPE_SET_ATTRIBUTE]: set } : null)}>
                  <span data-shape="line" className={cn('block break-words', ROLE_CLASS[role], shapeClass('line'))}>{samples?.[role] ?? SAMPLES[role]}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
