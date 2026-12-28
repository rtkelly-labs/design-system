'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, cn, THEME_LEVELS } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { clearBoxes, penOn } from '../drawing';
import { drawPile, pileFaces, planPile } from './pile';
import type { Pile } from './pile';

/** The input's own thumb is only where the handle can be taken hold of. What shows is drawn beside it, on the line. */
const THUMB =
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-11 [&::-webkit-slider-thumb]:cursor-ew-resize '
  + '[&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-11 '
  + '[&::-moz-range-thumb]:cursor-ew-resize [&::-moz-range-thumb]:border-0';

const START = 58;
const lineAt = (share: number, width: number) => 22 + (width - 44) * share;

/**
 * One page drawn on both surfaces at once, with a line between them that the reader moves.
 *
 * Slate lies underneath, and paper is the same words and the same pile laid over it and cut at the
 * line. Only the slate copy is there for a keyboard or a screen reader. `children` is called for each,
 * with `copy` true on paper, where every control needs `tabIndex={-1}` and to show its twin's focus.
 */
export function Surfaces({ children }: { children: (copy: boolean) => ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const plan = useRef<Pile>(null);
  const drawn = useRef('');
  const [line, setLine] = useState(START);

  const draw = (share: number) => {
    const box = root.current;
    if (!box || !plan.current) return;
    const { clientWidth: width, clientHeight: height } = box;
    const faces = pileFaces(plan.current, lineAt(share / 100, width));
    // Most moves of the line pass no cube, and then only the cut moves.
    const next = `${width} ${height} ${JSON.stringify(plan.current)} ${faces.length} ${faces.map((f) => Math.round(f.points[1]!)).join()}`;
    if (next === drawn.current) return;
    drawn.current = next;
    for (const canvas of box.querySelectorAll('canvas')) {
      const pen = penOn(canvas, width, height);
      if (pen) drawPile(pen, faces, canvas.dataset.level as ThemeLevel);
    }
  };
  const latest = useRef({ draw, line });
  useEffect(() => {
    latest.current = { draw, line };
    draw(line);
  });

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    let live = true;
    const lay = () => {
      if (!live) return;
      const words = box.querySelector<HTMLElement>('[data-words]');
      if (!words) return;
      plan.current = planPile(box.clientWidth, box.clientHeight, clearBoxes(words));
      latest.current.draw(latest.current.line);
    };
    const sized = new ResizeObserver(lay);
    sized.observe(box);
    // Another title takes another space.
    const said = new MutationObserver(lay);
    said.observe(box.querySelector('[data-words]')!, { characterData: true, childList: true, subtree: true });
    // The words are measured, so they are measured in their own typeface.
    void document.fonts.ready.then(lay);
    return () => {
      live = false;
      sized.disconnect();
      said.disconnect();
    };
  }, []);

  return (
    <div
      ref={root}
      className="group/surfaces relative isolate h-[clamp(36rem,calc(100svh-8rem),54rem)] overflow-hidden print:h-[42rem]"
      style={{ '--line': `calc(22px + (100% - 44px) * ${line / 100})` } as CSSProperties}
    >
      {THEME_LEVELS.map((level) => {
        const copy = level === 'sketch';
        return (
          <div
            key={level}
            data-theme={level}
            data-words={copy ? undefined : ''}
            aria-hidden={copy || undefined}
            className={cn('absolute inset-0 bg-surface-base text-content-primary', copy && '[clip-path:inset(0_0_0_var(--line))]')}
          >
            <canvas data-level={level} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
            <div className="pointer-events-none relative px-4 pt-10 *:pointer-events-auto sm:px-8 lg:px-14 lg:pt-14">{children(copy)}</div>
          </div>
        );
      })}
      {/* Paper by the page's own rule, whatever the page's Level: the handle belongs to the line. */}
      <div data-theme="sketch">
        <input
          type="range"
          min={0}
          max={100}
          value={line}
          onChange={(event) => setLine(Number(event.target.value))}
          aria-label="Move the line between slate and paper"
          aria-valuetext={`${line}% slate, ${100 - line}% paper`}
          className={cn('peer pointer-events-none absolute inset-x-0 bottom-6 z-1 m-0 h-11 w-full appearance-none bg-transparent opacity-0 print:hidden', THUMB)}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-(--line) w-1 -translate-x-1/2 border-x border-edge-strong bg-surface-raised" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-(--line) grid size-11 -translate-x-1/2 place-items-center border-2 border-edge-strong bg-surface-raised text-content-primary outline-offset-3 outline-accent-primary peer-focus-visible:outline-3 print:hidden"
        >
          <span className="flex -space-x-2.5">
            <ChevronLeftIcon size="lg" />
            <ChevronRightIcon size="lg" />
          </span>
        </div>
      </div>
    </div>
  );
}
