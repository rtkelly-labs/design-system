import * as React from 'react';
import { cn } from '../../../lib/recipe';
import { shapeClass } from '../../../lib/shape';
import { TYPE_ROLES, TYPE_SET_ATTRIBUTE, type TypeRole, type TypeSet } from '../../../theme/type';

export interface TypeSpecimenProps extends React.HTMLAttributes<HTMLDListElement> {
  /** The set the roles are drawn in: `page` for reading, `dense` for dashboards and tools. Or the name of a set of your own. Omit to take the container's. */
  set?: TypeSet | (string & {});
  /** Your own words for any role, so a specimen can be read in the language and names it will carry. */
  samples?: Partial<Record<TypeRole, string>>;
}

/* Written out in full: Tailwind finds a utility by reading its name in the source. */
const ROLE_CLASS: Record<TypeRole, string> = {
  title: 'type-title',
  heading: 'type-heading',
  body: 'type-body',
  label: 'type-label',
  note: 'type-note',
  data: 'type-data',
  stat: 'type-stat',
  code: 'type-code',
  stamp: 'type-stamp',
};

const SAMPLES: Record<TypeRole, string> = {
  title: 'Settlements',
  heading: 'Payouts waiting on a bank',
  body: 'Each payout is retried twice before it is handed to a person.',
  label: 'Account name',
  note: 'Shown on the statement your customer receives.',
  data: '2026-12-26  1,284.07',
  stat: '1,284',
  code: 'payouts/retry.ts',
  stamp: 'Settled',
};

const ROLES = Object.keys(TYPE_ROLES) as TypeRole[];

/** Every type role in the settings of the place it is put, with what each one is for. */
export const TypeSpecimen = React.forwardRef<HTMLDListElement, TypeSpecimenProps>(function TypeSpecimen({ set, samples, className, ...rest }, ref) {
  return (
    <dl ref={ref} data-slot="type-specimen" {...rest} {...(set ? { [TYPE_SET_ATTRIBUTE]: set } : null)} className={cn('m-0 min-w-0 text-content-primary', className)}>
      {ROLES.map((role) => (
        <div key={role} data-role={role} className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-x-4 border-t border-edge-subtle py-1.5">
          <dt data-shape="label" className={cn('type-code text-content-muted', shapeClass('label'))}>{role}</dt>
          <dd className="m-0 min-w-0">
            <p data-shape="line" className={cn('m-0 break-words', ROLE_CLASS[role], shapeClass('line'))}>{samples?.[role] ?? SAMPLES[role]}</p>
            <p data-shape="line" className={cn('m-0 mt-1 type-note text-content-muted', shapeClass('line'))}>{TYPE_ROLES[role].use}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
});
