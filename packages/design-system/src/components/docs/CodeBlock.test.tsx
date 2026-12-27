import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeBlock } from './CodeBlock';

const writeText = vi.fn();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  // jsdom has no `innerText`, which is what the button copies.
  Object.defineProperty(HTMLElement.prototype, 'innerText', {
    configurable: true,
    get(this: HTMLElement) {
      return this.textContent;
    },
  });
});

afterEach(() => {
  delete (navigator as { clipboard?: unknown }).clipboard;
  delete (HTMLElement.prototype as { innerText?: unknown }).innerText;
});

/** Render a block, press its button, and let the clipboard answer. */
async function copyCode() {
  render(<CodeBlock>pnpm add x</CodeBlock>);
  const button = screen.getByRole('button');
  await act(async () => {
    fireEvent.click(button);
  });
  return button;
}

describe('CodeBlock copy feedback', () => {
  it('has an empty status waiting, and none without a button', () => {
    const { rerender } = render(<CodeBlock>x</CodeBlock>);
    expect(screen.getByRole('status').textContent).toBe('');
    rerender(<CodeBlock copyable={false}>x</CodeBlock>);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('announces a copy, of the code alone', async () => {
    const button = await copyCode();
    expect(writeText).toHaveBeenCalledWith('pnpm add x');
    expect(screen.getByRole('status').textContent).toBe('Code copied');
    expect(button.getAttribute('data-copied')).toBe('true');
    expect(button.className).toBe('docs-codeblock-copy');
  });

  it('announces a failed copy and marks the button, with no sign of success', async () => {
    // Both routes fail: the clipboard refuses, and jsdom has no `execCommand`.
    writeText.mockRejectedValue(new Error('denied'));
    const button = await copyCode();
    expect(screen.getByRole('status').textContent).toBe('Copy failed');
    expect(button.hasAttribute('data-copied')).toBe(false);
    expect([...button.classList]).toEqual(
      expect.arrayContaining(['opacity-100!', '*:hidden', "after:content-['✕']"]),
    );
  });

  it.each([true, false])('keeps the name of the button, copied %s', async (ok) => {
    if (!ok) writeText.mockRejectedValue(new Error('denied'));
    const button = await copyCode();
    expect(button.getAttribute('aria-label')).toBe('Copy code');
    expect(button.getAttribute('title')).toBe('Copy code');
  });
});
