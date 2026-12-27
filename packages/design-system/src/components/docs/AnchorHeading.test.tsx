import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchorHeading } from './AnchorHeading';

const scrollIntoView = vi.fn();
const writeText = vi.fn();
const original = Element.prototype.scrollIntoView;

beforeEach(() => {
  scrollIntoView.mockReset();
  writeText.mockReset().mockResolvedValue(undefined);
  Element.prototype.scrollIntoView = scrollIntoView;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  Element.prototype.scrollIntoView = original;
  delete (navigator as { clipboard?: unknown }).clipboard;
});

/** Render a heading, press its link, and let the clipboard answer. */
async function copyLink() {
  render(
    <AnchorHeading level={2} id="usage">
      Usage
    </AnchorHeading>,
  );
  const link = screen.getByRole('link');
  await act(async () => {
    fireEvent.click(link);
  });
  return link;
}

describe('AnchorHeading motion', () => {
  // An explicit `behavior: 'smooth'` beats the page's `scroll-behavior: auto`,
  // which is how prose.css honours `prefers-reduced-motion`.
  it('leaves smooth scrolling to the page, so reduced motion is respected', async () => {
    await copyLink();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.calls[0]?.[0]?.behavior).toBeUndefined();
  });

  it('its link holds still under reduced motion, over the unlayered rules in prose.css', async () => {
    const link = await copyLink();
    expect(link.classList.contains('motion-reduce:duration-0!')).toBe(true);
    expect(link.classList.contains('motion-reduce:transform-none!')).toBe(true);
  });
});
