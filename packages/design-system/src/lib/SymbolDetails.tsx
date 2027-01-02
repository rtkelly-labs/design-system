import type { CodeSymbol } from './code';
import { symbolDetails as symbolDetailsMessages } from '../messages/en/review';
import { withLabels, type Labels } from '../messages/messages';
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
export function SymbolDetails({ symbol, labels }: { symbol: CodeSymbol; labels?: Labels<'symbolDetails'> }) {
  const styles = symbolDetails();
  const messages = withLabels(symbolDetailsMessages, labels);
  const { kind, container, signature, summary, path, line, href, uses } = symbol;
  const file = path?.slice(path.lastIndexOf('/') + 1);
  const place = file && (line === undefined ? file : messages.place({ file, line }));
  const used = uses && (uses.count === 0 ? messages.unused : messages.uses({ count: uses.count, files: uses.files }));
  return (
    <div className={styles.root()}>
      <p className={styles.kind()}>{container ? messages.kindIn({ kind, container }) : kind}</p>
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
