import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import { Button } from './Button';
import { PageHeader } from './PageHeader';

const Mark = ({ className }: { className?: string }) => <svg data-testid="mark" className={className} />;

describe('PageHeader', () => {
  it('is the page’s one top heading, and draws nothing it was not given', () => {
    const { container } = render(<PageHeader title="Deployments" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Deployments' })).toBeTruthy();
    expect(container.querySelector('p')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('puts the subtitle and the extra content under the title, in that order', () => {
    const { container } = render(<PageHeader title="Deployments" subtitle="Every release."><Badge>Admin</Badge></PageHeader>);
    expect(container.textContent).toBe('DeploymentsEvery release.Admin');
  });

  it('colours the icon, and leaves the title in text ink', () => {
    render(<PageHeader title="Deployments" icon={Mark} accent="tertiary" />);
    expect(screen.getByTestId('mark').getAttribute('class')).toContain('text-accent-tertiary');
    expect(screen.getByRole('heading').className).toContain('text-content-primary');
  });

  it('keeps its actions out of the heading, and gives them its control step', () => {
    render(<PageHeader title="Deployments" controlSize="sm" actions={<Button>New</Button>} />);
    const action = screen.getByRole('button', { name: 'New' });
    expect(screen.getByRole('heading').contains(action)).toBe(false);
    expect(action.closest('[data-control-size]')?.getAttribute('data-control-size')).toBe('sm');
  });
});
