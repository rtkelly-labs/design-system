import type { Metadata } from 'next';
import Link from 'next/link';
import { CodeTab, CodeTabs } from '@rtkelly-labs/design-system';
import { Article, Heading } from '@/components/docs/Article';
import { Code } from '@/components/docs/Code';
import { installation as article } from '@/content/articles';

export const metadata: Metadata = { title: article.title, description: article.lede };

export default function InstallationPage() {
  return (
    <Article article={article}>
      <Heading article={article} id="install" />
      <p>
        The package is on the public npm registry, with no registry configuration needed. It styles through Tailwind CSS
        v4, so install Tailwind as well. <code>@tailwindcss/typography</code> is optional and only needed for{' '}
        <code>prose.css</code>, which <code>styles.css</code> includes.
      </p>
      <CodeTabs group="pkg">
        <CodeTab label="pnpm">
          <Code lang="bash" code={'pnpm add @rtkelly-labs/design-system\npnpm add -D tailwindcss @tailwindcss/postcss @tailwindcss/typography'} />
        </CodeTab>
        <CodeTab label="npm">
          <Code lang="bash" code={'npm install @rtkelly-labs/design-system\nnpm install -D tailwindcss @tailwindcss/postcss @tailwindcss/typography'} />
        </CodeTab>
        <CodeTab label="yarn">
          <Code lang="bash" code={'yarn add @rtkelly-labs/design-system\nyarn add -D tailwindcss @tailwindcss/postcss @tailwindcss/typography'} />
        </CodeTab>
      </CodeTabs>
      <p>
        Peer requirements: React 19, and Tailwind v4. The interaction layer is <code>@base-ui/react</code>, installed as
        a dependency. Do not add a second focus-management library alongside it.
      </p>

      <Heading article={article} id="stylesheet" />
      <p>
        Import one stylesheet from your CSS entry point. <code>styles.css</code> brings in Tailwind, the generated{' '}
        <code>theme.css</code> tokens, the prose layer, the self-hosted fonts and the global resets.
      </p>
      <Code lang="css" title="app/globals.css" code={'@import "@rtkelly-labs/design-system/styles.css";'} />
      <Code lang="tsx" title="postcss.config.mjs" code={"export default {\n  plugins: { '@tailwindcss/postcss': {} },\n};"} />
      <p>
        To bring your own resets and fonts, compose the tokens alone instead. Do not import both.
      </p>
      <Code lang="css" title="app/globals.css" code={'@import "tailwindcss";\n@import "@rtkelly-labs/design-system/theme.css";'} />
      <p>
        <code>theme.css</code> carries an <code>@source</code> directive for the compiled components. Tailwind v4 skips{' '}
        <code>node_modules</code> when it detects content, so without that directive none of the utilities the components
        use would be generated.
      </p>

      <Heading article={article} id="provider" />
      <p>
        <code>ThemeProvider</code> owns the level (<code>slate</code> or <code>sketch</code>). It sets{' '}
        <code>data-theme</code> on the document, and every role token resolves from that. Mount it once, near the root, in a
        client component.
      </p>
      <Code
        title="app/providers.tsx"
        code={`'use client';

import { ThemeProvider } from '@rtkelly-labs/design-system';

export function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider defaultLevel="slate">{children}</ThemeProvider>;
}`}
      />

      <Heading article={article} id="flash" />
      <p>
        React cannot choose the level before first paint. By the time it hydrates, the page has already been painted in the
        default. <code>getThemeInitScript()</code> returns a small inline script that reads the stored choice (or the OS
        preference) and sets <code>data-theme</code> before anything paints. Pass it the same <code>defaultLevel</code> as
        the provider.
      </p>
      <Code
        title="app/theme-init-script.tsx"
        code={`import { getThemeInitScript } from '@rtkelly-labs/design-system';

export function ThemeInitScript() {
  return <script dangerouslySetInnerHTML={{ __html: getThemeInitScript({ defaultLevel: 'slate' }) }} />;
}`}
      />
      <Code
        title="app/layout.tsx"
        code={`import './globals.css';
import { Providers } from './providers';
import { ThemeInitScript } from './theme-init-script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="slate" suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}`}
      />
      <p>
        <code>suppressHydrationWarning</code> is needed because the script may change <code>data-theme</code> before
        React hydrates. The helper is server-safe, so the server layout writes the script into the static HTML
        before first paint.
      </p>

      <Heading article={article} id="accessibility" />
      <p>
        <code>A11yProvider</code> gives every reader settings for colours, contrast, motion, the size of text, density and the size of targets, and keeps
        what they choose. Mount it inside <code>ThemeProvider</code>, and add <code>getA11yInitScript()</code> to the script
        in the head, so a choice is there from the first paint. <code>AppShell</code> and <code>DocsHeader</code> then
        show the settings by themselves, with the theme first. In a header of your own, place
        an <code>A11yMenu</code>.
      </p>
      <p>
        Until a reader chooses, controls are roomier on a touch screen. To decide the density of your site yourself, give
        the same one to <code>{'<A11yProvider density="compact">'}</code> and <code>{"getA11yInitScript({ density: 'compact' })"}</code>.
        For a page that should start at another, give both <code>{"pageDensity: { '/board': 'compact' }"}</code>; <code>/boards/*</code> is
        every page under <code>/boards</code>. A touch screen keeps its room, and what a reader chooses always goes first.
      </p>
      <Code
        title="app/providers.tsx"
        code={`<ThemeProvider defaultLevel="slate">
  <A11yProvider settingsHref="/display">{children}</A11yProvider>
</ThemeProvider>`}
      />
      <p>
        <code>settingsHref</code> is optional. It is the address of a page of yours with <code>{'<DisplaySettings />'}</code> on
        it, such as <Link href="/display">the one here</Link>. The panels then hold the theme, the text and the density, whatever
        else the reader has changed, and a link to that page. Without it they hold every setting.
      </p>

      <Heading article={article} id="nextjs" />
      <p>
        This site is a Next.js App Router application, statically exported. It proves the package in Server Components
        with client islands. Two things need setting up.
      </p>

      <Heading article={article} id="client-boundary" />
      <p>
        Import directly from the package in Server Components. Static components render on the server,
        while interactive components carry their own client boundaries. Pass serialisable props to those
        components and put event handlers inside your own client components.
      </p>
      <Code
        title="app/page.tsx"
        code={`import { Card, Button } from '@rtkelly-labs/design-system';

export default function Page() {
  return <Card><Button href="/docs">Read the docs</Button></Card>;
}`}
      />
      <p>
        The default Turbopack build needs no extra setting. For webpack, add{' '}
        <code>experimental.optimizePackageImports: ['@rtkelly-labs/design-system']</code> to{' '}
        <code>next.config.ts</code> to keep unused client modules out of the browser bundle.
        Call <code>getThemeInitScript</code> directly in the server layout's head.
      </p>

      <Heading article={article} id="router-links" />
      <p>
        The site chrome (<code>SiteHeader</code>, <code>SiteNav</code>, <code>DocsSidebar</code>, <code>DocPager</code>)
        renders links through one adapter. Give it <code>next/link</code> and a current-page test built from the router, and
        navigation becomes client-side, with <code>aria-current=&quot;page&quot;</code> following the route:
      </p>
      <Code
        title="app/providers.tsx"
        code={`'use client';

import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import { forwardRef } from 'react';
import { LinkProvider, ThemeProvider, type LinkComponentProps } from '@rtkelly-labs/design-system';

const RouterLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(function RouterLink({ href, ...rest }, ref) {
  return <NextLink ref={ref} href={href} {...rest} />;
});

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ThemeProvider defaultLevel="slate">
      <LinkProvider component={RouterLink} isCurrent={(href) => href === pathname}>
        {children}
      </LinkProvider>
    </ThemeProvider>
  );
}`}
      />

      <Heading article={article} id="first-component" />
      <p>
        With the stylesheet and the providers in place, components need no further setup. Colour is addressed by role
        (<code>bg-surface-raised</code>, <code>text-intent-danger</code>) and never by hue, so your own utilities follow the
        level too.
      </p>
      <Code
        title="app/deploy-button.tsx"
        code={`'use client';

import { Button } from '@rtkelly-labs/design-system';

export function DeployButton() {
  return (
    <div className="border-2 border-edge-strong bg-surface-raised p-6 shadow-hard-md">
      <p className="mb-4 font-mono text-sm text-content-secondary">billing-api 3f9c2e1 is ready</p>
      <Button variant="primary" onClick={() => console.log('deploy')}>
        DEPLOY
      </Button>
    </div>
  );
}`}
      />
    </Article>
  );
}
