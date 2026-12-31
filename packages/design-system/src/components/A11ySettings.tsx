'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { AccessibilityIcon } from '../icons';
import { cn, recipe } from '../lib/recipe';
import { LEVELS, isThemeLevel } from '../theme/levels';
import { useA11y } from './A11yProvider';
import { A11Y_CHOICES, A11Y_DEFAULT, A11Y_SETTINGS, serialiseA11yState } from './a11yInitScript';
import type { A11ySetting, A11yState } from './a11yInitScript';
import { Button } from './Button';
import { Popover } from './Popover';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';
import { useOptionalTheme } from './ThemeProvider';

/** Each setting in a reader's words: its name, what it does, its choices, and each choice where its setting is not beside it. */
const WORDS: { readonly [S in A11ySetting]: { label: string; help: string; choices: Record<A11yState[S], string>; alone: Partial<Record<A11yState[S], string>> } } = {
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

/** Whether the reader has chosen anything. */
export const a11yChanged = (state: A11yState): boolean => serialiseA11yState(state) !== null;

/** The settings in a few words, for a control that opens them: what was changed, or how many were. */
export function describeA11y(state: A11yState): string {
  const changed = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]);
  if (changed.length === 0) return a11yChanged(state) ? 'Density by page' : 'Standard';
  if (changed.length > 1) return `${changed.length} changed`;
  const [only] = changed as [A11ySetting];
  return (WORDS[only].alone as Record<string, string>)[state[only]]!;
}

const settings = recipe({
  slots: {
    root: 'grid gap-4 type-body',
    // On a phone four choices are two by two, so no name is broken over two lines.
    row:
      'flex-wrap justify-between type-body type-strong text-content-primary '
      + 'max-sm:[&_[role=radio]]:whitespace-nowrap max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid '
      + 'max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid-cols-2',
    help: 'm-0 mt-1 type-data text-content-secondary',
  },
});

export type A11ySettingsProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> & {
  /** Merged into the root's classes. */
  className?: string;
};

/**
 * The reader's accessibility settings: colours, contrast, motion and
 * density and the size of targets, each taking effect as it is chosen. Needs an `A11yProvider`.
 *
 * Under a `ThemeProvider` the theme comes first, so everything a reader can
 * change about the look of a page is in one place. The theme is still the
 * `ThemeProvider`'s to keep, and "Back to standard" leaves it alone.
 *
 * `AppShell` and `DocsHeader` offer it already, under the name "Display". Use
 * it directly on a page of settings, and `A11yMenu` for a button that opens it.
 */
export const A11ySettings = forwardRef<HTMLDivElement, A11ySettingsProps>(function A11ySettings({ className, ...props }, ref) {
  const { state, set, pageDensity, setPageDensity, reset } = useA11y();
  const theme = useOptionalTheme();
  const styles = settings();
  return (
    <div ref={ref} data-slot="a11y-settings" className={styles.root({ class: className })} {...props}>
      {theme && (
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
      {A11Y_SETTINGS.map((setting) => {
        const { label, help, choices } = WORDS[setting];
        return (
          <div key={setting}>
            <SegmentedControl
              label={label}
              data-control-size="sm"
              value={(setting === 'density' && pageDensity) || state[setting]}
              choices={A11Y_CHOICES[setting].map((value) => ({ value, label: (choices as Record<string, string>)[value]! }))}
              onValueChange={(next) => {
                if (setting === 'density' && pageDensity) setPageDensity(next as A11yState['density']);
                else set(setting, next as A11yState[typeof setting]);
              }}
              className={styles.row()}
            />
            <p className={styles.help()}>{help}</p>
            {setting === 'density' && (
              <Switch
                label="Only on this page"
                checked={pageDensity !== undefined}
                onCheckedChange={(only) => setPageDensity(only ? state.density : null)}
              />
            )}
          </div>
        );
      })}
      {/* Always there: appearing on the first choice, it would move the choices from under the pointer. */}
      <Button size="sm" className="justify-self-start" disabled={!a11yChanged(state)} onClick={reset}>Back to standard</Button>
    </div>
  );
});

A11ySettings.displayName = 'A11ySettings';

/** The popover's width: four choices in a row, and never wider than a phone. */
export const A11Y_PANEL = 'w-[34rem] max-w-(--available-width)';

export interface A11yMenuProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> {
  /** Which edge of the button the panel lines up with. `end` by default, for the end of a header. */
  align?: 'start' | 'center' | 'end';
  /** Open on first render, uncontrolled: for a story. */
  defaultOpen?: boolean;
}

const TRIGGER =
  'inline-flex size-11 cursor-pointer items-center justify-center border-2 border-edge-strong bg-surface-base text-content-primary '
  + 'hover:bg-content-primary hover:text-surface-base';

/**
 * A button that opens the {@link A11ySettings}, the theme with them, for a header of your own.
 * `DocsHeader` has one already.
 *
 * @example
 * ```tsx
 * <SiteHeader brand="Site name" actions={<A11yMenu />} />
 * ```
 */
export const A11yMenu = forwardRef<HTMLButtonElement, A11yMenuProps>(function A11yMenu(
  { align = 'end', defaultOpen, className, ...props },
  ref,
) {
  return (
    <Popover
      title="Display"
      align={align}
      defaultOpen={defaultOpen}
      className={A11Y_PANEL}
      trigger={(
        <button ref={ref} type="button" data-slot="a11y-menu" aria-label="Display" className={cn(TRIGGER, className)} {...props}>
          <AccessibilityIcon size="md" />
        </button>
      )}
    >
      <A11ySettings />
    </Popover>
  );
});

A11yMenu.displayName = 'A11yMenu';
