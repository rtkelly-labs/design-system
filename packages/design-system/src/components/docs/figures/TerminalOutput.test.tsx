import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TerminalOutput } from './TerminalOutput';

describe('TerminalOutput', () => {
  it('classifies commands, comments, success, and output lines', () => {
    render(<TerminalOutput>{`$ pnpm test\n# checking\n✓ passed\n2 tests`}</TerminalOutput>);
    expect(screen.getByText('pnpm test')).toBeTruthy();
    expect(screen.getByText('# checking')).toBeTruthy();
    expect(screen.getByText(/passed/).textContent).toBe('✓ passed');
    expect(screen.getByText('2 tests')).toBeTruthy();
  });

  it('supports a custom prompt and keeps the surface focusable', () => {
    render(<TerminalOutput prompt="❯">❯ build</TerminalOutput>);
    expect(screen.getByLabelText('Shell terminal output').getAttribute('tabindex')).toBe('0');
    expect(screen.getByText('build')).toBeTruthy();
  });

  it('is out of reach of an article’s rules, which would draw every line as inline code', () => {
    render(<TerminalOutput label="Build">$ build</TerminalOutput>);
    expect(screen.getByLabelText('Build terminal output').closest('.not-prose')).not.toBeNull();
  });

  it('says how each line went, and colours only the tick of one that passed', () => {
    const { container } = render(<TerminalOutput>{`$ pnpm test\n✓ one\n✕ two\nwarning: three`}</TerminalOutput>);
    expect([...container.querySelectorAll('[data-kind]')].map((line) => line.getAttribute('data-kind'))).toEqual(['command', 'ok', 'error', 'warning']);
    expect(screen.getByText('✓').className).toBe('text-intent-success');
    expect(screen.getByText('✕ two')).toBeTruthy();
  });

  it('draws ANSI colours rather than printing them', () => {
    render(<TerminalOutput>{'\u001b[31mFAIL\u001b[39m one.test.ts'}</TerminalOutput>);
    expect(screen.getByText('FAIL').className).toBe('text-intent-danger');
    // The rest is as the program left it, not in the colour of a failure.
    expect(screen.getByText('FAIL').closest('[data-kind="error"]')?.className).toContain('text-content-secondary');
  });
});
