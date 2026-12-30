import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchorHeading } from './AnchorHeading';
import { collectHeadings } from './TableOfContents';

const writeText = vi.fn();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  // jsdom has no `scrollIntoView`.
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  delete (navigator as { clipboard?: unknown }).clipboard;
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

const usage = [{ id: 'usage', title: 'Usage of cn()', depth: 2 }];

function heading() {
  return render(
    <AnchorHeading level={2} id="usage">
      Usage of <code>cn()</code>
    </AnchorHeading>,
  ).container;
}

describe('collectHeadings', () => {
  it('reads the title of an AnchorHeading without its link', () => {
    expect(collectHeadings(heading())).toEqual(usage);
  });

  it.each(['copied', 'failed'])('reads the same title while the link says it %s', async (outcome) => {
    if (outcome === 'failed') writeText.mockRejectedValue(new Error('denied'));
    const container = heading();
    await act(async () => {
      fireEvent.click(screen.getByRole('link'));
    });
    const before = container.innerHTML;
    expect(before).toContain(outcome === 'failed' ? 'Copy failed' : 'Copied');
    expect(collectHeadings(container)).toEqual(usage);
    expect(container.innerHTML).toBe(before);
  });

  it("keeps a title's own words and its own status", () => {
    const { container } = render(
      <h2 id="copied">
        COPIED files <span role="status">Beta</span>
      </h2>,
    );
    expect(collectHeadings(container)[0]?.title).toBe('COPIED files Beta');
  });
});
