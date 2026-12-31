import { forwardRef, type HTMLAttributes } from 'react';
import type { CodeExcerpt, CodeMark } from '../../lib/code';
import { CodeLines, CodePath } from '../../lib/CodeLines';
import { recipe } from '../../lib/recipe';
import { codeView as codeViewMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';

const codeView = recipe({
  slots: {
    root: 'min-w-0 border border-edge-default bg-surface-base text-content-primary',
    header: 'border-b border-edge-subtle bg-surface-raised px-3 py-2 type-data type-strong',
    link: 'text-inherit underline decoration-edge-default underline-offset-2 hover:decoration-current',
    empty: 'm-0 px-3 py-3 type-note text-content-muted',
  },
});

export interface CodeViewProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The source, from line 1. Or parts of it, in order: a row says how many lines are left out between two. */
  code: string | readonly CodeExcerpt[];
  /** The file's path, shown above the code. */
  path?: string;
  /** Where the file is, such as its page on GitHub. Makes the path a link. */
  href?: string;
  /** Lines, or parts of a line, to point at. */
  marks?: readonly CodeMark[];
  /** Wrap long lines instead of scrolling them. */
  wrap?: boolean;
  /** Accessible name for the code. Default: the path, or its `label` message. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'codeView'>;
}

/**
 * Source code to read and point at: numbered lines, with some of them picked out and what is worth
 * saying about them said underneath.
 *
 * `CodeBlock` is for a snippet in a document, to copy. This is for a file somebody is inspecting:
 * its line numbers are the file's, and it can show only the lines that matter. For a change, use
 * `DiffView`.
 *
 * A marked line has a bar at its edge, and a marked part of a line is bold and underlined, so
 * neither depends on colour. A screen reader hears "selected" or "finding" before the line number.
 *
 * It brings no highlighter. Give each excerpt the `tokens` of one, and they are drawn in the
 * `syntax` roles. It needs no client script.
 *
 * @example
 * ```tsx
 * <CodeView
 *   path="src/orders.ts"
 *   code={[{ from: 41, text: source }]}
 *   marks={[{ line: 42, columns: [9, 20], tone: 'finding', note: 'Nothing calls this.' }]}
 * />
 * ```
 */
export const CodeView = forwardRef<HTMLElement, CodeViewProps>(function CodeView(
  { code, path, href, marks, wrap = false, label, labels, className, ...props },
  ref,
) {
  const excerpts = typeof code !== 'string' ? code : code === '' ? [] : [{ from: 1, text: code }];
  const styles = codeView();
  const messages = withLabels(codeViewMessages, labels);
  return (
    <figure ref={ref} data-slot="code-view" {...props} className={styles.root({ className: ['m-0', className] })}>
      {path ? (
        <figcaption data-slot="code-view-path" className={styles.header()}>
          {href ? <a href={href} className={styles.link()}><CodePath path={path} /></a> : <CodePath path={path} />}
        </figcaption>
      ) : null}
      {excerpts.length ? <CodeLines label={label ?? path ?? messages.label} excerpts={excerpts} marks={marks} wrap={wrap} labels={messages} /> : <p className={styles.empty()}>{messages.empty}</p>}
    </figure>
  );
});

CodeView.displayName = 'CodeView';
