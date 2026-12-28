'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  Badge,
  Button,
  ColorField,
  LEVELS,
  Swatch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  contrastRatio,
  toHex,
  useCopyToClipboard,
  useTheme,
} from '@rtkelly-labs/design-system';
import { copied as tellDesktop } from '../../samples/useDesktop';
import { GROUNDS, START, closeness, matches, reads } from './match';

/** Which token a colour is, and where it can be read. For a colour from a screenshot, an old stylesheet or anywhere on the screen. */
export default function Colours() {
  const [value, setValue] = useState(START);
  const { level } = useTheme();
  const hex = toHex(value);
  // While another is typed, the answers are still about the last one.
  const [last, setLast] = useState(START);
  if (hex && hex !== last) setLast(hex);

  const { copied, failed, copy } = useCopyToClipboard();
  const [asked, setAsked] = useState('');
  const write = async (utility: string) => {
    setAsked(utility);
    if (await copy(utility)) tellDesktop(utility);
  };
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <header>
        <h1 className="m-0 font-display text-3xl font-bold">Which colour is this?</h1>
        <p className="m-0 mt-2 text-content-secondary">Pick or paste a colour to find the token nearest to it in {LEVELS[level].label}.</p>
      </header>
      <ColorField label="Colour" value={value} onValueChange={setValue} error={hex ? undefined : 'Enter hex or rgb()'} />
      <section aria-labelledby="nearest" className="flex flex-col gap-3">
        <h2 id="nearest" className="m-0 font-display text-xl font-bold">Nearest token</h2>
        <p className="m-0 text-content-secondary">One for each job, since two jobs can share a colour. Choose by what the colour is for.</p>
        <p role="status" className="sr-only">{copied ? `Copied ${asked}` : failed ? 'Copy blocked' : ''}</p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="max-sm:px-2">Job</TableHead>
              <TableHead className="max-sm:px-2">Token</TableHead>
              <TableHead className="max-sm:px-2"><span className="sr-only">Copy</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {matches(last, level).map((one) => (
              <TableRow key={one.job}>
                <TableCell className="max-sm:px-2">{one.job}</TableCell>
                <TableCell className="max-sm:px-2"><Swatch size="sm" name={one.utility} value={one.value} detail={`${closeness(one.distance)}, ${one.value}`} /></TableCell>
                <TableCell className="text-right max-sm:px-2">
                  <Button size="icon" variant="quiet" aria-label={`Copy ${one.utility}`} onClick={() => write(one.utility)}>
                    {copied && asked === one.utility ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
      <section aria-labelledby="reads" className="flex flex-col gap-3">
        <h2 id="reads" className="m-0 font-display text-xl font-bold">As text</h2>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
          {GROUNDS.map((ground) => {
            const under = LEVELS[level].surface[ground];
            const ratio = contrastRatio(last, under);
            const verdict = reads(ratio);
            return (
              <li key={ground} className="flex flex-col gap-3 border-2 border-edge-default p-4" style={{ backgroundColor: under }}>
                <span aria-hidden="true" className="font-display text-2xl font-bold" style={{ color: last }}>Aa 123</span>
                <span className="font-mono text-sm text-content-secondary">surface-{ground}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge accent={verdict === 'Any text' ? 'success' : verdict === 'Large text only' ? 'warning' : 'danger'}>{verdict}</Badge>
                  <span className="text-sm tabular-nums">{ratio.toFixed(1)}:1</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
