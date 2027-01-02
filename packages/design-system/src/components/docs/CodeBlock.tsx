'use client';

import { createContext, useCallback, useContext, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { CheckIcon, CopyIcon, FailedIcon } from '../../icons';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import type { CodeToken } from '../../lib/code';
import { CodePath, CodeText } from '../../lib/CodeLines';
import { cn } from '../../lib/recipe';
import { useMessages } from '../LocaleProvider';
import { codeBlock as codeBlockMessages } from '../../messages/en/shell';
import type { Labels } from '../../messages/messages';

export interface CodeBlockProps extends HTMLAttributes<HTMLDivElement> {
  /** The code. A string, or the highlighted markup an MDX pipeline produces. */
  children: ReactNode;
  /**
   * The code as a highlighter cut it up, one list for each line, drawn in the `syntax` roles as `CodeView`
   * does. For `children` that is a string. Markup from Shiki's CSS variables theme needs none: it takes the same colours.
   */
  tokens?: readonly (readonly CodeToken[])[];
  /** Filename or caption shown in the header bar. */
  title?: string;
  /** Language tag shown on the right of the header bar. Under a tab strip, only beside a `title`. */
  language?: string;
  /** Hide the copy button (e.g. for output-only samples). */
  copyable?: boolean;
  /**
   * Sit flush under a control that draws the top edge — a {@link CodeTabs}
   * strip. Drops the block's own top margin and top rule so the seam between
   * strip and block is one 2px line rather than two stacked ones. Defaults to
   * whatever the nearest {@link CodeBlockAttachment} says, so a fenced block
   * inside a tab panel attaches without the author knowing the prop exists.
   */
  attached?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'codeBlock'>;
  /**
   * Attributes for the `<pre>` itself, such as what a highlighter wrote on it. Everything else you
   * pass, a `ref` and `style` included, goes to the frame.
   */
  preProps?: HTMLAttributes<HTMLPreElement>;
}

/**
 * Tells every `CodeBlock` underneath that it is sitting inside a control that
 * already draws its top edge. Provided by `CodeTabs`; read by `CodeBlock`.
 */
export const CodeBlockAttachment = createContext(false);

/**
 * `.docs-codeblock` is still plain CSS in `prose.css`, and plain CSS is
 * unlayered — it beats every Tailwind utility regardless of source order, so
 * `mt-0 border-t-0` on the wrapper would do nothing. Until the block migrates
 * to a `recipe`, the override has to be inline. Delete this with the migration.
 */
const ATTACHED_STYLE: CSSProperties = { marginTop: 0, borderTopWidth: 0 };

/** As wide as it is when it says `Copied`, so nothing beside it moves. */
const COPY =
  'inline-flex min-w-16 shrink-0 large-targets:min-h-11 cursor-pointer items-center justify-end gap-1 py-1 type-note text-content-secondary hover:text-content-primary hover:underline print:hidden';

/**
 * Fenced code block with a copy button and an optional filename bar.
 *
 * The copy ref sits on the `<pre>` rather than the outer wrapper so the
 * button's own label never ends up in the clipboard — an easy thing to get
 * wrong when the control is rendered inside the measured element.
 *
 * The button is always in sight, in the header or beside the code, and never over it. Shown on hover, it
 * was not there for anyone who did not go looking, and it covered the end of a long line.
 */
export function CodeBlock({
  ref,
  children,
  tokens,
  title,
  language,
  copyable = true,
  attached,
  preProps,
  className,
  style,
  labels,
  ...props
}: CodeBlockProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('codeBlock', codeBlockMessages, labels);
  const attachedByContext = useContext(CodeBlockAttachment);
  const isAttached = attached ?? attachedByContext;
  const preRef = useRef<HTMLPreElement>(null);
  const { copied, failed, copy } = useCopyToClipboard();

  const onCopy = useCallback(() => {
    const text = preRef.current?.innerText ?? '';
    if (text) void copy(text);
  }, [copy]);

  // Under tabs the strip has named the code already, so a bar with only its language is a second one.
  const bar = Boolean(title || (language && !isAttached));

  const button = copyable && (
    <button
      type="button"
      data-slot="code-block-copy"
      onClick={onCopy}
      className={cn(COPY, bar ? '-my-1' : 'mt-3 mr-3', copied && 'text-intent-success', failed && 'text-intent-danger')}
      // Constant: the status below is the one place that says how the copy went.
      aria-label={messages.copyCode}
    >
      {copied ? <CheckIcon size="sm" /> : failed ? <FailedIcon size="sm" /> : <CopyIcon size="sm" />}
      <span dir="auto" aria-hidden="true">{copied ? messages.copied : failed ? messages.failed : messages.copy}</span>
    </button>
  );

  return (
    <div data-slot="code-block"
      ref={ref}
      className={cn('docs-codeblock', className)}
      style={isAttached ? { ...ATTACHED_STYLE, ...style } : style}
      data-attached={isAttached ? 'true' : undefined}
      {...props}
      dir="ltr"
    >
      {bar && (
        <div className="docs-codeblock-bar bg-surface-sunken">
          {title && <span className="docs-codeblock-title min-w-0 type-code type-strong"><CodePath path={title} /></span>}
          {language && <span className={cn('docs-codeblock-lang shrink-0 type-note', title && 'ml-auto')}>{language}</span>}
          {button}
        </div>
      )}

      <div className="docs-codeblock-body flex items-start bg-code-ground type-code">
        {/*
          `tabIndex={0}` because the block scrolls horizontally at narrow widths
          (`prose.css` gives it `overflow-x: auto`). A scrollable region that
          cannot be focused cannot be scrolled by keyboard at all — axe's
          `scrollable-region-focusable`, and a real trap rather than a technicality:
          the content is simply unreachable without a pointer.
        */}
        <pre ref={preRef} tabIndex={0} role="region" aria-label={title ?? messages.code} {...preProps}>
          {tokens && typeof children === 'string' ? <code><CodeText text={children} tokens={tokens} /></code> : children}
        </pre>
        {!bar && button}
      </div>
      {copyable && (
        <span role="status" className="sr-only">
          {copied ? messages.copiedStatus : failed ? messages.failedStatus : ''}
        </span>
      )}
    </div>
  );
}
