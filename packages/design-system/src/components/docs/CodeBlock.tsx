'use client';

import { createContext, useCallback, useContext, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { CheckIcon, CopyIcon } from '../../icons';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import type { CodeToken } from '../../lib/code';
import { CodePath, CodeText } from '../../lib/CodeLines';
import { cn } from '../../lib/recipe';

export interface CodeBlockProps extends HTMLAttributes<HTMLPreElement> {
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

/**
 * Fenced code block with a copy button and an optional filename bar.
 *
 * The copy ref sits on the `<pre>` rather than the outer wrapper so the
 * button's own label never ends up in the clipboard — an easy thing to get
 * wrong when the control is rendered inside the measured element.
 *
 * The button is always in the DOM (revealed on hover/focus via CSS) instead of
 * being conditionally rendered on hover: a mount-on-hover button cannot be
 * reached by keyboard at all.
 */
export function CodeBlock({
  children,
  tokens,
  title,
  language,
  copyable = true,
  attached,
  className = '',
  ...rest
}: CodeBlockProps) {
  const attachedByContext = useContext(CodeBlockAttachment);
  const isAttached = attached ?? attachedByContext;
  const preRef = useRef<HTMLPreElement>(null);
  const { copied, failed, copy } = useCopyToClipboard();

  const onCopy = useCallback(() => {
    const text = preRef.current?.innerText ?? '';
    if (text) void copy(text);
  }, [copy]);

  return (
    <div data-slot="code-block"
      className={cn('docs-codeblock', className)}
      style={isAttached ? ATTACHED_STYLE : undefined}
      data-attached={isAttached ? 'true' : undefined}
    >
      {/* Under tabs the strip has named the code already, so a bar with only its language is a second one. */}
      {(title || (language && !isAttached)) && (
        <div className="docs-codeblock-bar bg-surface-sunken">
          {title && <span className="docs-codeblock-title min-w-0 type-code type-strong"><CodePath path={title} /></span>}
          {language && <span className="docs-codeblock-lang shrink-0 type-note">{language}</span>}
        </div>
      )}

      <div className="docs-codeblock-body bg-code-ground type-code">
        {copyable && (
          <button
            type="button"
            onClick={onCopy}
            className={cn(
              'docs-codeblock-copy',
              // The mark takes the icon's place, and stays when the pointer leaves the block.
              failed && "opacity-100! *:hidden after:content-['✕']",
            )}
            data-copied={copied ? 'true' : undefined}
            // Constant: the status below is the one place that says how the copy went.
            aria-label="Copy code"
            title="Copy code"
          >
            {copied ? <CheckIcon size="sm" /> : <CopyIcon size="sm" />}
          </button>
        )}
        {copyable && (
          <span role="status" className="sr-only">
            {copied ? 'Code copied' : failed ? 'Copy failed' : ''}
          </span>
        )}
        {/*
          `tabIndex={0}` because the block scrolls horizontally at narrow widths
          (`prose.css` gives it `overflow-x: auto`). A scrollable region that
          cannot be focused cannot be scrolled by keyboard at all — axe's
          `scrollable-region-focusable`, and a real trap rather than a technicality:
          the content is simply unreachable without a pointer.
        */}
        <pre ref={preRef} tabIndex={0} role="region" aria-label={title ?? 'Code'} {...rest}>
          {tokens && typeof children === 'string' ? <code><CodeText text={children} tokens={tokens} /></code> : children}
        </pre>
      </div>
    </div>
  );
}
