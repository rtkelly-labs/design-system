import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MetadataGrid } from './MetadataGrid';

describe('MetadataGrid', () => {
  it('renders all 4 editorial metadata cells', () => {
    render(
      <MetadataGrid
        published="2026-09-16"
        readTime="10 MIN READ"
        series={{ name: 'DISTRIBUTED ARCHITECTURES', part: 2, totalParts: 4 }}
        tags={['kafka', 'storage']}
      />,
    );

    expect(screen.getByText('Published')).toBeDefined();
    expect(screen.getByText('2026-09-16')).toBeDefined();
    expect(screen.getByText('Read time')).toBeDefined();
    expect(screen.getByText('10 MIN READ')).toBeDefined();
    expect(screen.getByText('Series track')).toBeDefined();
    expect(screen.getByText(/DISTRIBUTED ARCHITECTURES/)).toBeDefined();
    expect(screen.getByText('Topics')).toBeDefined();
    expect(screen.getByText('#KAFKA')).toBeDefined();
  });

  it('renders standalone label when no series is provided', () => {
    render(
      <MetadataGrid
        published="2026-09-16"
        readTime="5 MIN"
      />,
    );

    expect(screen.getByText('Standalone')).toBeDefined();
  });

  it('renders arbitrary custom items when provided', () => {
    render(
      <MetadataGrid
        items={[
          { label: 'Status', value: 'PRODUCTION' },
          { label: 'REVISION', value: 'v2.4.1' },
        ]}
      />,
    );

    expect(screen.getByText('Status')).toBeDefined();
    expect(screen.getByText('PRODUCTION')).toBeDefined();
    expect(screen.getByText('REVISION')).toBeDefined();
    expect(screen.getByText('v2.4.1')).toBeDefined();
  });

  it('emits no palette-pinned class', () => {
    const FORBIDDEN =
      /brutalist-|--color-white|--border-color|zinc-|-red-\d|bg-black|text-white|border-white/;
    const { container } = render(
      <MetadataGrid
        published="2026-09-16"
        readTime="12 MIN"
        series={{ name: 'SYSTEMS' }}
        tags={['design', 'tokens']}
      />,
    );

    for (const node of container.querySelectorAll<HTMLElement>('*')) {
      const cls = typeof node.className === 'string' ? node.className : (node.getAttribute('class') ?? '');
      expect(cls, `${node.tagName} pins a palette entry`).not.toMatch(
        FORBIDDEN,
      );
    }
  });
});
