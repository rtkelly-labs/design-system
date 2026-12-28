import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LEVELS, THEME_LEVELS } from '../theme/levels';
import { ThemeProvider } from './ThemeProvider';
import { ThemeSwitcher } from './ThemeSwitcher';

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const click = (target: Element) => act(async () => { fireEvent.click(target); await settle(); });

describe('ThemeSwitcher', () => {
  it('names the theme in use, lists every one, and sets the one chosen', async () => {
    render(<ThemeProvider defaultLevel="slate" followSystem={false} persist={false}><ThemeSwitcher /></ThemeProvider>);
    await click(screen.getByRole('button', { name: 'Theme (current: Slate)' }));
    expect(screen.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(
      THEME_LEVELS.map((level) => expect.stringContaining(LEVELS[level].label)),
    );
    expect(screen.getByRole('menuitemradio', { checked: true }).textContent).toContain('Slate');
    await click(screen.getByRole('menuitemradio', { name: 'Sketch' }));
    expect(document.documentElement.dataset.theme).toBe('sketch');
    expect(screen.getByRole('button', { name: 'Theme (current: Sketch)' })).toBeDefined();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('draws nothing where there is no theme to choose', () => {
    const { container } = render(<ThemeSwitcher />);
    expect(container.innerHTML).toBe('');
  });

  it('opens from a button of your own', async () => {
    render(<ThemeProvider><ThemeSwitcher label="Look" trigger={<button type="button">Change it</button>} /></ThemeProvider>);
    await click(screen.getByRole('button', { name: 'Change it' }));
    expect(screen.getByRole('group', { name: 'Look' })).toBeDefined();
  });
});
