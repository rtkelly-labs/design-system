import { useId, type HTMLAttributes, type RefAttributes } from 'react';
import { CodePath } from '../../lib/CodeLines';
import { recipe } from '../../lib/recipe';
import { fileStrips as fileStripsMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
import type { Noun } from '../../messages/noun';

const fileStrips = recipe({
  slots: {
    root: '@container min-w-0 type-data text-content-primary',
    caption: 'm-0 pb-2 type-note text-content-secondary',
    list: 'm-0 flex list-none flex-col gap-2 p-0 @lg:gap-1',
    row: 'm-0 flex min-w-0 flex-col gap-1 p-0 @lg:flex-row @lg:items-center @lg:gap-3',
    name: 'min-w-0 wrap-anywhere @lg:w-2/5 @lg:shrink-0 @lg:text-right',
    link: 'text-content-primary underline decoration-edge-strong underline-offset-4 hover:decoration-accent-primary hover:decoration-2',
    // The count comes after the bar, in room kept for it beside the longest one.
    track: 'flex min-w-0 flex-1 items-center gap-2 pr-14',
    strip: 'block h-4 min-w-1 shrink-0 overflow-hidden border border-edge-default bg-surface-raised',
    count: 'whitespace-nowrap tabular-nums text-content-secondary',
    findings: 'type-strong text-intent-danger',
  },
  variants: {
    findings: { true: { track: 'pr-32' } },
  },
});

export type FileStripTone = 'selected' | 'finding';

export interface FileStripMark {
  /** The line it is on. */
  line: number;
  /** The last line it covers. Default: the same line. */
  to?: number;
  /** `selected` is what the reader asked for, and the default. `finding` is something wrong. */
  tone?: FileStripTone;
}

export interface FileStripsFile {
  path: string;
  /** How many lines the file has. */
  lines: number;
  marks: readonly FileStripMark[];
  /** Where to read the file. */
  href?: string;
}

export interface FileStripsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The files, in the order to show them. */
  files: readonly FileStripsFile[];
  /** What a mark is: one and several, or a form for each plural category of your language. Default `place` and `places`, which are its messages. */
  noun?: Noun;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'fileStrips'>;
}

const FILL: Record<FileStripTone, string> = { selected: 'fill-accent-primary stroke-accent-primary', finding: 'fill-intent-danger stroke-intent-danger' };

/**
 * Files as bars, each as long as its code, marked where something is.
 *
 * It answers "where in here?" for many files at once: whether a name is used all through a file or
 * only at the top, and whether what a check found sits together. The bars share one scale, so a
 * long file looks long.
 *
 * It shows where, and not what. For the lines themselves use `ReferenceList`, and for size against
 * another measure use a chart. It needs no client script.
 *
 * @example
 * ```tsx
 * <FileStrips noun={['use', 'uses']} files={[
 *   { path: 'src/cart.ts', lines: 240, marks: [{ line: 12 }, { line: 80, to: 96 }] },
 *   { path: 'src/order.ts', lines: 90, marks: [{ line: 4 }] },
 * ]} />
 * ```
 */
export function FileStrips(
  { ref, files, noun, className, labels, ...props }: FileStripsProps & RefAttributes<HTMLDivElement>,
) {
  const id = useId();
  const styles = fileStrips();
  const messages = withLabels(fileStripsMessages, labels);
  const anyFinding = files.some((file) => file.marks.some((mark) => mark.tone === 'finding'));
  const longest = Math.max(1, ...files.map((file) => file.lines));
  return (
    <div ref={ref} data-slot="file-strips" {...props} dir="ltr" className={styles.root({ className })}>
      <p id={id} dir="auto" className={styles.caption()}>
        {files.length ? messages.caption({ longest }) : messages.empty}
      </p>
      {files.length ? (
        <ul aria-describedby={id} className={styles.list()}>
          {files.map((file) => {
            const findings = file.marks.filter((mark) => mark.tone === 'finding').length;
            const name = <CodePath path={file.path} />;
            return (
              <li key={file.path} data-slot="file-strips-file" data-path={file.path} className={styles.row()}>
                <span className={styles.name()}>{file.href ? <a href={file.href} className={styles.link()}>{name}</a> : name}</span>
                <span className={styles.track({ findings: anyFinding })}>
                  <svg aria-hidden="true" width={`${percent(file.lines, longest)}%`} className={styles.strip()}>
                    {[...file.marks]
                      // Painted last, so a finding is never under anything.
                      .sort((a, b) => Number(a.tone === 'finding') - Number(b.tone === 'finding'))
                      .map((mark, index) => {
                        const from = percent(mark.line - 1, file.lines);
                        const to = percent(Math.max(mark.line, mark.to ?? mark.line), file.lines);
                        // The outline keeps one line of a long file from being too thin to see. A mark of no width has none.
                        return <rect key={index} x={`${from}%`} width={`${Math.max(percent(to - from, 100), 0.01)}%`} y={0} height="100%" strokeWidth={1.5} className={FILL[mark.tone ?? 'selected']} />;
                      })}
                  </svg>
                  <span className={styles.count()}>
                    {file.marks.length}
                    <span className="sr-only">{` ${messages.noun({ count: file.marks.length, noun })}`}</span>
                    {findings ? <>, <span dir="auto" className={styles.findings()}>{messages.findings({ count: findings })}</span></> : null}
                    <span className="sr-only">{messages.inLines({ lines: file.lines })}</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function percent(part: number, whole: number) {
  return Math.round((Math.min(part, whole) / Math.max(whole, 1)) * 10000) / 100;
}
