import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NoteBlock } from './NoteBlock';
import { StatCard } from './StatCard';
import { Table } from './Table';
import { CodeBlock, CodeBlockAttachment } from './docs/CodeBlock';

/**
 * One word, `weight`, on every molecule that can be drawn strong or quiet, and
 * each writes it as `data-weight` so the atoms inside follow. `Card` has its
 * own test; these are the molecules that gained the prop after it.
 */
const weightOf = (container: HTMLElement, slot: string) =>
  container.querySelector(`[data-slot="${slot}"]`)?.getAttribute('data-weight');

describe('weight', () => {
  it('code blocks and notes are quiet unless the page says otherwise', () => {
    expect(weightOf(render(<CodeBlock>x</CodeBlock>).container, 'code-block')).toBe('quiet');
    expect(weightOf(render(<CodeBlock weight="strong">x</CodeBlock>).container, 'code-block')).toBe('strong');
    expect(weightOf(render(<NoteBlock>x</NoteBlock>).container, 'note-block')).toBe('quiet');
    expect(weightOf(render(<NoteBlock weight="strong">x</NoteBlock>).container, 'note-block')).toBe('strong');
  });

  it('a quiet note is a rule down one edge; a strong one is framed with a shadow', () => {
    const quiet = render(<NoteBlock>x</NoteBlock>).container.querySelector<HTMLElement>('[data-slot="note-block"]')!;
    expect(quiet.style.boxShadow).toBe('');
    expect(quiet.style.borderLeft).toContain('4px solid');
    const strong = render(<NoteBlock weight="strong">x</NoteBlock>).container.querySelector<HTMLElement>('[data-slot="note-block"]')!;
    expect(strong.style.boxShadow).toContain('4px 4px');
  });

  it('a code block attached under a tab strip is strong, to meet the strip', () => {
    const { container } = render(
      <CodeBlockAttachment.Provider value>
        <CodeBlock>x</CodeBlock>
      </CodeBlockAttachment.Provider>,
    );
    expect(weightOf(container, 'code-block')).toBe('strong');
  });

  it('StatCard takes weight, and the old appearance still resolves to it', () => {
    expect(weightOf(render(<StatCard title="a" value={1} />).container, 'stat-card')).toBe('strong');
    expect(weightOf(render(<StatCard title="a" value={1} weight="quiet" />).container, 'stat-card')).toBe('quiet');
    expect(weightOf(render(<StatCard title="a" value={1} appearance="quiet" />).container, 'stat-card')).toBe('quiet');
    expect(weightOf(render(<StatCard title="a" value={1} appearance="quiet" weight="strong" />).container, 'stat-card')).toBe('strong');
  });

  it('Table takes weight; an explicit appearance wins', () => {
    const table = (ui: React.ReactElement) => render(ui).container;
    expect(weightOf(table(<Table />), 'table-container')).toBe('strong');
    expect(weightOf(table(<Table weight="quiet" />), 'table-container')).toBe('quiet');
    expect(weightOf(table(<Table appearance="quiet" />), 'table-container')).toBe('quiet');
    expect(weightOf(table(<Table appearance="index" />), 'table-container')).toBe('quiet');
    const quiet = table(<Table weight="quiet" />).querySelector('table')!.className;
    const byAppearance = table(<Table appearance="quiet" />).querySelector('table')!.className;
    expect(quiet).toBe(byAppearance);
  });
});
