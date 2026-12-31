import type { CodeSymbol } from './code';
import { recipe } from './recipe';

const symbolDetails = recipe({
  slots: {
    root: 'm-0 flex min-w-0 flex-col gap-2',
    kind: 'm-0 type-note text-content-secondary wrap-anywhere',
    signature: 'm-0 overflow-x-auto bg-surface-sunken px-2 py-1.5 type-code whitespace-pre-wrap wrap-anywhere text-content-primary',
    summary: 'm-0 type-body text-content-primary',
    foot: 'm-0 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-edge-subtle pt-2 type-note text-content-secondary',
    link: 'min-w-0 type-strong text-accent-primary underline underline-offset-2 wrap-anywhere',
  },
});

/** Everything about a symbol but its name, which `SymbolCard` and `SymbolPopover` each put in their own heading. */
export function SymbolDetails({ symbol }: { symbol: CodeSymbol }) {
  const styles = symbolDetails();
  const { kind, container, signature, summary, path, line, href, uses } = symbol;
  const file = path?.slice(path.lastIndexOf('/') + 1);
  const place = file && (line === undefined ? file : `${file}, line ${line}`);
  const used = uses && (uses.count === 0
    ? 'Nothing uses it'
    : `${uses.count.toLocaleString('en')} ${uses.count === 1 ? 'use' : 'uses'}${uses.files === undefined ? '' : ` in ${uses.files === 1 ? '1 file' : `${uses.files} files`}`}`);
  return (
    <div className={styles.root()}>
      <p className={styles.kind()}>{container ? `${kind} in ${container}` : kind}</p>
      {signature ? <pre className={styles.signature()}>{signature}</pre> : null}
      {summary ? <p className={styles.summary()}>{summary}</p> : null}
      {place || used ? (
        <p className={styles.foot()}>
          {place ? (href ? <a href={href} className={styles.link({ class: 'large-targets:min-h-11 large-targets:content-center' })}>{place}</a> : <span>{place}</span>) : null}
          {used ? <span className="tabular-nums">{used}</span> : null}
        </p>
      ) : null}
    </div>
  );
}
