import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { recipe } from '../../lib/recipe';

/**
 * Typography scope for compiled Markdown/MDX output.
 *
 * Everything a Markdown pipeline emits — `ul`, `table`, `blockquote`, inline
 * `code` — arrives as bare HTML with no class names, so there is nothing for a
 * utility to attach to. `@tailwindcss/typography` exists for precisely that,
 * and `prose-ladder` (in `prose.css`) points its `--tw-prose-*` variables at
 * this system's role tokens, so prose follows the theme ladder with no per-level
 * rules of its own.
 *
 * The recipe below is the **delta** between the plugin's defaults and this
 * system: the type roles, rules under h1 and h2, hard-edged code
 * chips, ruled tables, square list markers. Element modifiers (`prose-h1:`,
 * `prose-table:`) are the plugin's own mechanism for exactly this, so the
 * styling lives on the element as utilities and no descendant CSS is authored.
 *
 * ## Nesting chrome inside an article
 *
 * A breadcrumb above the page title and a pager below the body both read as
 * part of the article, so they get rendered inside this scope — and used to need
 * ~70 declarations of reset in `prose.css` to stop them inheriting list markers
 * and the prose link treatment. The plugin has a designed escape hatch for that:
 * every selector it generates excludes `.not-prose` subtrees. Chrome carries
 * that class and the whole reset block goes away.
 */

const prose = recipe({
  base: [
    'prose prose-ladder max-w-[var(--docs-content-max)]',
    // `prose.css` promises to work without Tailwind's preflight, so the
    // border-box reset cannot be assumed here.
    'box-border [&_*]:box-border',
  ],
  variants: {
    /** The house style. Off only for a preview that wants plugin defaults. */
    brutalist: {
      true: [
        // Every piece of text is a type role, so an article follows the page's type settings and set.
        // Headings: a level each, and a hierarchy of rules rather than of sizes alone.
        'type-body',
        'prose-h1:type-heading-1 prose-h2:type-heading-2 prose-h3:type-heading-3 prose-h4:type-heading-4',
        'prose-figcaption:type-note',
        'prose-h1:w-fit prose-h1:border-b-2 prose-h1:border-edge-strong prose-h1:pb-2',
        'prose-h2:border-b-2 prose-h2:border-solid prose-h2:border-edge-strong prose-h2:pb-1.5',
        'prose-h3:text-accent-primary prose-h4:text-accent-secondary',

        // Links invert on hover rather than changing shade — the same move
        // Button makes, so the article and the chrome agree.
        'prose-a:underline prose-a:decoration-2 prose-a:underline-offset-[3px]',
        'prose-a:hover:bg-accent-primary prose-a:hover:text-content-inverse prose-a:hover:no-underline',

        // Square markers, native rather than drawn: `list-[square]` is a real
        // marker, so it takes --tw-prose-bullets and needs no ::before.
        'prose-ul:list-[square]',
        'prose-ol:marker:type-strong',

        // Inline code belongs to its sentence: the face and a light tint mark it, with no frame and
        // no colour of its own. Only code outside a `pre`: a code block sets its own size and ground.
        // Inside a hovered link the tint would sit under inverse text, so it goes. High contrast has
        // no tints, so there it is outlined.
        'prose-code:[&:not(pre_*)]:bg-surface-sunken prose-code:[&:not(pre_*)]:text-[0.9em] prose-code:[&:not(pre_*)]:font-medium',
        'prose-code:[&:not(pre_*)]:px-[0.3em] prose-code:[&:not(pre_*)]:py-[0.1em] [&_a:hover_code]:bg-transparent',
        'high-contrast:prose-code:[&:not(pre_*)]:outline-1 high-contrast:prose-code:[&:not(pre_*)]:outline-edge-subtle',
        'prose-code:before:content-none prose-code:after:content-none',

        'prose-blockquote:border-s-4 prose-blockquote:bg-surface-raised prose-blockquote:px-5 prose-blockquote:py-3 [&_blockquote>:first-child]:mt-0 [&_blockquote>:last-child]:mb-0',
        'prose-hr:border-t prose-hr:border-edge-subtle sketch:prose-hr:border-dashed',
        'prose-img:border-2 prose-img:border-edge-strong',
        'prose-kbd:border-2 prose-kbd:border-edge-strong prose-kbd:shadow-hard-sm',

        // Tables are data, so they read at a tighter size, with every
        // cell ruled rather than only the header. The plugin sets the outer cells
        // flush, which suits a table with no box; in this one they need the room.
        'prose-table:border prose-table:border-edge-default prose-table:type-data',
        'prose-thead:bg-surface-raised prose-th:px-3 prose-th:py-2 prose-td:px-3',
        'prose-th:border prose-th:border-edge-default prose-th:type-strong prose-th:text-content-primary',
        'prose-td:border prose-td:border-edge-default prose-td:align-top',
      ],
    },
  },
  defaultVariants: {
    brutalist: true,
  },
});

export interface ProseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /** Compiled Markdown or MDX, or bare HTML. */
  children: ReactNode;
  /**
   * Apply the house typography on top of the plugin's defaults. Turn off only
   * to preview what the tokens alone produce.
   */
  brutalist?: boolean;
  /** Added to the prose element. */
  className?: string;
}

/** Wraps compiled Markdown or MDX and gives its bare tags the house typography, on every level. Chrome inside it opts out with `not-prose`. */
export function Prose({ ref, children, brutalist = true, className = '', ...rest }: ProseProps & RefAttributes<HTMLDivElement>) {
  return (
    <div ref={ref} data-slot="prose" className={prose({ brutalist, class: className })} {...rest}>
      {children}
    </div>
  );
}
