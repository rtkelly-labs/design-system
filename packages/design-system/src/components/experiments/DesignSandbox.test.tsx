import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LEVELS, THEME_LEVELS } from '../../theme/levels';
import { ThemeProvider } from '../ThemeProvider';
import { DesignSandbox } from './DesignSandbox';

const sandbox = () => render(<ThemeProvider followSystem={false} persist={false}><DesignSandbox /></ThemeProvider>);
const show = (tab: string) => fireEvent.click(screen.getByRole('button', { name: tab }));

describe('DesignSandbox', () => {
  it('has a button for each theme level, and presses the one in use', () => {
    sandbox();
    for (const level of THEME_LEVELS) {
      fireEvent.click(screen.getByRole('button', { name: LEVELS[level].label }));
      const pressed = screen.getAllByRole('button', { pressed: true }).map((button) => button.textContent);
      expect(pressed).toEqual([LEVELS[level].label]);
    }
  });

  it('shows one sample at a time', () => {
    sandbox();
    expect(screen.getByText('Form & input primitives')).toBeTruthy();
    show('E-commerce showcase');
    expect(screen.getByRole('heading', { name: 'Brutalist hardware gear' })).toBeTruthy();
    expect(screen.queryByText('Form & input primitives')).toBeNull();
    show('Presentation deck');
    expect(screen.getByRole('heading', { name: 'Building singular design surfaces' })).toBeTruthy();
    show('Editorial blog');
    expect(screen.getByRole('heading', { name: 'Architecture of a Brutalist Design Engine' })).toBeTruthy();
  });

  it('filters the operators by name or role, in any case', () => {
    sandbox();
    show('SaaS dashboard');
    const names = () => within(screen.getByRole('table')).getAllByRole('row').slice(1).map((row) => row.querySelectorAll('td')[1]?.textContent);
    expect(names()).toHaveLength(4);
    const search = screen.getByPlaceholderText('Search cluster workloads...');
    fireEvent.change(search, { target: { value: 'ELENA' } });
    expect(names()).toEqual(['Elena Rostova']);
    fireEvent.change(search, { target: { value: 'devops' } });
    expect(names()).toEqual(['Alex Vance']);
  });

  it('opens its dialog', async () => {
    sandbox();
    show('Trigger action dialog');
    expect(await screen.findByRole('dialog', { name: 'Confirm system override' })).toBeTruthy();
  });

  // It is for switching levels, so without a provider it fails rather than showing one it cannot change.
  it('needs a ThemeProvider', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<DesignSandbox />)).toThrow(/ThemeProvider/);
    quiet.mockRestore();
  });
});
