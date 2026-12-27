/**
 * The typefaces: the sheet after the compendium's contents, showing the faces the way a type
 * foundry's sheet does.
 *
 * At text size two faces are hard to tell apart, so this sets them large and side by side: the same
 * letters, the signs code is made of, the pairs that get mistaken for each other, every weight that
 * ships, and the two set together in a sentence. Each face is reached through its `--ds-font-*` role, never by name, so
 * changing a font changes the sheet. The names printed here are checked against the generated theme
 * by compendium.test.ts.
 *
 * What size and weight a text has is its role, which the `TypeSpecimen` plate shows (ADR 0017).
 */

import type { ReactNode } from 'react';

export interface Face {
  /** The `--ds-font-*` role it is reached by. */
  role: 'body' | 'mono' | 'pixel';
  name: string;
  /** The utility that sets the role. */
  font: string;
  use: string;
}

export const FACES: readonly Face[] = [
  { role: 'body', name: 'Barlow', font: 'font-sans', use: 'Everything people read' },
  { role: 'mono', name: 'IBM Plex Mono', font: 'font-mono', use: 'Code and what a program prints' },
  { role: 'pixel', name: 'VT323', font: 'font-pixel', use: 'No component uses it' },
];

const WEIGHTS = [
  { name: 'Regular', className: 'font-normal' },
  { name: 'Medium', className: 'font-medium' },
  { name: 'Semibold', className: 'font-semibold' },
  { name: 'Bold', className: 'font-bold' },
] as const;

/** Where a sans, a slab-footed mono and a pixel face part company. */
const TELLING = ['r', 'i', 'l', 'j', 'f', 'a', 'g', 'y', '0', '1', '{', '$', 'R'] as const;

function Label({ children }: { children: ReactNode }) {
  return <p className="m-0 font-sans text-caption font-medium text-content-muted">{children}</p>;
}

/** One face in full. */
function Specimen({ face }: { face: Face }) {
  return (
    <section data-face={face.role} className="flex min-w-0 flex-col gap-2.5">
      <div>
        {/* The stylesheet sets every h3 in the display face, so the name carries its own on a span. */}
        <h3 className="m-0 whitespace-nowrap text-title font-bold">
          <span className={face.font}>{face.name}</span>
        </h3>
        <Label>{face.use}</Label>
      </div>
      <p className={`m-0 whitespace-nowrap text-[5.5rem] font-medium leading-none ${face.font}`}>Aa Rr</p>
      <div className={`whitespace-nowrap text-[1.375rem] leading-[1.3] ${face.font}`}>
        <p className="m-0">abcdefghijklm</p>
        <p className="m-0">nopqrstuvwxyz</p>
        <p className="m-0">ABCDEFGHIJKLM</p>
        <p className="m-0">NOPQRSTUVWXYZ</p>
        <p className="m-0">0123456789</p>
        <p className="m-0">{'{}[]()<>/\\|$&@#%*=+'}</p>
      </div>
      <div>
        <Label>Easy to confuse</Label>
        <p className={`m-0 whitespace-nowrap text-[2rem] leading-tight ${face.font}`}>0O 1lI rn m</p>
      </div>
      <div>
        <Label>Weights</Label>
        <div className={`grid grid-cols-2 gap-x-3 text-lead ${face.font}`}>
          {WEIGHTS.map((w) => (
            <span key={w.name} className={w.className}>
              {w.name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaceSpecimen() {
  const [text, mono] = FACES;
  return (
    <div data-specimen="faces" className="flex flex-1 flex-col justify-between gap-5">
      <h2 className="m-0 font-display text-display font-bold leading-none tracking-tight">Typefaces</h2>
      <div className="grid grid-cols-2 gap-8">
        <Specimen face={text!} />
        <Specimen face={mono!} />
      </div>
      <section className="flex flex-col gap-1">
        <Label>The same letter in each face</Label>
        <table className="w-full table-fixed border-collapse">
          <tbody>
            {FACES.map((face) => (
              <tr key={face.role} className="border-t border-edge-default">
                <th scope="row" className="w-32 text-left font-sans text-caption font-bold">
                  {face.name}
                  {/* The two faces above say what they are for there. */}
                  {face !== text && face !== mono && <Label>{face.use}</Label>}
                </th>
                {TELLING.map((c) => (
                  <td key={c} className={`h-14 p-0 text-center text-[2.5rem] leading-none ${face.font}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="flex flex-col gap-1 border-t border-edge-default pt-2">
        <Label>Together</Label>
        <p className="m-0 font-sans text-title">
          Run <span className="font-mono text-[0.9em]">pnpm test</span> to list every <span className="font-mono text-[0.9em]">error</span> first.
        </p>
      </section>
    </div>
  );
}
