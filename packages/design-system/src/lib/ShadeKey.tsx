import { recipe } from './recipe';
import { SHADES, shadeOf } from './shades';

const shadeKey = recipe({
  slots: {
    root: 'm-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-content-secondary',
    swatch: 'me-1.5 inline-block size-3 align-[-0.125em]',
  },
});

/** What each shade of a chart is for, from the lightest. Hidden from a screen reader, which reads out each value. */
export function ShadeKey({ starts, written, range, over }: {
  starts: readonly number[];
  /** Each of `starts`, as it is written. */
  written: readonly string[];
  /** The words for a shade up to where the next one starts, and for the strongest. */
  range: (from: string, to: string) => string;
  over: (from: string) => string;
}) {
  const styles = shadeKey();
  return (
    <ul aria-hidden="true" data-part="key" className={styles.root()}>
      {starts.map((start, i) => (
        <li key={start} className="whitespace-nowrap">
          <span className={styles.swatch({ class: SHADES[shadeOf(start, starts)] })} />
          <bdi>{i + 1 < starts.length ? range(written[i]!, written[i + 1]!) : over(written[i]!)}</bdi>
        </li>
      ))}
    </ul>
  );
}
