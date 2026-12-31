import * as React from 'react';
import { cn } from '../../../lib/recipe';
import { shapeClass } from '../../../lib/shape';
import { TYPE_ROLES, TYPE_SET_ATTRIBUTE, type TypeRole, type TypeSet } from '../../../theme/type';
import { typeSpecimen as typeSpecimenMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels, MessagesOf } from '../../../messages/messages';

export interface TypeSpecimenProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The sets to compare, one column each: `page` for reading, `dense` for dashboards and tools, or the name of a set of your own. Omit to draw one column in the container's set. */
  sets?: readonly (TypeSet | (string & {}))[];
  /** Your own words for any role, so a specimen can be read in the language and names it will carry. */
  samples?: Partial<Record<TypeRole, string>>;
  /** Accessible name for the table. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'typeSpecimen'>;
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

/** A role's sample. A switch, so that each one is a message of its own that can be replaced. */
function sampleOf(messages: MessagesOf<'typeSpecimen'>, role: TypeRole): string {
  switch (role) {
    case 'heading-1': return messages.sampleHeading1;
    case 'heading-2': return messages.sampleHeading2;
    case 'heading-3': return messages.sampleHeading3;
    case 'heading-4': return messages.sampleHeading4;
    case 'body': return messages.sampleBody;
    case 'label': return messages.sampleLabel;
    case 'note': return messages.sampleNote;
    case 'data': return messages.sampleData;
    case 'stat': return messages.sampleStat;
    case 'code': return messages.sampleCode;
    case 'status': return messages.sampleStatus;
    case 'group': return messages.sampleGroup;
  }
}

const ROLES = Object.keys(TYPE_ROLES) as TypeRole[];
const CELL = 'border-t border-edge-subtle py-2 pr-4 text-left align-top';
/** A set's name as a heading: sentence case, like the text round it. */
const heading = (set: string) => set.charAt(0).toUpperCase() + set.slice(1);

/** Every type role in the settings of the place it is put, with what each one is for, and one column for each set you name. */
export const TypeSpecimen = React.forwardRef<HTMLDivElement, TypeSpecimenProps>(function TypeSpecimen({ sets, samples, label: labelProp, labels, className, ...rest }, ref) {
  const messages = withLabels(typeSpecimenMessages, labels);
  const label = labelProp ?? messages.label;
  const columns: readonly (string | undefined)[] = sets?.length ? sets : [undefined];
  // Focusable and named because it scrolls on a narrow screen; `Table` says why.
  return (
    <div ref={ref} data-slot="type-specimen" role="region" tabIndex={0} aria-label={messages.scrollArea(label)} {...rest} className={cn('min-w-0 overflow-x-auto text-content-primary', className)}>
      <table aria-label={label} className="w-full table-fixed border-collapse">
        <thead className={sets?.length ? undefined : 'sr-only'}>
          <tr>
            <th scope="col" className="w-[8.5rem] pb-2 pr-4 text-left align-baseline type-label text-content-muted">{messages.role}</th>
            {columns.map((set, i) => <th key={set ?? i} scope="col" className="pb-2 pr-4 text-left align-baseline type-label text-content-muted">{set ? heading(set) : messages.sample}</th>)}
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
                  <span data-shape="line" className={cn('block break-words', ROLE_CLASS[role], shapeClass('line'))}>{samples?.[role] ?? sampleOf(messages, role)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
