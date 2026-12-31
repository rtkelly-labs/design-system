'use client';

/** The reader's settings as rows, for `A11ySettings`, `DisplayPanel` and `DisplaySettings`, and what each one is called. */
import { recipe } from '../lib/recipe';
import { LEVELS, isThemeLevel } from '../theme/levels';
import { useA11y } from './A11yProvider';
import { A11Y_CHOICES, A11Y_SETTINGS, PAGE_SETTINGS } from './a11yInitScript';
import type { A11ySetting, A11yState } from './a11yInitScript';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';
import { useOptionalTheme } from './ThemeProvider';

/** Each setting in a reader's words: its name, what it does, its choices, and each choice where its setting is not beside it. */
export const WORDS: { readonly [S in A11ySetting]: { label: string; help: string; choices: Record<A11yState[S], string>; alone: Partial<Record<A11yState[S], string>> } } = {
  colors: {
    label: 'Colours',
    help: 'The ones you find hard to tell apart. Changes code, diffs and charts.',
    choices: { standard: 'Standard', 'red-green': 'Red-green', 'blue-yellow': 'Blue-yellow', none: 'No colour' },
    alone: { 'red-green': 'Red-green', 'blue-yellow': 'Blue-yellow', none: 'No colour' },
  },
  contrast: {
    label: 'Contrast',
    help: 'Pure black and white, with solid lines.',
    choices: { system: 'System', standard: 'Standard', high: 'High' },
    alone: { standard: 'Standard contrast', high: 'High contrast' },
  },
  motion: {
    label: 'Motion',
    help: 'Stops things sliding and fading.',
    choices: { system: 'System', full: 'Full', reduced: 'Reduced' },
    alone: { full: 'Full motion', reduced: 'Reduced motion' },
  },
  text: {
    label: 'Text',
    help: 'Makes all text bigger, and leaves the space around it.',
    choices: { standard: 'Standard', large: 'Large', larger: 'Larger' },
    alone: { large: 'Large text', larger: 'Larger text' },
  },
  density: {
    label: 'Density',
    help: 'How close together things are. Auto leaves it to the site.',
    choices: { system: 'Auto', compact: 'Compact', standard: 'Standard', roomy: 'Roomy' },
    alone: { compact: 'Compact', standard: 'Standard density', roomy: 'Roomy' },
  },
  targets: {
    label: 'Targets',
    help: 'Makes buttons and fields at least 44 pixels high.',
    choices: { standard: 'Standard', large: 'Large' },
    alone: { large: 'Large targets' },
  },
};

const settings = recipe({
  slots: {
    // On a phone four choices are two by two, so no name is broken over two lines.
    row:
      'flex-wrap justify-between type-body type-strong text-content-primary max-sm:[&_[role=radio]]:min-h-control '
      + 'max-sm:[&_[role=radio]]:whitespace-nowrap max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid '
      + 'max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid-cols-2',
    help: 'm-0 mt-1 type-data text-content-secondary',
  },
});

/** What a reader changes most, and so what a panel has beside the link to all of it. */
export const QUICK_SETTINGS: readonly A11ySetting[] = PAGE_SETTINGS;
export const OTHER_SETTINGS = A11Y_SETTINGS.filter((setting) => !QUICK_SETTINGS.includes(setting));

interface SettingRowsProps {
  /** Which settings, all of them by default. */
  only?: readonly A11ySetting[];
  /** The theme first, under a `ThemeProvider`. */
  theme?: boolean;
  /** Whether the text and the density can be for this page alone. */
  perPage?: boolean;
}

/** A row for each setting: its name, its choices and what it does. */
export function SettingRows({ only = A11Y_SETTINGS, theme: withTheme = true, perPage = true }: SettingRowsProps) {
  const { state, set, page, setPage } = useA11y();
  const own = perPage ? page : undefined;
  const theme = useOptionalTheme();
  const styles = settings();
  return (
    <>
      {withTheme && theme && (
        <div>
          <SegmentedControl
            label="Theme"
            data-control-size="sm"
            value={theme.level}
            choices={theme.levels.map((level) => ({ value: level, label: LEVELS[level].label }))}
            onValueChange={(next) => {
              if (isThemeLevel(next)) theme.setLevel(next);
            }}
            className={styles.row()}
          />
          <p className={styles.help()}>Light or dark, for the whole page.</p>
        </div>
      )}
      {only.map((setting) => {
        const { label, help, choices } = WORDS[setting];
        const ofPage = own && QUICK_SETTINGS.includes(setting);
        return (
          <div key={setting}>
            <SegmentedControl
              label={label}
              data-control-size="sm"
              value={(ofPage ? { ...state, ...own } : state)[setting]}
              choices={A11Y_CHOICES[setting].map((value) => ({ value, label: (choices as Record<string, string>)[value]! }))}
              onValueChange={(next) => {
                if (ofPage) setPage({ ...own, [setting]: next });
                else set(setting, next as A11yState[typeof setting]);
              }}
              className={styles.row()}
            />
            <p className={styles.help()}>{help}</p>
            {perPage && setting === 'density' && (
              <Switch
                label="Text and density only on this page"
                checked={own !== undefined}
                onCheckedChange={(alone) => setPage(alone ? { text: state.text, density: state.density } : null)}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
