'use client';

import { cloneElement, forwardRef, useState, useSyncExternalStore } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';
import { AccessibilityIcon } from '../icons';
import { cn, recipe } from '../lib/recipe';
import { useA11y, useOptionalA11y } from './A11yProvider';
import { A11Y_DEFAULT, A11Y_SETTINGS, PAGE_SETTINGS, serialiseA11yState } from './a11yInitScript';
import type { A11yPageState, A11ySetting, A11yState } from './a11yInitScript';
import type { AppShellSetting } from './AppShell';
import { Button } from './Button';
import { OTHER_SETTINGS, QUICK_SETTINGS, SettingRows, WORDS } from './displaySettingRows';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { SegmentedControl } from './SegmentedControl';
import { useOptionalTheme } from './ThemeProvider';
import { useOptionalToast } from './Toast';
import type { OverlayAlign, OverlaySide } from './Tooltip';

/** Whether the reader has chosen anything. */
export const a11yChanged = (state: A11yState): boolean => serialiseA11yState(state) !== null;

const isOfPage = (setting: A11ySetting): setting is keyof A11yPageState => (PAGE_SETTINGS as readonly A11ySetting[]).includes(setting);
/** What the pages with choices of their own have for one setting, to compare. */
const ofPages = ({ pages = {} }: A11yState, setting: keyof A11yPageState) => JSON.stringify(Object.entries(pages).map(([path, own]) => [path, own[setting]]));

/** The names of the settings that are not the same in both. */
const changedBetween = (a: A11yState, b: A11yState): string[] => A11Y_SETTINGS
  .filter((setting) => a[setting] !== b[setting] || (isOfPage(setting) && ofPages(a, setting) !== ofPages(b, setting)))
  .map((setting) => WORDS[setting].label);

/** The settings in a few words, for a control that opens them: what was changed, or how many were. */
export function describeA11y(state: A11yState): string {
  const changed = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]);
  if (changed.length === 0) return a11yChanged(state) ? 'Changed by page' : 'Standard';
  if (changed.length > 1) return `${changed.length} changed`;
  const [only] = changed as [A11ySetting];
  return (WORDS[only].alone as Record<string, string>)[state[only]]!;
}

const settings = recipe({ base: 'grid gap-4 type-body' });

export type A11ySettingsProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> & {
  /** Merged into the root's classes. */
  className?: string;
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
export const A11ySettings = forwardRef<HTMLDivElement, A11ySettingsProps>(function A11ySettings({ className, ...props }, ref) {
  const { state, reset } = useA11y();
  return (
    <div ref={ref} data-slot="a11y-settings" className={settings({ class: className })} {...props}>
      <SettingRows />
      {/* Always there: appearing on the first choice, it would move the choices from under the pointer. */}
      <Button size="sm" className="justify-self-start" disabled={!a11yChanged(state)} onClick={reset}>Back to standard</Button>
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
}

/**
 * The {@link A11ySettings} behind a button of your own: a popover, and on a
 * phone a dialog over the whole page. `AppShell` and {@link A11yMenu} use it.
 *
 * Under a `ToastProvider`, closing it after a change shows a toast that undoes
 * every change made while it was open. The toast goes by itself, since the
 * settings are still where they were.
 *
 * With a page for every setting (`settingsHref` on the `A11yProvider`) it holds the theme, the text and the density,
 * whatever else the reader has changed, and a link to that page.
 *
 * @example
 * ```tsx
 * <DisplayPanel trigger={<Button>Display</Button>} />
 * ```
 */
export const DisplayPanel = forwardRef<HTMLDivElement, DisplayPanelProps>(function DisplayPanel({
  trigger, title = 'Display', settings: own = [], accessibility = true, children, side, align, defaultOpen = false, className, ...props
}, ref) {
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
      ...(before.level !== now.level ? ['Theme'] : []),
      ...own.filter(({ value }, at) => value !== before.own[at]).map(({ label }) => label),
      ...(a11y && before.state ? changedBetween(before.state, a11y.state) : []),
    ];
    if (changed.length === 0) return;
    toast?.show({
      id: 'ds-display',
      title: `${changed.length === 1 ? changed[0] : `${changed.length} settings`} changed`,
      description: changed.length > 1 ? changed.join(', ') : undefined,
      timeout: UNDO_MS,
      action: {
        label: 'Undo',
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

  /** Now, or when it was opened: a row does not leave while it is being used. */
  const changedEver = (setting: A11ySetting) => [a11y?.state, before.state].some((state) => state && state[setting] !== A11Y_DEFAULT[setting]);
  const content = (
    <div data-slot="display-panel" className="grid gap-4 type-body">
      {own.map((setting) => (
        <SegmentedControl key={setting.label} {...setting} data-control-size="sm" className="flex-wrap justify-between type-body type-strong text-content-primary" />
      ))}
      {a11y && !a11y.settingsHref && <A11ySettings className={cn(own.length > 0 && 'border-t-2 border-edge-subtle pt-4')} />}
      {a11y?.settingsHref && (
        <div className={cn('grid gap-4', own.length > 0 && 'border-t-2 border-edge-subtle pt-4')}>
          <SettingRows only={[...QUICK_SETTINGS, ...OTHER_SETTINGS.filter(changedEver)]} />
          <Button size="sm" className="justify-self-start" href={a11y.settingsHref} onClick={() => change(false)}>Accessibility and more</Button>
        </div>
      )}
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
        footer={<Button variant="primary" onClick={() => change(false)}>Done</Button>}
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
    <DisplayPanel
      align={align}
      defaultOpen={defaultOpen}
      trigger={(
        <button ref={ref} type="button" data-slot="a11y-menu" aria-label="Display" className={cn(TRIGGER, className)} {...props}>
          <AccessibilityIcon size="md" />
        </button>
      )}
    />
  );
});

A11yMenu.displayName = 'A11yMenu';
