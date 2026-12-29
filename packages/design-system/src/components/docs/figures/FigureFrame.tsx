/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-frame/graph-frame.tsx
 * The port replaces mdxcn's motion runtime and graph variables with this
 * package's deterministic rendering and semantic token contracts.
 */

import * as React from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../../lib/recipe';
import type { Weight } from '../../../lib/theme';

export type FigurePalette = 'mono' | 'duo' | 'multi';
export type FigureTone = 'primary' | 'secondary' | 'tertiary' | 'idle' | 'empty';

export const DIM_OPACITY = 0.4;

/** A named glyph ramp, from empty to full. */
export type GlyphSetName = 'shade' | 'ascii' | 'hash' | 'bar';

// Spelled out above and checked here, rather than `keyof typeof GLYPH_SETS`:
// the public type then names no internal constant.
export const GLYPH_SETS = {
  shade: ['·', '░', '▒', '▓', '█'],
  ascii: ['.', '-', '=', '#', '@'],
  hash: ['.', ':', '+', '#', '█'],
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
   * `box` draws a thin box with the title in a bar; `line` draws one line over the title and nothing
   * else. Left out, the parent decides: a figure of several parts is a box, one of a single part is a
   * line, and so is any figure inside something already framed (`data-framed`).
   */
  form?: FigureForm;
  /**
   * `quiet` draws thin lines and gives up its box inside another frame. `strong` is a 2px box that
   * keeps its edges wherever it is, for the one figure a page is about. Left out, the figure follows
   * the nearest `data-weight`, which is quiet by default.
   */
  weight?: Weight;
}

const EDGE = 'border-edge-default strong:border-edge-strong';
const FRAME = {
  box: {
    root: `border strong:border-2 ${EDGE} bg-surface-base`,
    title: `border-b strong:border-b-2 ${EDGE} px-4 py-2`,
    body: 'p-4 sm:p-6',
  },
  line: { root: `border-t strong:border-t-2 ${EDGE}`, title: 'pt-2', body: 'py-4' },
  /** A box that a framed parent turns into a line, unless it is strong. */
  auto: {
    root: `border strong:border-2 ${EDGE} bg-surface-base quiet:in-data-framed:border-x-0 quiet:in-data-framed:border-b-0 quiet:in-data-framed:bg-transparent quiet:in-data-framed:first:border-t-0`,
    title: `border-b strong:border-b-2 ${EDGE} px-4 py-2 quiet:in-data-framed:border-b-0 quiet:in-data-framed:px-0 quiet:in-data-framed:pb-0`,
    body: 'p-4 sm:p-6 quiet:in-data-framed:px-0 quiet:in-data-framed:py-4',
  },
  /** A line that is a box when strong. */
  single: {
    root: 'border-t border-edge-default in-data-framed:first:border-t-0 strong:border-2 strong:in-data-framed:first:border-t-2 strong:border-edge-strong strong:bg-surface-base',
    title: 'pt-2 strong:border-b-2 strong:border-edge-strong strong:px-4 strong:py-2',
    body: 'py-4 strong:p-4 strong:sm:p-6',
  },
} as const;

/**
 * Shared frame and title for one or more documentation renderers.
 * Renderers own their data and can also appear without a frame.
 */
export const FigureFrame = React.forwardRef<HTMLElement, FigureFrameProps>(function FigureFrame({ title, form, weight, className, children, ...rest }, ref) {
  const resolved = form ?? (elementsOf(children).length > 1 ? 'auto' : 'single');
  const look = FRAME[resolved];
  return (
    <figure data-slot="figure-frame"
      data-weight={weight}
      ref={ref}
      aria-label={title ?? 'Document figure'}
      className={cn('mx-auto my-8 w-full max-w-5xl font-sans text-sm text-content-primary in-data-framed:my-4 in-data-framed:first:mt-0 in-data-framed:last:mb-0', look.root, className)}
      {...rest}
    >
      {title ? <figcaption className={cn('not-prose text-sm font-bold', look.title)}>{title}</figcaption> : null}
      {/* On the body and not the figure, so the title and the body still answer to the parent. */}
      <div data-framed={resolved === 'line' || resolved === 'single' ? undefined : ''} className={cn('flex min-w-0 flex-col gap-6', look.body)}>{children}</div>
    </figure>
  );
});

/** Internal root for a renderer. The frame owns the inset. */
export const AsciiFrameBody = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(function AsciiFrameBody({ className, ...props }, ref) {
  // A figure draws its own `code` and lists, so an article's rules stop here.
  return <div data-slot="ascii-frame-body" ref={ref} className={cn('not-prose min-w-0', className)} {...props} />;
});

/** Markdown children inside a documentation visual. */
export function AsciiFrameProse({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="ascii-frame-prose"
      className={cn(
        'flex min-w-0 flex-col gap-3 leading-relaxed',
        '[&_p]:m-0 [&_p]:text-pretty',
        '[&_ul]:m-0 [&_ul]:flex [&_ul]:list-none [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:p-0',
        '[&_ol]:m-0 [&_ol]:flex [&_ol]:list-none [&_ol]:flex-col [&_ol]:gap-1 [&_ol]:p-0',
        '[&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:text-content-muted [&_li]:before:content-[\'-\']',
        '[&_a]:text-content-primary [&_a]:underline [&_a]:decoration-dashed [&_a]:underline-offset-[0.2em]',
        '[&_code]:font-semibold [&_code]:text-content-primary',
        '[&_pre]:m-0 [&_pre]:whitespace-pre-wrap [&_pre_code]:font-normal [&_pre_code]:text-inherit',
        '[&_strong]:font-semibold [&_strong]:text-content-primary',
        '[&_em]:text-content-secondary [&_em]:not-italic',
        className,
      )}
      {...props}
    />
  );
}

/** A horizontal line inside a documentation visual. */
export function AsciiFrameRule({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="ascii-frame-rule" aria-hidden="true" className={cn('my-1 h-px w-full border-t border-edge-subtle', className)} {...props} />;
}

/** A vertical line inside a documentation visual. */
export function AsciiFrameRuleY({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="ascii-frame-rule-y" aria-hidden="true" className={cn('w-px self-stretch border-l border-edge-subtle', className)} {...props} />;
}

/** A full-width character track used by uptime and related figures. */
export function AsciiFrameTrack({ className, ...props }: React.ComponentProps<'span'>) {
  return <span data-slot="ascii-frame-track" aria-hidden="true" className={cn('flex w-full min-w-0 select-none', className)} {...props} />;
}

/** One flexible cell in a character track. */
export function AsciiFrameTick({ className, ...props }: React.ComponentProps<'span'>) {
  return <span data-slot="ascii-frame-tick" className={cn('min-w-0 flex-1 overflow-hidden text-center', className)} {...props} />;
}

/** ASCII arrow used by flow diagrams. */
export function AsciiFrameArrow({ accent = false, stretch = false, className }: { accent?: boolean; stretch?: boolean; className?: string }) {
  return (
    <span data-slot="ascii-frame-arrow" aria-hidden="true" className={cn('flex min-w-6 items-center text-content-muted', stretch && 'flex-1', className)}>
      <span className={cn('w-full border-t border-dashed border-current', accent && 'text-accent-primary')} />
      <span className={cn('-ml-1', accent ? 'text-accent-primary' : 'text-content-muted')}>▶</span>
    </span>
  );
}

type WithChildren<P> = P & { children?: ReactNode };
type AsciiItemComponent<P extends object> = ((props: WithChildren<P>) => null) & {
  graphItem: string;
  displayName?: string;
};

/** Defines an MDX-only data child that its parent renderer reads. */
export function defineAsciiItem<P extends object>(name: string): AsciiItemComponent<P> {
  const Item = (() => null) as unknown as AsciiItemComponent<P>;
  Item.displayName = name;
  Item.graphItem = name;
  return Item;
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

export function childItems<P extends object>(children: ReactNode, item: AsciiItemComponent<P>): (P & { children?: ReactNode })[] {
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
