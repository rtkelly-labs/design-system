import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import {
  FigureFrame,
  AsciiFrameBody,
  AsciiFrameProse,
  listItems,
  textOf,
} from './FigureFrame';

describe('FigureFrame', () => {
  it('renders an accessible titled frame with semantic design-system classes', () => {
    render(
      <FigureFrame title="FLOW">
        <AsciiFrameBody>
          <AsciiFrameProse>
            <p>request reaches middleware</p>
          </AsciiFrameProse>
          <span className="sr-only">A request flow.</span>
        </AsciiFrameBody>
      </FigureFrame>,
    );

    const frame = screen.getByRole('figure', { name: 'FLOW' });
    expect(frame).toBeTruthy();
    expect(screen.getByText('FLOW')).toBeTruthy();
    expect(screen.getByText('A request flow.')).toBeTruthy();
    expect(frame.className).not.toContain('border-dashed');
  });

  it('is a box, unless form says otherwise', () => {
    const root = (node: ReactElement) => render(node).container.querySelector('[data-slot="figure-frame"]')!.className.split(' ');
    expect(root(<FigureFrame><p>a</p><p>b</p></FigureFrame>)).toContain('border');
    expect(root(<FigureFrame><p>a</p></FigureFrame>)).toContain('border');
    expect(root(<FigureFrame form="line"><p>a</p><p>b</p></FigureFrame>)).toContain('border-t');
    expect(root(<FigureFrame form="box"><p>a</p></FigureFrame>)).toContain('border');
  });

  it('has the title inside the box when quiet, and in a bar when strong', () => {
    const { container } = render(<FigureFrame title="Usage"><p>a</p></FigureFrame>);
    const title = container.querySelector('figcaption')!.className.split(' ');
    expect(title).toContain('quiet:pt-5');
    expect(title).toContain('strong:border-b-2');
    expect(title.filter((name) => name.startsWith('border-b'))).toEqual([]);
  });

  it('is quiet until it is asked, so that something strong does not make every figure in it strong', () => {
    const weight = (node: ReactElement) => render(node).container.querySelector('[data-slot="figure-frame"]')!.getAttribute('data-weight');
    expect(weight(<FigureFrame weight="strong">a</FigureFrame>)).toBe('strong');
    expect(weight(<FigureFrame>a</FigureFrame>)).toBe('quiet');
  });

  it('extracts text from Markdown list items without coupling callers to DOM helpers', () => {
    const items = listItems(
      <ul>
        <li>request</li>
        <li>middleware</li>
      </ul>,
    );
    expect(items).toHaveLength(2);
    expect(textOf(items[0])).toBe('request');
    expect(textOf(items[1])).toBe('middleware');
  });
});
