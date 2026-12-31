import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { CodeBlock } from '../components/docs/CodeBlock';
import { Prose } from '../components/docs/Prose';
import { PACKAGE } from './packageInfo';

const meta: Meta<typeof CodeBlock> = {
  title: 'Docs/Content/CodeBlock',
  component: CodeBlock,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof CodeBlock>;

export const Default: Story = {
  args: {
    children: `import { Badge } from '@rtkelly-labs/design-system';

<Badge accent="success">Healthy</Badge>`,
  },
};

export const WithTitleAndLanguage: Story = {
  args: {
    title: '.storybook/main.ts',
    language: 'ts',
    children: `const config: StorybookConfig = {
  addons: ['@storybook/addon-docs'],
  refs: REFS,
};`,
  },
};

/** Output samples are not worth copying, so the affordance can be turned off. */
export const NotCopyable: Story = {
  args: {
    title: 'terminal',
    copyable: false,
    children: `Resources:
    + 1 created
    13 unchanged`,
  },
};

/** A long path wraps and the language stays whole. A long line scrolls inside the block, not the page. */
export const LongPathAndLine: Story = {
  args: {
    title: 'packages/design-system/src/components/documentation/navigation/TableOfContentsWithNestedSections.stories.tsx',
    language: 'typescript',
    children: `export const connectionString = 'postgresql://reporting@database.internal.example.com:5432/warehouse?sslmode=require&application_name=nightly';
const next = 1;`,
  },
  render: (args) => (
    <div className="max-w-sm">
      <CodeBlock {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const code = canvas.getByRole('region');
    const block = code.closest('[data-slot="code-block"]')!;
    await expect(code.scrollWidth).toBeGreaterThan(code.clientWidth);
    await expect(canvas.getByText('typescript').getBoundingClientRect().right).toBeLessThan(block.getBoundingClientRect().right);
    await expect(block.scrollWidth).toBeLessThanOrEqual(block.clientWidth);
  },
};

/** Code is the same size in an article as outside one, and does not take the article's text settings. */
export const InAnArticle: Story = {
  args: { children: `pnpm add ${PACKAGE.name}` },
  render: (args) => (
    <>
      <CodeBlock {...args} title="outside" />
      <Prose>
        <p>Install the package, then import its styles.</p>
        <CodeBlock {...args} title="inside">
          <code>{args.children}</code>
        </CodeBlock>
      </Prose>
    </>
  ),
  play: async ({ canvas }) => {
    const outside = getComputedStyle(canvas.getByRole('region', { name: 'outside' }));
    const inside = getComputedStyle(canvas.getByRole('region', { name: 'inside' }).querySelector('code')!);
    for (const property of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'] as const) {
      await expect(inside[property]).toBe(outside[property]);
    }
  },
};
