import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Divider } from './Divider';

function divider(node: React.ReactElement) {
  return render(node).container.querySelector('[data-slot="divider"]')!;
}

describe('Divider', () => {
  it('draws a line and no characters', () => {
    const rule = divider(<Divider />);
    expect(rule.textContent).toBe('');
    expect(rule.className).toContain('border-t');
  });

  it('lets the caller set the space around it', () => {
    const rule = divider(<Divider className="my-2" />);
    expect(rule.className).toContain('my-2');
    expect(rule.className).not.toContain('my-6');
  });

  it('is decoration', () => {
    expect(divider(<Divider />).getAttribute('aria-hidden')).toBe('true');
  });
});
