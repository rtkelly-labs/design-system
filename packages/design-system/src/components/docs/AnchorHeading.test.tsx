import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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

describe('AnchorHeading copy feedback', () => {
  it('has an empty status waiting, and none without a link', () => {
    const { rerender } = render(<AnchorHeading level={2}>Usage</AnchorHeading>);
    expect(screen.getByRole('status').textContent).toBe('');
    rerender(
      <AnchorHeading level={2} anchor={false}>
        Usage
      </AnchorHeading>,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('announces a copy', async () => {
    const link = await copyLink();
    expect(screen.getByRole('status').textContent).toBe('Link copied');
    expect(link.textContent).toBe('Copied');
  });

  it('says so when the copy failed, and shows no success', async () => {
    // Both routes fail: the clipboard refuses, and jsdom has no `execCommand`.
    writeText.mockRejectedValue(new Error('denied'));
    const link = await copyLink();
    expect(screen.getByRole('status').textContent).toBe('Copy failed');
    expect(link.textContent).toBe('Copy failed');
  });

  it('keeps a mark for the failure where prose.css hides the label', async () => {
    // It hides each `span` in the link, so the mark must not be one, and has to say it alone.
    const drawn = (link: Element) => link.querySelector(':scope > svg path')?.getAttribute('d');
    const { container, unmount } = render(<AnchorHeading level={2} id="idle">Idle</AnchorHeading>);
    const idle = drawn(container.querySelector('a')!);
    unmount();
    const copied = drawn(await copyLink());
    cleanup();
    writeText.mockRejectedValue(new Error('denied'));
    const failed = drawn(await copyLink());
    expect(failed).toBeTruthy();
    expect([idle, copied]).not.toContain(failed);
  });

  it.each([
    ['copied', 'Link copied'],
    ['failed', 'Copy failed'],
  ])('says %s once in the heading name, and keeps the link in view', async (outcome, message) => {
    if (outcome === 'failed') writeText.mockRejectedValue(new Error('denied'));
    const link = await copyLink();
    expect(link.classList.contains('opacity-100!')).toBe(true);
    expect(link.getAttribute('title')).toBe('Copy link to this section');
    screen.getByRole('link', { name: 'Copy link to this section' });
    // jsdom has no layout, so it joins the parts of the name without spaces.
    screen.getByRole('heading', {
      name: (name) => name.replace(/\s/g, '') === `UsageCopy link to this section${message}`.replace(/\s/g, ''),
    });
  });

  it('leaves the link to hover and focus until there is a result', () => {
    render(<AnchorHeading level={2}>Usage</AnchorHeading>);
    expect(screen.getByRole('link').classList.contains('opacity-100!')).toBe(false);
  });

  it.each([
    ['copied', 'Link copied'],
    ['failed', 'Copy failed'],
  ])('announces a second press too, when it %s', async (outcome, message) => {
    if (outcome === 'failed') writeText.mockRejectedValue(new Error('denied'));
    const control = await copyLink();
    const status = screen.getByRole('status');
    expect(status.textContent).toBe(message);

    // Emptied while the clipboard is working, so the same words are a change when they return.
    let answer = () => {};
    writeText.mockImplementation(
      () => new Promise<void>((resolve, reject) => {
        answer = outcome === 'failed' ? () => reject(new Error('denied')) : resolve;
      }),
    );
    fireEvent.click(control);
    expect(status.textContent).toBe('');
    await act(async () => answer());
    expect(status.textContent).toBe(message);
  });
});
