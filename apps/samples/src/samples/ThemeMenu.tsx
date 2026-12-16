'use client';

import { Palette } from 'lucide-react';
import { LEVELS, Menu, MenuRadioGroup, MenuRadioItem, useTheme } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';

/** The level picker, rebuilt from `Menu` as the design-system site does (rtkelly-labs/design-system issue 310). */
export function ThemeMenu() {
  const theme = useTheme();
  return (
    <Menu
      align="end"
      trigger={
        <button
          type="button"
          className="inline-flex size-11 cursor-pointer items-center justify-center border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base text-content-primary hover:text-accent-primary"
          aria-label={`Theme level (current: ${LEVELS[theme.level].label})`}
        >
          <Palette size={18} aria-hidden="true" />
        </button>
      }
    >
      <MenuRadioGroup
        label="Level"
        value={theme.level}
        onValueChange={(next) => theme.setLevel(next as ThemeLevel)}
      >
        {theme.levels.map((level) => (
          <MenuRadioItem key={level} value={level} closeOnClick>
            {LEVELS[level].label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
}
