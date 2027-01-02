import { recipe } from './recipe';

const markKey = recipe({
  slots: {
    root: 'm-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-content-secondary',
    swatch: 'me-1.5 inline-block align-[-0.1em]',
  },
});

/** What each square of a chart is, drawn as it is in the chart. Hidden from a screen reader, which reads out each row. */
export function MarkKey({ marks }: { marks: readonly { name: string; className: string }[] }) {
  const styles = markKey();
  return (
    <ul aria-hidden="true" data-part="key" className={styles.root()}>
      {marks.map(({ name, className }) => (
        <li key={className} className="whitespace-nowrap">
          <svg width={12} height={12} className={styles.swatch()}><rect x={1} y={1} width={10} height={10} strokeWidth={2} className={className} /></svg>
          <span dir="auto">{name}</span>
        </li>
      ))}
    </ul>
  );
}
