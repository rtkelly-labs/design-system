import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Terminal, type TerminalRun } from './Terminal';

const RUNS: TerminalRun[] = [
  { id: '1', command: 'pnpm install', output: 'Done in 1.2s', exitCode: 0 },
  { id: '2', command: 'pnpm test', output: '\u001b[31m✕\u001b[39m counts every item\n# not a comment', exitCode: 1 },
];
const prompt = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Command' });

describe('Terminal', () => {
  it('draws each run with its command, its output and how it ended', () => {
    const { container } = render(<Terminal runs={RUNS} />);
    expect([...container.querySelectorAll('[data-slot="terminal-run"]')].map((run) => run.getAttribute('data-state'))).toEqual(['done', 'failed']);
    expect(screen.getByText('exit 1')).toBeTruthy();
    expect(screen.queryByText('exit 0')).toBeNull();
    expect(screen.getByText('✕').className).toBe('text-intent-danger');
    expect(screen.getByRole('status').textContent).toBe('pnpm test failed, exit 1');
  });

  it('has nothing to type at unless something takes the command', () => {
    render(<Terminal runs={RUNS} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('region', { name: 'Terminal' }).tabIndex).toBe(0);
  });

  it('hands over what was typed, and clears the prompt', () => {
    const onCommand = vi.fn();
    render(<Terminal runs={[]} onCommand={onCommand} />);
    fireEvent.keyDown(prompt(), { key: 'Enter' });
    fireEvent.change(prompt(), { target: { value: '  pnpm test ' } });
    fireEvent.keyDown(prompt(), { key: 'Enter' });
    expect(onCommand.mock.calls).toEqual([['pnpm test']]);
    expect(prompt().value).toBe('');
  });

  it('goes back through earlier commands, and forward to what was being typed', () => {
    render(<Terminal runs={RUNS} onCommand={() => {}} />);
    fireEvent.change(prompt(), { target: { value: 'git' } });
    const seen = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown'].map((key) => {
      fireEvent.keyDown(prompt(), { key });
      return prompt().value;
    });
    expect(seen).toEqual(['pnpm test', 'pnpm install', 'pnpm install', 'pnpm test', 'git', 'git']);
  });

  it('is busy while a command runs, takes no other, and keeps the focus for when it ends', () => {
    const onCommand = vi.fn();
    const going = [...RUNS, { id: '3', command: 'pnpm build' }];
    const { container, rerender } = render(<Terminal runs={RUNS} onCommand={onCommand} />);
    const before = prompt();
    before.focus();
    rerender(<Terminal runs={going} onCommand={onCommand} />);
    expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('[data-slot="terminal-cursor"]')).not.toBeNull();
    expect(before.readOnly).toBe(true);
    fireEvent.keyDown(before, { key: 'ArrowUp' });
    fireEvent.keyDown(before, { key: 'Enter' });
    expect(onCommand).not.toHaveBeenCalled();
    rerender(<Terminal runs={[...RUNS, { id: '3', command: 'pnpm build', exitCode: 0 }]} onCommand={onCommand} />);
    expect(document.activeElement).toBe(before);
    expect(container.querySelector('[data-slot="terminal-cursor"]')).toBeNull();
  });

  it('keeps what was being typed when a command starts, whatever is pressed meanwhile', () => {
    const { rerender } = render(<Terminal runs={RUNS} onCommand={() => {}} />);
    fireEvent.change(prompt(), { target: { value: 'git' } });
    rerender(<Terminal runs={[...RUNS, { id: '3', command: 'pnpm build' }]} onCommand={() => {}} />);
    fireEvent.keyDown(prompt(), { key: 'ArrowUp' });
    expect(prompt().value).toBe('git');
  });

  it('puts the focus at the prompt from anywhere in the pane', () => {
    render(<Terminal runs={RUNS} onCommand={() => {}} />);
    fireEvent.click(screen.getByText('Done in 1.2s'));
    expect(document.activeElement).toBe(prompt());
  });
});
