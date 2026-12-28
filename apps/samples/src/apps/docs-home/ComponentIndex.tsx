'use client';

import { useState } from 'react';
import { Input } from '@rtkelly-labs/design-system';
import { COMPONENTS } from './places';

const GROUPS = Object.entries(COMPONENTS);
const TOTAL = GROUPS.reduce((sum, [, names]) => sum + names.length, 0);

/** The components by what they are for, narrowed as the reader types. */
export function ComponentIndex() {
  const [query, setQuery] = useState('');
  const wanted = query.replace(/\s+/g, '').toLowerCase();
  const groups = GROUPS.map(([group, names]) => ({ group, names: names.filter((name) => name.toLowerCase().includes(wanted)) })).filter(
    ({ names }) => names.length > 0,
  );
  const found = groups.reduce((sum, { names }) => sum + names.length, 0);
  return (
    <>
      <div className="max-w-md">
        <Input label="Find a component" type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      </div>
      <p role="status" className="mt-3 mb-0 text-content-secondary">
        {found === 0 ? `No component is called “${query.trim()}”.` : wanted ? `${found} of ${TOTAL}` : `${TOTAL} to choose from`}
      </p>
      <div className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map(({ group, names }) => (
          <section key={group} aria-label={group}>
            <h3 className="m-0 border-b-2 border-accent-secondary pb-2 text-xl font-bold">{group}</h3>
            <ul className="m-0 mt-2 list-none columns-2 gap-x-6 p-0 sm:columns-1">
              {names.map((name) => (
                <li key={name}>
                  <a href="#components" className="block py-1.5 max-sm:text-base sm:text-lg text-content-primary decoration-accent-secondary decoration-2 underline-offset-4 hover:underline">{name}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
