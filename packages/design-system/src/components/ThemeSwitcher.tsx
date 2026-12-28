'use client';

import { forwardRef } from 'react';
import type { ReactElement } from 'react';
import { Palette } from 'lucide-react';
import { LEVELS, isThemeLevel } from '../theme/levels';
import { Button } from './Button';
import { Menu, MenuRadioGroup, MenuRadioItem } from './Menu';
import type { MenuProps } from './Menu';
import { useOptionalTheme } from './ThemeProvider';

export interface ThemeSwitcherProps extends Omit<MenuProps, 'trigger' | 'children'> {
  /** What is being chosen: the menu's heading, and the start of the button's name. `Theme` by default. */
  label?: string;
  /**
   * A button of your own in place of the palette icon. One element that
   * forwards its ref. Name it for the choice, and give the current theme.
   */
  trigger?: ReactElement;
}

/**
 * The reader's choice of theme, as a menu behind one button.
 *
 * Put it in `SiteHeader`'s or `AppTopbar`'s `actions`. It lists every Level the
 * package has by its name, marks the current one, and closes on a choice. A
 * menu and not a button that steps through them, which never says what the next
 * press will pick.
 *
 * It reads and sets the nearest `ThemeProvider`, which is what remembers the
 * choice. With no provider there is nothing to choose, so it draws nothing.
 * `DocsHeader` has one built in, and `IndexShell` offers the theme with the
 * reader's other settings in its footer: neither needs this as well.
 *
 * ```tsx
 * <SiteHeader brand="Relay" actions={<ThemeSwitcher />}>…</SiteHeader>
 * ```
 */
export const ThemeSwitcher = forwardRef<HTMLDivElement, ThemeSwitcherProps>(function ThemeSwitcher(
  { label = 'Theme', trigger, align = 'end', ...props },
  ref,
) {
  const theme = useOptionalTheme();
  if (!theme) return null;
  return (
    <Menu
      ref={ref}
      data-slot="theme-switcher"
      align={align}
      trigger={
        trigger ?? (
          <Button variant="quiet" square aria-label={`${label} (current: ${LEVELS[theme.level].label})`}>
            <Palette aria-hidden="true" className="size-control-glyph" />
          </Button>
        )
      }
      {...props}
    >
      <MenuRadioGroup
        label={label}
        value={theme.level}
        onValueChange={(next) => {
          if (isThemeLevel(next)) theme.setLevel(next);
        }}
      >
        {theme.levels.map((level) => (
          <MenuRadioItem key={level} value={level} closeOnClick>
            {LEVELS[level].label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
});
