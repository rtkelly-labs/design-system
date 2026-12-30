import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ContextMenu } from './ContextMenu';
import { Menu, MenuItem } from './Menu';

function Area({ onRename, disabled, onOpenChange }: { onRename?: () => void; disabled?: boolean; onOpenChange?: (open: boolean) => void }) {
  return (
    <ContextMenu label="Actions for api" disabled={disabled} onOpenChange={onOpenChange} trigger={<section data-testid="area" className="p-4"><button type="button">Open</button><input aria-label="Name" /></section>}>
      <MenuItem onClick={onRename}>Rename</MenuItem>
      <MenuItem>Copy</MenuItem>
    </ContextMenu>
  );
}

/** What a browser does: its own menu shows unless something cancelled the event. */
const rightClick = (element: Element) => fireEvent.contextMenu(element, { clientX: 40, clientY: 30 });

/** A finger held down for longer than a long press takes. */
function longPress(element: Element) {
  vi.useFakeTimers();
  try {
    fireEvent.touchStart(element, { touches: [{ clientX: 40, clientY: 30 }] });
    act(() => { vi.advanceTimersByTime(1000); });
  } finally {
    act(() => { vi.runOnlyPendingTimers(); });
    vi.useRealTimers();
  }
}

describe('ContextMenu', () => {
  it('is drawn as its trigger, with nothing round it, until it is opened', () => {
    const { container } = render(<Area />);
    expect(container.firstElementChild).toBe(screen.getByTestId('area'));
    expect(screen.getByTestId('area').className).toBe('p-4');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens in place of the browser menu, named by its label, and runs what is chosen', async () => {
    const onRename = vi.fn();
    const onOpenChange = vi.fn();
    render(<Area onRename={onRename} onOpenChange={onOpenChange} />);
    expect(rightClick(screen.getByTestId('area'))).toBe(false);
    await screen.findByRole('menu', { name: 'Actions for api' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onRename).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('gives focus back to what had it', async () => {
    render(<Area />);
    const button = screen.getByRole('button', { name: 'Open' });
    act(() => button.focus());
    rightClick(button);
    const menu = await screen.findByRole('menu');
    await waitFor(() => expect(menu.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('leaves a field, and everything when it is disabled, to the browser', () => {
    const { rerender } = render(<Area />);
    const field = screen.getByRole('textbox', { name: 'Name' });
    // With focus in it, as the keyboard's menu key would find it.
    act(() => field.focus());
    expect(rightClick(field)).toBe(true);
    longPress(field);
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(<Area disabled />);
    expect(rightClick(screen.getByTestId('area'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens the innermost of two areas', async () => {
    render(
      <ContextMenu label="Page" trigger={<main><ContextMenu label="Row" trigger={<p>api</p>}><MenuItem>Restart</MenuItem></ContextMenu></main>}>
        <MenuItem>New</MenuItem>
      </ContextMenu>,
    );
    rightClick(screen.getByText('api'));
    await screen.findByRole('menu', { name: 'Row' });
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    // The menu is drawn at the end of the page, and to React it is still inside the outer area.
    expect(rightClick(screen.getByRole('menuitem', { name: 'Restart' }))).toBe(false);
    expect(screen.queryByRole('menu', { name: 'Page' })).toBeNull();
  });

  it('leaves a disabled area to the browser, not to the area round it', () => {
    render(
      <ContextMenu label="Page" trigger={<main><ContextMenu disabled label="Row" trigger={<p>api</p>}><MenuItem>Restart</MenuItem></ContextMenu></main>}>
        <MenuItem>New</MenuItem>
      </ContextMenu>,
    );
    expect(rightClick(screen.getByText('api'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    longPress(screen.getByText('api'));
    expect(screen.queryByRole('menu')).toBeNull();
    longPress(screen.getByRole('main'));
    expect(screen.getByRole('menu', { name: 'Page' })).toBeTruthy();
  });

  it('leaves alone a press in a menu that something inside it has opened', async () => {
    render(
      <ContextMenu label="Row" trigger={<div><Menu trigger={<button type="button">More</button>}><MenuItem>Rename</MenuItem></Menu></div>}>
        <MenuItem>Restart</MenuItem>
      </ContextMenu>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    rightClick(await screen.findByRole('menuitem', { name: 'Rename' }));
    expect(screen.queryByRole('menu', { name: 'Row' })).toBeNull();
  });

  it('gives its ref, classes and other props to the menu', async () => {
    const ref = createRef<HTMLDivElement>();
    render(<ContextMenu ref={ref} label="Row" className="w-80" data-x="1" trigger={<p>api</p>}><MenuItem>Restart</MenuItem></ContextMenu>);
    rightClick(screen.getByText('api'));
    const menu = await screen.findByRole('menu');
    expect(ref.current).toBe(menu);
    expect(menu.dataset).toMatchObject({ x: '1', slot: 'context-menu' });
    expect(menu.className).toContain('w-80');
  });
});
