import { act, render } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { aboutWidth } from '../lib/chartText';
import { useTextWidth } from './useTextWidth';

const Width = ({ text = 'checkout' }) => <p>{useTextWidth()(text)}</p>;
let each = 10;
const fonts = new EventTarget();
function measures() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ font: '', measureText: (text: string) => ({ width: text.length * each }) } as never);
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
}

describe('useTextWidth', () => {
  afterEach(() => { vi.restoreAllMocks(); Reflect.deleteProperty(document, 'fonts'); each = 10; });

  it('draws what the server drew, and then what it measures', async () => {
    measures();
    const wrong = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    host.innerHTML = renderToString(<Width />);
    expect(host.textContent).toBe(String(aboutWidth('checkout')));
    const root = await act(async () => hydrateRoot(host, <Width />));
    expect(wrong).not.toHaveBeenCalled();
    expect(host.textContent).toBe('80');
    act(() => root.unmount());
  });

  it('counts the space that is added between words', () => {
    measures();
    document.documentElement.style.setProperty('--ds-word-text', '0.5rem');
    expect(render(<Width text="a b c" />).container.textContent).toBe('66');
    document.documentElement.removeAttribute('style');
  });

  it('measures again when a font arrives', () => {
    measures();
    const { container } = render(<><Width /><Width /></>);
    expect(container.textContent).toBe('8080');
    each = 7;
    act(() => { fonts.dispatchEvent(new Event('loadingdone')); });
    expect(container.textContent).toBe('5656');
  });
});
