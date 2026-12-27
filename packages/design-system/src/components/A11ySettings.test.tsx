import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { A11yMenu, describeA11y } from './A11ySettings';
import { A11yProvider } from './A11yProvider';
import { A11Y_DEFAULT } from './a11yInitScript';
import { DocsHeader } from './docs/DocsHeader';
import { IndexShell } from './IndexShell';

describe('where the settings are offered', () => {
  const header = <DocsHeader title="Docs" />;
  const shell = <IndexShell label="Menu" groups={[]} defaultOpen shortcut={false}>page</IndexShell>;

  it('is in a docs header and an index only where there is a provider', () => {
    const { rerender } = render(<>{header}{shell}</>);
    expect(screen.queryByRole('button', { name: /Accessibility/ })).toBeNull();
    rerender(<A11yProvider persist={false}>{header}{shell}</A11yProvider>);
    expect(screen.getByRole('button', { name: 'Accessibility' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accessibility Standard' })).toBeTruthy();
  });

  it('opens from its button', async () => {
    render(<A11yProvider persist={false}><A11yMenu /></A11yProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Accessibility' }));
    expect(await screen.findByRole('dialog', { name: 'Accessibility' })).toBeTruthy();
    expect(screen.getAllByRole('radiogroup')).toHaveLength(4);
  });

  it('says what was changed', () => {
    expect(describeA11y(A11Y_DEFAULT)).toBe('Standard');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'more' })).toBe('More contrast');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'more', links: 'underlined' })).toBe('2 changed');
  });
});
