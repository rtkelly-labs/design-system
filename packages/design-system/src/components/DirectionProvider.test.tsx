import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DirectionProvider } from './DirectionProvider';
import { Slider } from './Slider';

const value = () => Number(screen.getByRole('slider').getAttribute('aria-valuenow'));
const press = (key: string) => fireEvent.keyDown(screen.getByRole('slider'), { key });

describe('DirectionProvider', () => {
  it('leaves the widgets left to right without it', () => {
    render(<Slider aria-label="Volume" defaultValue={50} />);
    press('ArrowRight');
    expect(value()).toBe(51);
  });

  it('tells a widget the page reads right to left, so its arrows change over', () => {
    render(<DirectionProvider direction="rtl"><Slider aria-label="Volume" defaultValue={50} /></DirectionProvider>);
    press('ArrowRight');
    expect(value()).toBe(49);
    press('ArrowLeft');
    press('ArrowLeft');
    expect(value()).toBe(51);
  });
});
