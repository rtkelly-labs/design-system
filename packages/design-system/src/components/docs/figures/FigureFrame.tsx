/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-frame/graph-frame.tsx
 * The port replaces mdxcn's motion runtime and graph variables with this
 * package's deterministic rendering and semantic token contracts.
 */

import * as React from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../../lib/recipe';
import { DEFAULT_WEIGHT } from '../../../lib/theme';
import type { Weight } from '../../../lib/theme';
import { figureFrame as figureFrameMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';
import { FRAME_EDGE } from '../../../constants/drawing';

export type FigurePalette = 'mono' | 'duo' | 'multi';
export type FigureTone = 'primary' | 'secondary' | 'tertiary' | 'idle' | 'empty';

export const DIM_OPACITY = 0.4;

/** A named glyph ramp, from empty to full. */
export type GlyphSetName = 'shade' | 'bar';

// Spelled out above and checked here, rather than `keyof typeof GLYPH_SETS`:
// the public type then names no internal constant.
export const GLYPH_SETS = {
  shade: ['·', '░', '▒', '▓', '█'],
  bar: ['▁', '▂', '▃', '▅', '█'],
} as const satisfies Record<GlyphSetName, readonly string[]>;

export type Glyphs = GlyphSetName | readonly string[];

export function resolveGlyphs(glyphs?: Glyphs): readonly string[] {
  if (glyphs == null) return GLYPH_SETS.shade;
  if (typeof glyphs === 'string') return GLYPH_SETS[glyphs] ?? GLYPH_SETS.shade;
  return glyphs.length > 0 ? glyphs : GLYPH_SETS.shade;
}

export function toneClass(palette: FigurePalette | undefined, tone: FigureTone): string {
  if (tone === 'empty') return 'text-content-muted';
  if (tone === 'idle') return 'text-content-secondary';
  if (tone === 'primary') return 'text-accent-primary';
  if (tone === 'secondary') {
    return palette === 'mono' || palette == null ? 'text-content-secondary' : 'text-accent-secondary';
  }
  return palette === 'multi' ? 'text-accent-tertiary' : 'text-accent-secondary';
}

export function intensityClass(level: number, palette: FigurePalette = 'mono'): string {
  const value = Math.min(4, Math.max(0, Math.round(level)));
  if (value === 0) return toneClass(palette, 'empty');
  if (palette === 'mono') return value <= 2 ? toneClass(palette, 'idle') : 'text-content-primary';
  return value === 1 ? toneClass(palette, 'secondary') : value === 2 ? toneClass(palette, 'tertiary') : toneClass(palette, 'primary');
}

export function intensityLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(1, Math.round(Math.min(1, value / max) * 4));
}

export function intensityGlyph(level: number, glyphs: readonly string[] = GLYPH_SETS.shade): string {
  if (glyphs.length === 0) return '·';
  const clamped = Math.min(4, Math.max(0, Math.round(level)));
  return glyphs[Math.round((clamped / 4) * (glyphs.length - 1))] ?? glyphs[0] ?? '·';
}

export function words<T extends string>(value: T[] | string): T[] {
  return Array.isArray(value) ? value : value.split(/[\s,]+/).filter(Boolean) as T[];
}

/** How a figure is set apart from what is round it. */
export type FigureForm = 'box' | 'line';

export interface FigureFrameProps extends Omit<React.ComponentProps<'figure'>, 'title'> {
  /** What the figure is called, drawn as written at its top left. */
  title?: string;
  /**
   * `box` draws a box; `line` draws one line over the title and nothing else. Left out, the parent
   * decides: a figure is a box, and a quiet one inside something already framed (`data-framed`) is a line.
   * Use `line` round something that draws boxes of its own, such as `FileChangeTree`.
   */
  form?: FigureForm;
  /**
   * `quiet` is a thin box with the title inside it, and gives up the box inside another frame. `strong`
   * is a 2px box with the title in a bar, and keeps its edges wherever it is, for the one figure a page
   * is about. Like a `Card`, a figure is quiet until it is asked, so one inside something strong stays
   * quiet. What it holds follows it.
   */
  weight?: Weight;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'figureFrame'>;
}

// Quiet, the title is the first line inside the box. Strong, it has a bar of its own.
const BAR = `strong:border-b-2 ${FRAME_EDGE} strong:px-4 strong:py-2`;
const FRAME = {
  box: {
    root: `border strong:border-2 ${FRAME_EDGE} bg-surface-base`,
    title: `quiet:px-5 quiet:pt-5 ${BAR}`,
    body: 'p-5',
    titled: 'quiet:pt-4',
  },
  line: { root: `border-t strong:border-t-2 ${FRAME_EDGE}`, title: 'pt-2', body: 'py-4', titled: '' },
  /** A box that a framed parent turns into a line, unless it is strong. */
  auto: {
    root: `border strong:border-2 ${FRAME_EDGE} bg-surface-base quiet:in-data-framed:border-x-0 quiet:in-data-framed:border-b-0 quiet:in-data-framed:bg-transparent quiet:in-data-framed:first:border-t-0`,
    title: `quiet:px-5 quiet:pt-5 quiet:in-data-framed:px-0 quiet:in-data-framed:pt-2 ${BAR}`,
    body: 'p-5 quiet:in-data-framed:px-0 quiet:in-data-framed:py-4',
    titled: 'quiet:pt-4',
  },
} as const;

/**
 * Shared frame and title for one or more documentation renderers.
 * Renderers own their data and can also appear without a frame.
 */
export function FigureFrame({ ref, title, form, weight = DEFAULT_WEIGHT, className, children, labels, ...rest }: FigureFrameProps & React.RefAttributes<HTMLElement>) {
  const messages = withLabels(figureFrameMessages, labels);
  const resolved = form ?? 'auto';
  const look = FRAME[resolved];
  return (
    <figure data-slot="figure-frame"
      data-weight={weight}
      ref={ref}
      aria-label={title ?? messages.label}
      className={cn('mx-auto my-8 w-full max-w-5xl type-data text-content-primary in-data-framed:my-4 in-data-framed:first:mt-0 in-data-framed:last:mb-0', look.root, className)}
      {...rest}
    >
      {title ? <figcaption className={cn('not-prose type-data type-strong', look.title)}>{title}</figcaption> : null}
      {/* On the body and not the figure, so the title and the body still answer to the parent. */}
      <div data-framed={resolved === 'line' ? undefined : ''} className={cn('flex min-w-0 flex-col gap-6', look.body, title && look.titled)}>{children}</div>
    </figure>
  );
}

/** Internal root for a renderer. The frame owns the inset. */
export function FigureBody({ ref, className, ...props }: React.ComponentProps<'div'> & React.RefAttributes<HTMLDivElement>) {
  // A figure draws its own `code` and lists, so an article's rules stop here.
  return <div data-slot="figure-body" ref={ref} className={cn('not-prose min-w-0', className)} {...props} />;
}

/** Markdown children inside a documentation visual. */
export function FigureProse({ ref, className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div ref={ref} data-slot="figure-prose"
      className={cn(
        'flex min-w-0 flex-col gap-3 leading-relaxed',
        '[&_p]:m-0 [&_p]:text-pretty',
        '[&_ul]:m-0 [&_ul]:flex [&_ul]:list-none [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:p-0',
        '[&_ol]:m-0 [&_ol]:flex [&_ol]:list-none [&_ol]:flex-col [&_ol]:gap-1 [&_ol]:p-0',
        '[&_li]:relative [&_li]:ps-4 [&_li]:before:absolute [&_li]:before:start-0 [&_li]:before:text-content-muted [&_li]:before:content-[\'-\']',
        '[&_a]:text-content-primary [&_a]:underline [&_a]:decoration-dashed [&_a]:underline-offset-[0.2em]',
        '[&_code]:type-strong [&_code]:text-content-primary',
        '[&_pre]:m-0 [&_pre]:whitespace-pre-wrap [&_pre_code]:type-normal [&_pre_code]:text-inherit',
        '[&_strong]:type-strong [&_strong]:text-content-primary',
        '[&_em]:text-content-secondary [&_em]:not-italic',
        className,
      )}
      {...props}
    />
  );
}

/** A horizontal line inside a documentation visual. */
export function FigureRule({ ref, className, ...props }: React.ComponentProps<'div'>) {
  return <div ref={ref} data-slot="figure-rule" aria-hidden="true" className={cn('my-1 h-px w-full border-t border-edge-subtle', className)} {...props} />;
}

/** A vertical line inside a documentation visual. */
export function FigureRuleY({ ref, className, ...props }: React.ComponentProps<'div'>) {
  return <div ref={ref} data-slot="figure-rule-y" aria-hidden="true" className={cn('w-px self-stretch border-s border-edge-subtle', className)} {...props} />;
}

/** A full-width character track used by uptime and related figures. */
export function FigureTrack({ ref, className, ...props }: React.ComponentProps<'span'>) {
  return <span ref={ref} data-slot="figure-track" aria-hidden="true" className={cn('flex w-full min-w-0 select-none', className)} {...props} />;
}

/** One flexible cell in a character track. */
export function FigureTick({ ref, className, ...props }: React.ComponentProps<'span'>) {
  return <span ref={ref} data-slot="figure-tick" className={cn('min-w-0 flex-1 overflow-hidden text-center', className)} {...props} />;
}

/** An arrow between two nodes of a flow: a line that takes the room there is, and its head. */
export function FigureArrow({ ref, accent = false, stretch = false, className, ...props }: React.ComponentProps<'span'> & { accent?: boolean; stretch?: boolean }) {
  return (
    <span ref={ref} data-slot="figure-arrow" aria-hidden="true" className={cn('flex min-w-8 items-center', accent ? 'text-accent-primary' : 'text-content-muted', stretch && 'flex-1', className)} {...props}>
      <span className="flex-1 border-t border-current" />
      <svg viewBox="0 0 8 6" className="h-1.5 w-2 shrink-0 fill-current"><path d="M0 0 8 3 0 6z" /></svg>
    </span>
  );
}

type WithChildren<P> = P & { children?: ReactNode };
type FigureItemComponent<P extends object> = ((props: WithChildren<P>) => null) & {
  graphItem: string;
  displayName?: string;
};

/** Defines an MDX-only data child that its parent renderer reads. */
export function defineFigureItem<P extends object>(name: string): FigureItemComponent<P> {
  return Object.assign((_props: WithChildren<P>) => null, { displayName: name, graphItem: name });
}

function typeName(type: unknown): string {
  if (typeof type === 'string') return type;
  if (typeof type === 'function') {
    const fn = type as { graphItem?: string; displayName?: string; name?: string };
    return fn.graphItem || fn.displayName || fn.name || '';
  }
  if (type && typeof type === 'object') {
    const value = type as { graphItem?: string; displayName?: string; name?: string; $$id?: string };
    if (value.graphItem) return value.graphItem;
    if (value.displayName) return value.displayName;
    if (typeof value.$$id === 'string') return value.$$id.split('#').pop()?.split('@')[0] ?? '';
    return value.name || '';
  }
  return '';
}

export function isHost(element: ReactElement, tags: string | readonly string[]): boolean {
  const name = typeName(element.type).toLowerCase();
  const list = typeof tags === 'string' ? [tags] : tags;
  return list.some((tag) => tag.toLowerCase() === name);
}

export function elementsOf(children: ReactNode): ReactElement[] {
  const result: ReactElement[] = [];
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement(child)) continue;
    if (child.type === React.Fragment) {
      result.push(...elementsOf((child.props as { children?: ReactNode }).children));
    } else {
      result.push(child);
    }
  }
  return result;
}

export function textOf(children: ReactNode): string {
  return React.Children.toArray(children)
    .map((child) => (React.isValidElement(child) ? textOf((child.props as { children?: ReactNode }).children) : String(child)))
    .join('');
}

export function itemText(item: ReactElement): string {
  const children = (item.props as { children?: ReactNode }).children;
  return textOf(children).replace(/\s+/g, ' ').trim();
}

export function listItems(children: ReactNode): ReactElement[] {
  const elements = elementsOf(children);
  const lists = elements.filter((element) => isHost(element, ['ul', 'ol']));
  const items = lists.length > 0
    ? lists.flatMap((list) => elementsOf((list.props as { children?: ReactNode }).children))
    : elements;
  return items.filter((element) => isHost(element, 'li'));
}

export function nestedList(item: ReactElement): ReactElement[] {
  return listItems((item.props as { children?: ReactNode }).children);
}

export function paragraphsOf(children: ReactNode): ReactElement[] {
  return elementsOf(children).filter((element) => isHost(element, 'p'));
}

export function hasHost(children: ReactNode, tags: string | readonly string[]): boolean {
  return React.Children.toArray(children).some((child) => {
    if (!React.isValidElement(child)) return false;
    return isHost(child, tags) || hasHost((child.props as { children?: ReactNode }).children, tags);
  });
}

export function childItems<P extends object>(children: ReactNode, item: FigureItemComponent<P>): (P & { children?: ReactNode })[] {
  return elementsOf(children)
    .filter((element) => typeName(element.type) === item.graphItem)
    .map((element) => element.props as P & { children?: ReactNode });
}

export function splitLabel(value: string): { label: string; rest: string } {
  const match = value.match(/^([^:—–-]+?)\s*:\s*(.*)$/);
  if (!match) return { label: value.trim(), rest: '' };
  return { label: match[1]?.trim() ?? '', rest: match[2]?.trim() ?? '' };
}

export function splitDash(value: string): { label: string; rest: string } {
  const match = value.match(/^(.+?)\s+[-—–]\s+(.+)$/);
  if (!match) return { label: value.trim(), rest: '' };
  return { label: match[1]?.trim() ?? '', rest: match[2]?.trim() ?? '' };
}

export function numberOf(value: number | string): number {
  if (typeof value === 'number') return value;
  const parsed = Number(value.replace(/[^\d.+-]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}
