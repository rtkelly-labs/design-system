import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useControllableState } from './useControllableState';

const setup = (value?: string | null) => {
  const onChange = vi.fn();
  const hook = renderHook(
    (props: { value?: string | null; onChange: (next: string | null) => void }) => useControllableState(props.value, 'initial', props.onChange),
    { initialProps: { value, onChange } },
  );
  return { ...hook, onChange, read: () => hook.result.current[0], set: (next: string) => act(() => hook.result.current[1](next)) };
};

describe('useControllableState', () => {
  it('owns the value when it is given none', () => {
    const { read, set, onChange } = setup();
    expect(read()).toBe('initial');
    set('next');
    expect(read()).toBe('next');
    expect(onChange.mock.calls).toEqual([['next']]);
  });

  it.each(['given', null])('only reports when it is given %s', (value) => {
    const { read, set, onChange } = setup(value);
    set('next');
    expect(read()).toBe(value);
    expect(onChange.mock.calls).toEqual([['next']]);
  });

  it('keeps one setter while the callback changes, and calls the latest', () => {
    const { result, rerender, set, onChange } = setup();
    const [, first] = result.current;
    const latest = vi.fn();
    rerender({ value: undefined, onChange: latest });
    expect(result.current[1]).toBe(first);
    set('next');
    expect(onChange).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith('next');
  });
});
