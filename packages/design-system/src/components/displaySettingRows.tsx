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
import { a11ySettings as a11ySettingsMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';
import { useMessages } from './LocaleProvider';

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
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'a11ySettings'>;
}

/** A row for each setting: its name, its choices and what it does. */
export function SettingRows({ only = A11Y_SETTINGS, theme: withTheme = true, perPage = true, labels }: SettingRowsProps) {
  const messages = useMessages('a11ySettings', a11ySettingsMessages, labels);
  const { state, set, page, setPage } = useA11y();
  const own = perPage ? page : undefined;
  const theme = useOptionalTheme();
  const styles = settings();
  return (
    <>
      {withTheme && theme && (
        <div>
          <SegmentedControl
            label={messages.theme}
            data-control-size="sm"
            value={theme.level}
            choices={theme.levels.map((level) => ({ value: level, label: LEVELS[level].label }))}
            onValueChange={(next) => {
              if (isThemeLevel(next)) theme.setLevel(next);
            }}
            className={styles.row()}
          />
          <p className={styles.help()}>{messages.themeHelp}</p>
        </div>
      )}
      {only.map((setting) => {
        const ofPage = own && QUICK_SETTINGS.includes(setting);
        return (
          <div key={setting}>
            <SegmentedControl
              label={messages[setting]}
              data-control-size="sm"
              value={(ofPage ? { ...state, ...own } : state)[setting]}
              choices={A11Y_CHOICES[setting].map((value) => ({ value, label: messages.choice({ setting, value }) }))}
              onValueChange={(next) => {
                if (ofPage) setPage({ ...own, [setting]: next });
                else set(setting, next as A11yState[typeof setting]);
              }}
              className={styles.row()}
            />
            <p className={styles.help()}>{messages[`${setting}Help`]}</p>
            {perPage && setting === 'density' && (
              <Switch
                label={messages.onlyThisPage}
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
