import { recipe } from './recipe';
import { SHADES, SHADES_UNDER, shadeOf } from './shades';

const shadeKey = recipe({
  slots: {
    root: 'm-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-content-secondary',
    swatch: 'me-1.5 inline-block size-3 align-[-0.125em]',
    beside: 'inline-block size-3 align-[-0.125em]',
  },
});

/** What each shade of a chart is for, from the lightest. Hidden from a screen reader, which reads out each value. */
export function ShadeKey({ starts, written, range, over, under }: {
  starts: readonly number[];
  /** Each of `starts`, as it is written. */
  written: readonly string[];
  /** The words for a shade up to where the next one starts, and for the strongest. */
  range: (values: { from: string; to: string }) => string;
  over: (values: { from: string }) => string;
  /** Where the shades go both ways from zero: what the other colour is for. */
  under?: string;
}) {
  const styles = shadeKey();
  return (
    <ul aria-hidden="true" data-part="key" className={styles.root()}>
      {starts.map((start, i) => (
        <li key={start} className="whitespace-nowrap">
          {under === undefined ? null : <span className={styles.beside({ class: SHADES_UNDER[shadeOf(start, starts)] })} />}
          <span className={styles.swatch({ class: SHADES[shadeOf(start, starts)] })} />
          <bdi>{i + 1 < starts.length ? range({ from: written[i]!, to: written[i + 1]! }) : over({ from: written[i]! })}</bdi>
        </li>
      ))}
      {under === undefined ? null : <li className="whitespace-nowrap"><span className={styles.swatch({ class: SHADES_UNDER[SHADES_UNDER.length - 1] })} />{under}</li>}
    </ul>
  );
}
