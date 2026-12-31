import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { BookIcon } from '../icons';
import { AnchorHeading } from '../components/docs/AnchorHeading';
import { Breadcrumbs } from '../components/docs/Breadcrumbs';
import { CodeBlock } from '../components/docs/CodeBlock';
import { DocPager } from '../components/docs/DocPager';
import { DocsHeader } from '../components/docs/DocsHeader';
import { DocsLayout } from '../components/docs/DocsLayout';
import { DocsSidebar } from '../components/docs/DocsSidebar';
import { Prose } from '../components/docs/Prose';
import { TableOfContents } from '../components/docs/TableOfContents';
import type { DocsNavNode } from '../components/docs/DocsSidebar';
import type { TocEntry } from '../components/docs/TableOfContents';
import { NoteBlock } from '../components/NoteBlock';
import { Button } from '../components/Button';
import { CodeTab, CodeTabs } from '../components/docs/CodeTabs';
import {
  INIT_SOURCE,
  MOUNT_SOURCE,
  MountedApp,
  STYLES_SOURCE,
  TAILWIND_SOURCE,
} from './portal/integration';
import { PACKAGE } from './packageInfo';
import { highlight } from './highlight';

const meta: Meta = {
  title: 'Docs/Layout/Portal',
  tags: ['autodocs', 'stable'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      // Framed: each story is a whole page, with its own anchors and a header that sticks to the window.
      story: { inline: false, height: '40rem' },
      description: {
        component:
          'A documentation page built from the parts: `DocsHeader`, `DocsSidebar`, `TableOfContents` and `DocPager` in a `DocsLayout`, around an article in `Prose`. Copy it as a starting point.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const NAV: DocsNavNode[] = [
  { label: 'Overview', href: '/docs' },
  {
    label: 'Getting started',
    href: '/docs/start',
    items: [
      { label: 'Install', href: '/docs/start/install' },
      { label: 'Mount the provider', href: '/docs/start/provider' },
      { label: 'Guard the first paint', href: '/docs/start/flash' },
      { label: 'Import the theme contract', href: '/docs/start/tailwind' },
    ],
  },
  {
    label: 'Foundations',
    items: [
      { label: 'Levels', href: '/docs/foundations/levels' },
      { label: 'Roles, not hues', href: '/docs/foundations/roles' },
      { label: 'The Medium axis', href: '/docs/foundations/medium' },
    ],
  },
  { label: 'Changelog', href: '/docs/changelog', defaultCollapsed: true },
];

const TOC: TocEntry[] = [
  { id: 'overview', title: 'Overview', depth: 2 },
  { id: 'install', title: 'Install', depth: 2 },
  { id: 'provider', title: 'Mount the provider', depth: 2 },
  { id: 'flash', title: 'Guard the first paint', depth: 3 },
  { id: 'tailwind', title: 'Import the theme contract', depth: 3 },
  { id: 'payoff', title: 'The payoff', depth: 2 },
];

function SampleBody() {
  return (
    <Prose>
      <Breadcrumbs
        items={[
          { label: 'Docs', href: '/docs' },
          { label: 'Getting started', href: '/docs/start' },
          { label: 'Install' },
        ]}
      />

      <AnchorHeading level={1} id="getting-started" anchor={false}>
        Getting started
      </AnchorHeading>

      <p>
        The portal you are reading is built from this package&rsquo;s own chrome, and the
        page it is showing is this package&rsquo;s own integration. Both halves matter: a
        docs kit whose author documents elsewhere is an untested claim.
      </p>

      <AnchorHeading level={2} id="overview">
        Overview
      </AnchorHeading>
      <p>
        Four files, each touched once, and the order matters &mdash; step three is
        meaningless if step two chose a different level.
      </p>

      <AnchorHeading level={2} id="install">
        Install
      </AnchorHeading>
      <CodeTabs group="pkg">
        <CodeTab label="pnpm" tokens={highlight(`pnpm add ${PACKAGE.name}`, 'bash')}>{`pnpm add ${PACKAGE.name}`}</CodeTab>
        <CodeTab label="npm" tokens={highlight(`npm install ${PACKAGE.name}`, 'bash')}>{`npm install ${PACKAGE.name}`}</CodeTab>
      </CodeTabs>
      <CodeBlock title="main.tsx" language="tsx" tokens={highlight(STYLES_SOURCE)}>
        {STYLES_SOURCE}
      </CodeBlock>

      <AnchorHeading level={2} id="provider">
        Mount the provider
      </AnchorHeading>
      <CodeBlock title="App.tsx" language="tsx" tokens={highlight(MOUNT_SOURCE)}>
        {MOUNT_SOURCE}
      </CodeBlock>
      <NoteBlock type="tip" title="This is live">
        The buttons below are mounted by exactly that expression. A unit test asserts the
        snippet above and the preview below name the same level, so this page cannot drift
        the way the README did.
      </NoteBlock>
      <MountedApp>
        <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem' }}>
          <Button variant="primary">Execute</Button>
          <Button variant="tertiary">
            Cancel
          </Button>
        </div>
      </MountedApp>

      <AnchorHeading level={3} id="flash">
        Guard the first paint
      </AnchorHeading>
      <p>
        Without this the first painted frame uses the default level and the second uses the
        stored one, which reads as the page changing its mind.
      </p>
      <CodeBlock title="index.html" language="tsx" tokens={highlight(INIT_SOURCE)}>
        {INIT_SOURCE}
      </CodeBlock>

      <AnchorHeading level={3} id="tailwind">
        Import the theme contract
      </AnchorHeading>
      <NoteBlock type="note" title="Source registration is included">
        The theme stylesheet declares its own <code>@source</code>, so Tailwind
        generates the package&rsquo;s utilities without a manual path to <code>dist</code>.
      </NoteBlock>
      <CodeBlock title="tailwind.css" language="css" tokens={highlight(TAILWIND_SOURCE)}>
        {TAILWIND_SOURCE}
      </CodeBlock>

      <AnchorHeading level={2} id="payoff">
        The payoff
      </AnchorHeading>
      <p>
        Colours are addressed by role and never by hue, so a retheme is a change to one
        file rather than a find-and-replace. <code>accent.primary</code> is cyan on{' '}
        <code>slate</code> and blue on <code>sketch</code>; the component asked for the
        primary accent, not for cyan.
      </p>
      <DocPager
        prev={{ label: 'Overview', href: '/docs' }}
        next={{ label: 'Levels', href: '/docs/foundations/levels' }}
      />
    </Prose>
  );
}

/** The whole page. Below `lg` the sidebar moves into a drawer behind the header’s menu button. */
export const FullPortal: Story = {
  render: function Render() {
    const [open, setOpen] = useState(false);

    return (
      <DocsLayout
        sidebarOpen={open}
        onCloseSidebar={() => setOpen(false)}
        header={
          <DocsHeader
            title="TVS Docs"
            icon={BookIcon}
            nav={[
              { label: 'Docs', href: '/docs', active: true },
              { label: 'CLI', href: '/docs/cli' },
              { label: 'GitHub', href: 'https://github.com' },
            ]}
            onSearch={() => undefined}
            onToggleSidebar={() => setOpen((v) => !v)}
            sidebarOpen={open}
          />
        }
        sidebar={
          <DocsSidebar
            nav={NAV}
            currentPath="/docs/cli/introspection"
            onNavigate={() => setOpen(false)}
          />
        }
        toc={<TableOfContents toc={TOC} spy={false} />}
      >
        <SampleBody />
      </DocsLayout>
    );
  },
};

/** The article without the rails, for judging the text by itself. */
export const ProseOnly: Story = {
  render: () => (
    <div style={{ padding: '2rem' }}>
      <SampleBody />
    </div>
  ),
};

/** The two rails side by side: where you are in the site, and where you are in the page. */
export const Navigation: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '2rem', padding: '2rem' }}>
      <DocsSidebar nav={NAV} currentPath="/docs/architecture/scraping/browser" />
      <TableOfContents toc={TOC} spy={false} />
    </div>
  ),
};
