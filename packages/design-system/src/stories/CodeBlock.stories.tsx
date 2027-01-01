import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, spyOn, waitFor } from 'storybook/test';
import { CodeBlock } from '../components/docs/CodeBlock';
import { Prose } from '../components/docs/Prose';
import { highlight } from './highlight';
import { PACKAGE } from './packageInfo';

const meta: Meta<typeof CodeBlock> = {
  title: 'Docs/Content/CodeBlock',
  component: CodeBlock,
  tags: ['autodocs', 'stable'],
};

const usage = `import { Badge } from '@rtkelly-labs/design-system';

<Badge accent="success">Healthy</Badge>`;

const connection = `export const connectionString = 'postgresql://reporting@database.internal.example.com:5432/warehouse?sslmode=require&application_name=nightly';
const next = 1;`;

const command = `pnpm dlx create-something@latest --template documentation --package-manager pnpm --yes`;

const config = `const config: StorybookConfig = {
  addons: ['@storybook/addon-docs'],
  refs: REFS,
};`;

export default meta;
type Story = StoryObj<typeof CodeBlock>;

/** Code from a highlighter, in the same colours as `CodeView`. */
export const Default: Story = {
  args: { children: usage, tokens: highlight(usage) },
};

/** The folder is quieter than the name of the file. */
export const WithTitleAndLanguage: Story = {
  args: { title: '.storybook/main.ts', language: 'ts', children: config, tokens: highlight(config) },
};

/** With no highlighter the code is plain. */
export const NoHighlighter: Story = {
  args: { title: '.storybook/main.ts', language: 'ts', children: config },
};

/** Presses the button, and checks the word on it and that nothing beside it moved. */
const press = (word: string): Story['play'] => async ({ canvas, userEvent }) => {
  const button = canvas.getByRole('button', { name: 'Copy code' });
  const width = button.getBoundingClientRect().width;
  await userEvent.click(button);
  await waitFor(() => expect(button).toHaveTextContent(word));
  await expect(button.getBoundingClientRect().width).toBeCloseTo(width, 0);
};

/** For two seconds the button says it worked. */
export const Copied: Story = {
  args: WithTitleAndLanguage.args,
  beforeEach: () => {
    spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  },
  play: press('Copied'),
};

/** The browser refused, so the reader knows to select the code instead. */
export const CopyRefused: Story = {
  args: WithTitleAndLanguage.args,
  beforeEach: () => {
    spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    spyOn(document, 'execCommand').mockReturnValue(false);
  },
  play: press('Failed'),
};

/** With no header the button is beside the code, so it never covers the end of a line. */
export const OneLongLine: Story = {
  args: { children: command, tokens: highlight(command, 'bash') },
  render: (args) => (
    <div className="max-w-sm">
      <CodeBlock {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const code = canvas.getByRole('region').getBoundingClientRect();
    await expect(canvas.getByRole('button').getBoundingClientRect().left).toBeGreaterThanOrEqual(code.right);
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
    children: connection,
    tokens: highlight(connection),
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

/** Markup from Shiki's CSS variables theme takes the same colours, with nothing to set up. */
export const FromShiki: Story = {
  args: {
    title: 'answer.ts',
    language: 'ts',
    children: (
      <code>
        <span style={{ color: 'var(--shiki-token-keyword)' }}>const</span>
        <span style={{ color: 'var(--shiki-foreground)' }}> answer </span>
        <span style={{ color: 'var(--shiki-token-punctuation)' }}>=</span>
        <span style={{ color: 'var(--shiki-token-constant)' }}> 42</span>
      </code>
    ),
  },
  play: async ({ canvas }) => {
    const keyword = getComputedStyle(canvas.getByText('const')).color;
    await expect(keyword).not.toBe(getComputedStyle(canvas.getByRole('region')).color);
  },
};
