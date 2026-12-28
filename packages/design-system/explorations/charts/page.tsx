import { useEffect, useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { SegmentedControl, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../src';

type Ground = 'slate' | 'sketch';

/** The reader's theme is `light` or `dark` on the root, or nothing. Here those are sketch and slate, until the switch says otherwise. */
const dark = matchMedia('(prefers-color-scheme: dark)');
const asked = (): Ground => {
  const theme = document.documentElement.dataset.theme;
  return (theme ? theme === 'dark' : dark.matches) ? 'slate' : 'sketch';
};
function useGround(): [Ground, (ground: Ground) => void] {
  const [chosen, setChosen] = useState<Ground | null>(null);
  const [reader, setReader] = useState(asked);
  const ground = chosen ?? reader;
  useEffect(() => {
    const follow = () => setReader(asked());
    const seen = new MutationObserver(follow);
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    dark.addEventListener('change', follow);
    return () => { seen.disconnect(); dark.removeEventListener('change', follow); };
  }, []);
  useLayoutEffect(() => { document.body.dataset.theme = ground; }, [ground]);
  return [ground, setChosen];
}
document.body.dataset.theme = asked();

/** The theme the page is drawn in. */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const [ground, setGround] = useGround();
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`} data-control-size="sm">
      <SegmentedControl label="Theme" hideLabel value={ground} onValueChange={(v) => setGround(v as Ground)} choices={[{ value: 'sketch', label: 'Sketch' }, { value: 'slate', label: 'Slate' }]} />
    </div>
  );
}

export const A = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} className="underline decoration-edge-default underline-offset-2 hover:decoration-accent-primary">{children}</a>;

export function Section({ id, title, lead, children }: { id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-edge-default py-10 sm:py-14">
      <h2 id={`${id}-title`} className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {lead && <p className="mt-3 max-w-[68ch] text-content-secondary">{lead}</p>}
      <div className="mt-7 flex flex-col gap-8">{children}</div>
    </section>
  );
}

export function Grid({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <Table label={label} appearance="quiet" className="min-w-[44rem]">
      <TableHeader><TableRow>{head.map((h) => <TableHead key={h} className="px-3 first:pl-0">{h}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={i}>
            {row.map((cell, j) => j === 0
              ? <TableHead key={j} scope="row" className="px-3 py-2.5 pl-0 align-top">{cell}</TableHead>
              : <TableCell key={j} className="px-3 py-2.5 align-top">{cell}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
