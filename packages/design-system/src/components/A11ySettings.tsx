'use client';

import { cloneElement, forwardRef, useState, useSyncExternalStore } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';
import { AccessibilityIcon } from '../icons';
import { cn, recipe } from '../lib/recipe';
import { LEVELS, isThemeLevel } from '../theme/levels';
import { useA11y, useOptionalA11y } from './A11yProvider';
import { A11Y_CHOICES, A11Y_DEFAULT, A11Y_SETTINGS, serialiseA11yState } from './a11yInitScript';
import type { A11ySetting, A11yState } from './a11yInitScript';
import type { AppShellSetting } from './AppShell';
import { Button } from './Button';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';
import { useOptionalTheme } from './ThemeProvider';
import { useOptionalToast } from './Toast';
import type { OverlayAlign, OverlaySide } from './Tooltip';
import { useMessages } from './LocaleProvider';
import { a11ySettings as a11ySettingsMessages } from '../messages/en/controls';
import type { Labels, MessagesOf } from '../messages/messages';

type Words = MessagesOf<'a11ySettings'>;

/** Whether the reader has chosen anything. */
export const a11yChanged = (state: A11yState): boolean => serialiseA11yState(state) !== null;

/** The names of the settings that are not the same in both. */
const changedBetween = (a: A11yState, b: A11yState, words: Words): string[] => A11Y_SETTINGS
  .filter((setting) => a[setting] !== b[setting] || (setting === 'density' && JSON.stringify(a.pageDensity) !== JSON.stringify(b.pageDensity)))
  .map((setting) => words[setting]);

/**
 * The settings in a few words, for a control that opens them: what was changed, or how many were.
 *
 * @param words the messages to say it with, English when left out
 */
export function describeA11y(state: A11yState, words: Words = a11ySettingsMessages): string {
  const changed = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]);
  if (changed.length === 0) return a11yChanged(state) ? words.summaryPageDensity : words.summaryStandard;
  if (changed.length > 1) return words.summaryChanged(changed.length);
  const [only] = changed as [A11ySetting];
  return words.alone(only, state[only]);
}

const settings = recipe({
  slots: {
    root: 'grid gap-4 type-body',
    // On a phone four choices are two by two, so no name is broken over two lines.
    row:
      'flex-wrap justify-between type-body type-strong text-content-primary max-sm:[&_[role=radio]]:min-h-control '
      + 'max-sm:[&_[role=radio]]:whitespace-nowrap max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid '
      + 'max-sm:[&_[role=radiogroup]:has(>[role=radio]:nth-of-type(4))]:grid-cols-2',
    help: 'm-0 mt-1 type-data text-content-secondary',
  },
});

export type A11ySettingsProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> & {
  /** Merged into the root's classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'a11ySettings'>;
};

/**
 * The reader's accessibility settings: colours, contrast, motion, the
 * size of text, density and the size of targets, each taking effect as it is chosen. Needs an `A11yProvider`.
 *
 * Under a `ThemeProvider` the theme comes first, so everything a reader can
 * change about the look of a page is in one place. The theme is still the
 * `ThemeProvider`'s to keep, and "Back to standard" leaves it alone.
 *
 * `AppShell` and `DocsHeader` offer it already, under the name "Display". Use
 * it directly on a page of settings, and `A11yMenu` for a button that opens it.
 */
export const A11ySettings = forwardRef<HTMLDivElement, A11ySettingsProps>(function A11ySettings({ className, labels, ...props }, ref) {
  const messages = useMessages('a11ySettings', a11ySettingsMessages, labels);
  const { state, set, pageDensity, setPageDensity, reset } = useA11y();
  const theme = useOptionalTheme();
  const styles = settings();
  return (
    <div ref={ref} data-slot="a11y-settings" className={styles.root({ class: className })} {...props}>
      {theme && (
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
      {A11Y_SETTINGS.map((setting) => {
        return (
          <div key={setting}>
            <SegmentedControl
              label={messages[setting]}
              data-control-size="sm"
              value={(setting === 'density' && pageDensity) || state[setting]}
              choices={A11Y_CHOICES[setting].map((value) => ({ value, label: messages.choice(setting, value) }))}
              onValueChange={(next) => {
                if (setting === 'density' && pageDensity) setPageDensity(next as A11yState['density']);
                else set(setting, next as A11yState[typeof setting]);
              }}
              className={styles.row()}
            />
            <p className={styles.help()}>{messages[`${setting}Help`]}</p>
            {setting === 'density' && (
              <Switch
                label={messages.onlyThisPage}
                checked={pageDensity !== undefined}
                onCheckedChange={(only) => setPageDensity(only ? state.density : null)}
              />
            )}
          </div>
        );
      })}
      {/* Always there: appearing on the first choice, it would move the choices from under the pointer. */}
      <Button size="sm" className="justify-self-start" disabled={!a11yChanged(state)} onClick={reset}>{messages.reset}</Button>
    </div>
  );
});

A11ySettings.displayName = 'A11ySettings';

/** The popover's width: four choices in a row, and never wider than a phone. */
const A11Y_PANEL = 'w-[34rem] max-w-(--available-width)';

/** A narrow phone, or one on its side: no room for a panel beside the button that opens it. */
const PHONE = '(width < 40rem), (height < 30rem)';
const canMatch = () => typeof window.matchMedia === 'function';
const isPhone = () => canMatch() && window.matchMedia(PHONE).matches;
const onPhoneChange = (listener: () => void) => {
  if (!canMatch()) return () => {};
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

/** Time to look at the page before deciding. The settings are still there afterwards. */
const UNDO_MS = 10_000;

export interface DisplayPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'className'> {
  /** The button that opens it: one element that takes a ref and `onClick`. */
  trigger: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  /** The heading, and the panel's accessible name. "Display" by default. */
  title?: string;
  /** Settings of your own, above the reader's. */
  settings?: readonly AppShellSetting[];
  /** Leave out the reader's settings, for a panel with only your own. They are left out with no `A11yProvider` too. */
  accessibility?: boolean;
  /** Anything else, below the settings. */
  children?: ReactNode;
  /** The side of the button it opens on, where it is a popover. */
  side?: OverlaySide;
  /** Which edge of the button it lines up with, where it is a popover. */
  align?: OverlayAlign;
  /** Open on first render, uncontrolled: for a story. */
  defaultOpen?: boolean;
  /** Merged into the panel's classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). They reach the settings inside. */
  labels?: Labels<'a11ySettings'>;
}

/**
 * The {@link A11ySettings} behind a button of your own: a popover, and on a
 * phone a dialog over the whole page. `AppShell` and {@link A11yMenu} use it.
 *
 * Under a `ToastProvider`, closing it after a change shows a toast that undoes
 * every change made while it was open. The toast goes by itself, since the
 * settings are still where they were.
 *
 * @example
 * ```tsx
 * <DisplayPanel trigger={<Button>Display</Button>} />
 * ```
 */
export const DisplayPanel = forwardRef<HTMLDivElement, DisplayPanelProps>(function DisplayPanel({
  trigger, title: givenTitle, settings: own = [], accessibility = true, children, side, align, defaultOpen = false, className, labels, ...props
}, ref) {
  const messages = useMessages('a11ySettings', a11ySettingsMessages, labels);
  const title = givenTitle ?? messages.title;
  const phone = useSyncExternalStore(onPhoneChange, isPhone, () => false);
  const reader = useOptionalA11y();
  const a11y = accessibility ? reader : undefined;
  const theme = useOptionalTheme();
  const toast = useOptionalToast();
  const now = { state: a11y?.state, level: theme?.level, own: own.map(({ value }) => value) };
  const [open, setOpen] = useState(defaultOpen);
  const [before, setBefore] = useState(now);

  const change = (next: boolean) => {
    setOpen(next);
    if (next) {
      setBefore(now);
      return;
    }
    const changed = [
      ...(before.level !== now.level ? [messages.theme] : []),
      ...own.filter(({ value }, at) => value !== before.own[at]).map(({ label }) => label),
      ...(a11y && before.state ? changedBetween(before.state, a11y.state, messages) : []),
    ];
    if (changed.length === 0) return;
    toast?.show({
      id: 'ds-display',
      title: messages.changed(changed),
      description: changed.length > 1 ? messages.changedList(changed) : undefined,
      timeout: UNDO_MS,
      action: {
        label: messages.undo,
        onClick: () => {
          // Only if it was changed: setting it is a choice, and with none the theme follows the system.
          if (before.level && before.level !== now.level) theme?.setLevel(before.level);
          own.forEach(({ value, onValueChange }, at) => {
            const was = before.own[at];
            if (was !== undefined && was !== value) onValueChange(was);
          });
          if (before.state) a11y?.replace(before.state);
        },
      },
    });
  };

  const content = (
    <div data-slot="display-panel" className="grid gap-4 type-body">
      {own.map((setting) => (
        <SegmentedControl key={setting.label} {...setting} data-control-size="sm" className="flex-wrap justify-between type-body" />
      ))}
      {a11y && <A11ySettings labels={labels} className={cn(own.length > 0 && 'border-t-2 border-edge-subtle pt-4')} />}
      {children}
    </div>
  );
  if (!phone) {
    return (
      <Popover ref={ref} title={title} trigger={trigger} side={side} align={align} open={open} onOpenChange={change} className={cn(a11y && A11Y_PANEL, className)} {...props}>
        {content}
      </Popover>
    );
  }
  return (
    <>
      {cloneElement(trigger, {
        type: trigger.props.type ?? 'button',
        onClick: (event: MouseEvent<HTMLButtonElement>) => {
          trigger.props.onClick?.(event);
          change(true);
        },
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
      })}
      <Modal
        ref={ref}
        title={title}
        open={open}
        onOpenChange={change}
        footer={<Button variant="primary" onClick={() => change(false)}>{messages.done}</Button>}
        className={className}
        {...props}
      >
        {content}
      </Modal>
    </>
  );
});

DisplayPanel.displayName = 'DisplayPanel';

export interface A11yMenuProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> {
  /** Which edge of the button the panel lines up with. `end` by default, for the end of a header. */
  align?: 'start' | 'center' | 'end';
  /** Open on first render, uncontrolled: for a story. */
  defaultOpen?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). They reach the panel it opens. */
  labels?: Labels<'a11ySettings'>;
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
  { align = 'end', defaultOpen, className, labels, ...props },
  ref,
) {
  const messages = useMessages('a11ySettings', a11ySettingsMessages, labels);
  return (
    <DisplayPanel
      align={align}
      defaultOpen={defaultOpen}
      labels={labels}
      trigger={(
        <button ref={ref} type="button" data-slot="a11y-menu" aria-label={messages.open} className={cn(TRIGGER, className)} {...props}>
          <AccessibilityIcon size="md" />
        </button>
      )}
    />
  );
});

A11yMenu.displayName = 'A11yMenu';
