import { useId, type HTMLAttributes, type RefAttributes } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '../../icons';
import { groupReferences, type CodeReference } from '../../lib/code';
import { CodeLines, CodePath } from '../../lib/CodeLines';
import { recipe } from '../../lib/recipe';
import { referenceList as referenceListMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
import type { Noun } from '../../messages/noun';

const referenceList = recipe({
  slots: {
    root: 'min-w-0 text-content-primary',
    total: 'm-0 pb-2 type-note text-content-secondary',
    list: 'm-0 list-none border-b border-edge-subtle p-0',
    file: 'group border-t border-edge-subtle',
    summary: 'flex cursor-pointer list-none items-center gap-2 py-2 pe-1 type-data type-strong hover:bg-surface-sunken [&::-webkit-details-marker]:hidden',
    chevron: 'shrink-0 text-content-muted',
    count: 'ms-auto shrink-0 type-normal tabular-nums text-content-muted',
    body: 'pb-2',
  },
});

export interface ReferenceListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Every place, in any order. Files keep the order they first appear in, so put the one that matters most first. */
  references: readonly CodeReference[];
  /** How many files start open. Default 3. Printing prints only what is open. */
  openFiles?: number;
  /** What a place is: one and several, or a form for each plural category of your language. Default `use` and `uses`, which are its messages. */
  noun?: Noun;
  /** Wrap long lines instead of scrolling them. */
  wrap?: boolean;
  /** Said when there are none. Default: its `empty` message. */
  emptyText?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'referenceList'>;
}

/**
 * Every place a name is used, as its line of code, grouped by file.
 *
 * Reading the lines answers most questions without opening a file, which a list of paths and
 * numbers cannot. A file folds, with a count that can be read while it is closed. The first few
 * start open.
 *
 * It lists what it is given and searches nothing. Files are `<details>`, so it needs no client
 * script. For one file with the code around each place, use `CodeView`.
 *
 * @example
 * ```tsx
 * <ReferenceList references={[
 *   { path: 'src/cart.ts', line: 12, text: '  return total(rows);', columns: [9, 14] },
 *   { path: 'src/cart.test.ts', line: 4, text: "expect(total([])).toBe(0);", columns: [7, 12] },
 * ]} />
 * ```
 */
export function ReferenceList(
  { ref, references, openFiles = 3, noun, wrap = false, emptyText, className, labels, ...props }: ReferenceListProps & RefAttributes<HTMLDivElement>,
) {
  const id = useId();
  const styles = referenceList();
  const files = groupReferences(references);
  const messages = withLabels(referenceListMessages, labels);
  return (
    <div ref={ref} data-slot="reference-list" {...props} className={styles.root({ className })}>
      <p id={id} className={styles.total()}>{files.length ? messages.total({ count: references.length, files: files.length, noun }) : emptyText ?? messages.empty}</p>
      {files.length ? (
        <ul aria-labelledby={id} className={styles.list()}>
          {files.map((file, index) => (
            <li key={file.path} className="m-0 p-0">
              <details data-slot="reference-list-file" data-path={file.path} open={index < openFiles} className={styles.file()}>
                <summary className={styles.summary()}>
                  <span aria-hidden="true" className={styles.chevron()}>
                    <ChevronRightIcon className="group-open:hidden" />
                    <ChevronDownIcon className="hidden group-open:inline-block" />
                  </span>
                  <CodePath path={file.path} />
                  <span className={styles.count()}>{file.count}<span className="sr-only">{` ${messages.noun({ count: file.count, noun })}`}</span></span>
                </summary>
                <div className={styles.body()}>
                  <CodeLines
                    label={file.path}
                    wrap={wrap}
                    picksOnly
                    labels={messages}
                    excerpts={file.lines.map((line) => ({ from: line.number, text: line.text, ...(line.tokens ? { tokens: [line.tokens] } : {}) }))}
                    marks={file.lines.flatMap((line) => line.columns.map((columns) => ({ line: line.number, columns })))}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
