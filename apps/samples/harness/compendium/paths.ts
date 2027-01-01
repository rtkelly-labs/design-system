/**
 * Canonical list of application paths per sample for the Samples Compendium.
 *
 * Every sample in `src/samples/registry.ts` is listed here in one place so
 * adding a new state is a single entry. Each path is driven deterministically
 * through semantic locators (no sleeps) and waits for visible DOM settlement.
 */

import type { Page } from 'playwright';

export type PathKind = 'default' | 'view' | 'overlay' | 'detail' | 'empty' | 'error';

export interface SamplePath {
  /** Stable slug unique within its sample (used in filenames and data attributes). */
  id: string;
  /** Short title shown in the plate header. */
  label: string;
  /** What this path exercises. */
  description: string;
  kind: PathKind;
  /**
   * Capture the viewport (`false`) or the full scrollable page (`true`).
   * Defaults to `false` so overlays, fixed app shells, and tall pages frame
   * cleanly on A4 plates without shrinking to microscopic scale.
   */
  fullPage?: boolean;
  /** Optional deterministic interaction to reach this path from the sample's default view. */
  drive?: (page: Page) => Promise<void>;
}

export interface SamplePathGroup {
  slug: string;
  paths: readonly SamplePath[];
}

/** Open an `AppShell`'s menu with its shortcut, which is the same with a dock or a corner, and choose a page. */
async function navigateShell(page: Page, itemLabel: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+K');
  await page.locator('[data-slot="app-shell-nav"]').getByRole('link', { name: itemLabel }).click();
}

/** Open the same front page with another title. */
async function tryTitle(page: Page, title: string): Promise<void> {
  const url = new URL(page.url());
  url.searchParams.set('title', title);
  await page.goto(url.href);
}

/** The desktop's windows are iframes, which the page's own load does not wait for when they are added after it. */
async function framesReady(page: Page): Promise<void> {
  for (const name of ['Console', 'Inbox', 'Editor']) {
    await page.frameLocator(`iframe[title="${name}"]`).locator('main').first().waitFor({ state: 'attached' });
  }
}

/** Opens the menu that stands in for the dock on a phone. False on a larger screen, and in a variant from before it did. */
async function openPhoneMenu(page: Page): Promise<boolean> {
  const menu = page.getByRole('button', { name: 'Desktop menu' });
  if (!(await menu.isVisible())) return false;
  await menu.click();
  await page.getByRole('region', { name: 'Open', exact: true }).waitFor({ state: 'visible' });
  return true;
}

/**
 * Scroll an element into view at the top of the viewport so a specific band of
 * a tall static page is framed cleanly.
 */
async function scrollToHeading(page: Page, name: string | RegExp): Promise<void> {
  const target = page.getByRole('heading', { name }).first();
  await target.waitFor({ state: 'visible' });
  await target.scrollIntoViewIfNeeded();
  await target.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
}

export const SAMPLE_PATHS: readonly SamplePathGroup[] = [
  {
    slug: 'kanban',
    paths: [
      {
        id: 'default',
        label: 'Default board',
        description: 'Four columns, seeded cards, WIP limit warning and progress bar.',
        kind: 'default',
      },
      {
        id: 'card-menu',
        label: 'Card actions menu',
        description: 'Overflow menu open on the first card showing edit, move radio group and delete.',
        kind: 'overlay',
        drive: async (page) => {
          await page.locator('button[aria-label^="Actions for "]').first().click();
          await page.getByRole('menu').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'card-editor',
        label: 'Card editor modal',
        description: 'Modal dialog open for editing an existing card.',
        kind: 'detail',
        drive: async (page) => {
          await page.locator('[data-card-focus]').first().click();
          await page.getByRole('dialog').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'card-editor-error',
        label: 'Card editor validation error',
        description: 'Card editor modal with empty title showing inline validation error and disabled Save.',
        kind: 'error',
        drive: async (page) => {
          await page.locator('[data-card-focus]').first().click();
          const dialog = page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          await dialog.getByLabel('Title').fill('');
          await dialog.getByText('A card needs a title').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'filtered-empty',
        label: 'Filtered empty state',
        description: 'Search filter matching no cards, showing hidden-by-filter messages and Clear filter button.',
        kind: 'empty',
        drive: async (page) => {
          await page.getByRole('searchbox', { name: 'Filter' }).fill('zzz-no-match');
          await page.getByRole('button', { name: 'Clear filter' }).waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'inbox',
    paths: [
      {
        id: 'default',
        label: 'Default inbox',
        description: 'All issues table, filter bar and idle reading pane.',
        kind: 'default',
      },
      {
        id: 'issue-detail',
        label: 'Issue reading pane',
        description: 'First issue open in the split reading pane (desktop) or Drawer (phone).',
        kind: 'detail',
        drive: async (page) => {
          await page.locator('tbody tr').first().click();
          await page.getByRole('tab', { name: 'Details' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'bulk-selection',
        label: 'Bulk selection & menu',
        description: 'Two rows selected, bulk action toolbar active with Status menu open.',
        kind: 'overlay',
        drive: async (page) => {
          await page.locator('tbody tr').nth(0).getByRole('checkbox').check({ force: true });
          await page.locator('tbody tr').nth(1).getByRole('checkbox').check({ force: true });
          const toolbar = page.getByRole('toolbar', { name: 'Bulk actions' });
          await toolbar.waitFor({ state: 'visible' });
          await toolbar.getByRole('button', { name: 'Status' }).click();
          await page.getByRole('menu').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'filtered-empty',
        label: 'Filtered empty state',
        description: 'Search filter yielding no matching issues, showing EmptyState with reset action.',
        kind: 'empty',
        drive: async (page) => {
          await page.locator('#inbox-search').fill('zzz-no-match');
          await page.getByText('No matching issues').waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'settings',
    paths: [
      {
        id: 'default',
        label: 'General settings',
        description: 'Repository general form, visibility radios and the quiet line about large repositories.',
        kind: 'default',
      },
      {
        id: 'validation-error',
        label: 'Validation error summary',
        description: 'Dirty form submitted with invalid name and website, showing ErrorSummary and SaveBar.',
        kind: 'error',
        drive: async (page) => {
          await page.getByLabel('Repository name').fill('');
          await page.getByLabel('Website (optional)').fill('not-a-url');
          await page.getByRole('button', { name: 'Save changes' }).click();
          await page.getByText('Enter a repository name').first().waitFor({ state: 'visible' });
        },
      },
      {
        id: 'features',
        label: 'Features & merging',
        description: 'Switch rows for repository features and merge method checkboxes.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('tab', { name: 'Features & merging' }).click();
          await page.getByText('Pull request merging').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'api-keys',
        label: 'API keys & webhooks',
        description: 'Masked keys as rows that stack on a phone, reveal/copy/roll actions and create-key form.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('tab', { name: 'Keys & webhooks' }).click();
          await page.getByRole('heading', { name: 'API keys' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'danger-confirm',
        label: 'Danger zone confirmation',
        description: 'Destructive delete repository AlertDialog requiring repo name confirmation.',
        kind: 'overlay',
        drive: async (page) => {
          await page.getByRole('tab', { name: 'Danger zone' }).click();
          await page.getByRole('button', { name: 'Delete' }).click();
          await page.getByRole('alertdialog').waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'configuration',
    paths: [
      {
        id: 'default',
        label: 'Deployment configuration',
        description: 'Lines to read, usual answers on a field, paired fields and variable rows.',
        kind: 'default',
      },
      {
        id: 'editing',
        label: 'A line open',
        description: 'The build command open in place, with its usual answers under the field.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('button', { name: /Build command/ }).click();
          await page.getByRole('group', { name: 'Build command: usual answers' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'validation-error',
        label: 'Validation error summary',
        description: 'Memory out of range and the fewest instances above the most, with the ErrorSummary and SaveBar.',
        kind: 'error',
        drive: async (page) => {
          await page.getByLabel('Memory, MB', { exact: true }).fill('64');
          await page.getByLabel('Fewest instances').fill('20');
          await page.getByRole('button', { name: 'Save changes' }).click();
          await page.getByText('Set memory between 128 and 8192 MB').first().waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'calendar',
    paths: [
      {
        id: 'default',
        label: 'Week view',
        description: 'Default week time grid, mini month navigator and calendar filters.',
        kind: 'default',
      },
      {
        id: 'month',
        label: 'Month view',
        description: 'Monthly grid with spanning all-day bars and overflow indicators.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('tab', { name: 'Month' }).click();
          await page.locator('[role="region"][aria-label="Calendar"]').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'agenda',
        label: 'Agenda view',
        description: 'Chronological agenda list grouped by day.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('tab', { name: 'Agenda' }).click();
          await page.locator('[role="region"][aria-label="Calendar"] section').first().waitFor({ state: 'visible' });
        },
      },
      {
        id: 'event-popover',
        label: 'Event detail popover',
        description: 'Event detail popover open with schedule metadata and actions menu trigger.',
        kind: 'overlay',
        drive: async (page) => {
          // Agenda rows are always visible at both 1280px and 390px without horizontal scroll.
          await page.getByRole('tab', { name: 'Agenda' }).click();
          const firstEvent = page.locator('[role="region"][aria-label="Calendar"] section button').first();
          await firstEvent.waitFor({ state: 'visible' });
          await firstEvent.click();
          await page.getByRole('dialog').waitFor({ state: 'visible' });
        },
      },
      {
        id: 'create-modal-error',
        label: 'Create event validation error',
        description: 'New event modal submitted empty showing inline field error.',
        kind: 'error',
        drive: async (page) => {
          await page.getByRole('button', { name: 'Create' }).click();
          const dialog = page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          await dialog.getByRole('button', { name: 'Save' }).click();
          await dialog.getByText('Give the event a title.').waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'editor',
    paths: [
      {
        id: 'default',
        label: 'A problem on its line',
        description: 'paginate.ts open beside the file tree, with a type error underlined and said at the end of its line, and the problems panel under it.',
        kind: 'default',
      },
      {
        id: 'ready',
        label: 'Ready to commit',
        description: 'The problem fixed from the panel, the tests run again in the terminal, and the changes with their commit message.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('tabpanel', { name: /Problems/ }).getByRole('button', { name: 'Change to length' }).click();
          await page.getByRole('button', { name: 'Run tests' }).click();
          await page.getByRole('tabpanel', { name: 'Terminal' }).getByText('3 passed').waitFor({ state: 'visible' });
          await page.getByRole('navigation', { name: 'Editor' }).getByRole('button', { name: /^Changes/ }).click();
          await page.getByRole('button', { name: 'Commit', exact: true }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'changes',
        label: 'What changed',
        description: 'The same file with the lines it lost put back in their places.',
        kind: 'detail',
        drive: async (page) => {
          await page.getByRole('button', { name: /^Show changes/ }).click();
          await page.getByRole('region', { name: /^What changed in/ }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'test-results',
        label: 'Test results',
        description: 'The test file, with each result marked beside its test, and the terminal.',
        kind: 'error',
        drive: async (page) => {
          await page.getByRole('tab', { name: /paginate\.test\.ts/ }).click();
          await page.getByRole('tab', { name: 'Terminal' }).click();
          await page.getByRole('tabpanel', { name: 'Terminal' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'search',
        label: 'Search',
        description: 'The project searched from the bar, with matches marked in the open file.',
        kind: 'overlay',
        drive: async (page) => {
          await page.getByRole('combobox', { name: 'Search the project' }).fill('cursor');
          await page.getByRole('listbox', { name: 'Found in the project' }).waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'desktop',
    paths: [
      {
        id: 'default',
        label: 'Three windows',
        description: 'The console, the inbox and the editor open over each other, with the editor in front.',
        kind: 'default',
        drive: framesReady,
      },
      {
        id: 'raised',
        label: 'Another in front',
        description: 'The inbox brought to the front from the dock, or on a phone from its menu.',
        kind: 'view',
        drive: async (page) => {
          await framesReady(page);
          const windows = (await openPhoneMenu(page))
            ? page.getByRole('region', { name: 'Open', exact: true })
            : page.getByRole('navigation', { name: 'Dock' }).or(page.getByRole('navigation', { name: 'Open windows' }));
          await windows.getByRole('button', { name: /^Inbox/ }).click();
        },
      },
      {
        id: 'empty',
        label: 'No windows',
        description: 'Every window minimised, leaving the apps.',
        kind: 'empty',
        drive: async (page) => {
          await page.keyboard.press('Alt+d');
          await page.getByRole('region', { name: 'Editor' }).waitFor({ state: 'hidden' });
        },
      },
      {
        id: 'overview',
        label: 'Every window at once',
        description: 'The open windows made small and set side by side, each with its name, or on a phone the menu.',
        kind: 'view',
        drive: async (page) => {
          await framesReady(page);
          if (await openPhoneMenu(page)) return;
          await page.getByRole('button', { name: 'Show all windows' }).click();
          await page.getByRole('list', { name: 'All windows' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'notifications',
        label: 'Notifications',
        description: 'What the apps have said, with the theme and the weight under it.',
        kind: 'overlay',
        drive: async (page) => {
          await framesReady(page);
          await page.getByRole('button', { name: /^Notifications/ }).click();
          await page.getByRole('dialog', { name: 'Notifications' }).waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'display',
    paths: [
      {
        id: 'default',
        label: 'Nothing changed',
        description: 'Every setting at its standard, beside a sample for the ones that change how things read.',
        kind: 'default',
      },
      {
        id: 'changed',
        label: 'Larger text and high contrast',
        description: 'Two settings chosen, so each group can go back to standard by itself.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('radio', { name: 'Larger' }).click();
          await page.getByRole('radio', { name: 'High' }).click();
        },
      },
    ],
  },
  {
    slug: 'colours',
    paths: [
      {
        id: 'default',
        label: 'A token of the system',
        description: 'A colour that is a token already, with the nearest one for each job and how it reads on each ground.',
        kind: 'default',
      },
      {
        id: 'unreadable',
        label: 'Not a colour yet',
        description: 'Half a colour typed: the field says so, and the answers stay with the last one.',
        kind: 'error',
        drive: async (page) => {
          await page.getByRole('textbox', { name: 'Colour', exact: true }).fill('#1f');
          await page.getByText('Enter hex or rgb()').waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'landing-page',
    paths: [
      {
        id: 'default',
        label: 'Hero & features',
        description: 'Top fold with hero, CTA buttons and feature grid.',
        kind: 'default',
      },
      {
        id: 'pricing',
        label: 'Deploy log & pricing',
        description: 'Lower fold showing terminal deploy preview and three pricing tiers.',
        kind: 'view',
        drive: async (page) => {
          const pricing = page.getByText('Pro engine').first();
          await pricing.waitFor({ state: 'visible' });
          await pricing.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        },
      },
    ],
  },
  {
    slug: 'landing-verdict',
    paths: [
      {
        id: 'default',
        label: 'The verdict',
        description: 'The first screen is the new download, with what was added filled in, and the number crosses into it.',
        kind: 'default',
      },
      {
        id: 'what-grew',
        label: 'What grew',
        description: 'The number explained, file by file.',
        kind: 'view',
        drive: async (page) => {
          const title = page.getByRole('heading', { name: /^One new file/ });
          await title.waitFor({ state: 'visible' });
          await title.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        },
      },
    ],
  },
  {
    slug: 'docs-home',
    paths: [
      {
        id: 'default',
        label: 'Three places',
        description: 'Three links in a grid of squares, which grow towards the nearest link and wear its accent.',
        kind: 'default',
      },
      {
        id: 'pointed',
        label: 'A place pointed at',
        description: 'The squares round Components have spread, and the rest have shrunk.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('navigation', { name: 'Places' }).getByRole('link', { name: 'Components' }).focus();
        },
      },
      {
        id: 'components',
        label: 'Finding a component',
        description: 'The component index narrowed to what was typed.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('searchbox', { name: 'Find a component' }).fill('nav');
          await scrollToHeading(page, 'Components');
        },
      },
    ],
  },
  {
    slug: 'three-sides',
    paths: [
      {
        id: 'default',
        label: 'The cube',
        description: 'One cube, cropped by the page. Each face is a link, and carries a component from the package.',
        kind: 'default',
      },
      {
        id: 'face',
        label: 'A face pointed at',
        description: 'The panel on the left face has lifted.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('navigation', { name: 'Places' }).getByRole('link', { name: 'Components' }).focus();
        },
      },
      {
        id: 'components',
        label: 'Components',
        description: 'Six controls that work where they stand.',
        kind: 'view',
        drive: async (page) => scrollToHeading(page, 'Components'),
      },
    ],
  },
  {
    slug: 'spiral',
    paths: [
      {
        id: 'default',
        label: 'The spiral',
        description: 'Three arms, one for each accent, that run off the page.',
        kind: 'default',
      },
      {
        id: 'ways',
        label: 'The ways in',
        description: 'Three links under the picture, each in the colour of one arm.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('navigation', { name: 'Ways in' }).evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
        },
      },
    ],
  },
  {
    slug: 'ridgeline',
    paths: [
      {
        id: 'default',
        label: 'The landscape',
        description: 'The title cut out of the sky, standing behind the nearest hills.',
        kind: 'default',
      },
      {
        id: 'focus',
        label: 'The button in focus',
        description: 'The focus ring on an accent at full strength.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('main').getByRole('link', { name: 'Get started' }).focus();
          // The ring eases in with the rest of the button.
          await page.waitForTimeout(300);
        },
      },
    ],
  },
  {
    slug: 'peaks',
    paths: [
      {
        id: 'default',
        label: 'The landscape',
        description: 'A sun behind mountains that keep clear of the title.',
        kind: 'default',
      },
      {
        id: 'another',
        label: 'Another seed',
        description: 'The next number draws another range, another sun and another light.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('button', { name: 'Draw another' }).click();
        },
      },
    ],
  },
  {
    slug: 'eclipse',
    paths: [
      {
        id: 'default',
        label: 'The eclipse',
        description: 'A disc with its light broad on one side and a sliver on the other.',
        kind: 'default',
      },
      {
        id: 'long-title',
        label: 'A longer title',
        description: 'The same picture with three words in it.',
        kind: 'view',
        drive: async (page) => tryTitle(page, 'Parquet Source Generator'),
      },
    ],
  },
  {
    slug: 'horizon',
    paths: [
      {
        id: 'default',
        label: 'The ring',
        description: 'The title inside the ring, on the horizon.',
        kind: 'default',
      },
      {
        id: 'long-title',
        label: 'A longer title',
        description: 'The same picture with three words in it.',
        kind: 'view',
        drive: async (page) => tryTitle(page, 'Parquet Source Generator'),
      },
    ],
  },
  {
    slug: 'still-water',
    paths: [
      {
        id: 'default',
        label: 'The reflection',
        description: 'The title at the edge of the water, and again under it.',
        kind: 'default',
      },
      {
        id: 'long-title',
        label: 'A longer title',
        description: 'The same picture with three words in it.',
        kind: 'view',
        drive: async (page) => tryTitle(page, 'Parquet Source Generator'),
      },
    ],
  },
  {
    slug: 'moonrise',
    paths: [
      {
        id: 'default',
        label: 'The ring',
        description: 'A ring behind the title, whose letters keep clear of it.',
        kind: 'default',
      },
      {
        id: 'long-title',
        label: 'A longer title',
        description: 'The same picture with three words in it.',
        kind: 'view',
        drive: async (page) => tryTitle(page, 'Parquet Source Generator'),
      },
    ],
  },
  {
    slug: 'lines',
    paths: [
      {
        id: 'default',
        label: 'The sunset',
        description: 'A sun, its sky and its water, all in level lines that stop short of the words.',
        kind: 'default',
      },
      {
        id: 'long-title',
        label: 'A longer title',
        description: 'The same picture with three words in it.',
        kind: 'view',
        drive: async (page) => tryTitle(page, 'Parquet Source Generator'),
      },
    ],
  },
  {
    slug: 'observability',
    paths: [
      {
        id: 'default',
        label: 'Overview dashboard',
        description: 'Stat cards, latency and throughput charts, heatmap and alerts summary.',
        kind: 'default',
      },
      {
        id: 'logs',
        label: 'Filtered logs',
        description: 'Logs view with active service=payments FilterBar and LogViewer.',
        kind: 'view',
        drive: async (page) => {
          await navigateShell(page, 'Logs');
          await page.getByRole('region', { name: 'Checkout log lines' }).or(page.getByLabel('Filter logs')).first().waitFor({ state: 'visible' });
        },
      },
      {
        id: 'traces',
        label: 'Trace waterfall',
        description: 'Traces view with failing traces list and TraceViewer waterfall.',
        kind: 'detail',
        drive: async (page) => {
          await navigateShell(page, 'Traces');
          await page.getByRole('heading', { name: 'Failing traces' }).waitFor({ state: 'visible' });
        },
      },
      {
        id: 'alerts',
        label: 'Active alerts',
        description: 'Alerts view with firing and recent incident alerts.',
        kind: 'error',
        drive: async (page) => {
          await navigateShell(page, 'Alerts');
          await page.getByRole('main', { name: 'Alerts' }).waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'review-report',
    paths: [
      {
        id: 'default',
        label: 'Verdict & drift',
        description: 'Report header, VerdictBand, ProvenanceStrip, figures and measured drift tables.',
        kind: 'default',
      },
      {
        id: 'diffs',
        label: 'Changed files & diffs',
        description: 'ChangeIndex and expanded line-level DiffView.',
        kind: 'detail',
        drive: async (page) => {
          await scrollToHeading(page, /Changed files/i);
        },
      },
    ],
  },
  {
    slug: 'pull-request',
    paths: [
      {
        id: 'default',
        label: 'PR header & conversation',
        description: 'Merge status, checks/review tallies, VerdictBand, conversation and reviewers sidebar.',
        kind: 'default',
      },
      {
        id: 'checks-and-diffs',
        label: 'Checks & file diffs',
        description: 'Checks list and changed file diffs with pinned inline review comments.',
        kind: 'detail',
        drive: async (page) => {
          await page.locator('#checks').scrollIntoViewIfNeeded();
          await page.locator('#checks').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        },
      },
    ],
  },
  {
    slug: 'blog',
    paths: [
      { id: 'default', label: 'Front page', description: 'The name on its horizon, the latest post and the list of earlier ones.', kind: 'default', fullPage: true },
      {
        id: 'earlier',
        label: 'Earlier posts',
        description: 'Scrolled to the list, with nothing passing under the menu control.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('heading', { name: 'Contrast is a gate, not a guideline' }).scrollIntoViewIfNeeded();
        },
      },
    ],
  },
  {
    slug: 'blog-post',
    paths: [
      { id: 'default', label: 'Post', description: 'A whole article from its MDX file: summary, table, figures, tabbed code, a terminal, a diff and the way on.', kind: 'default', fullPage: true },
      {
        id: 'reading',
        label: 'Reading',
        description: 'Part way down, with the contents marking the section being read.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('heading', { name: 'What it cost' }).scrollIntoViewIfNeeded();
        },
      },
    ],
  },
  {
    slug: 'blog-note',
    paths: [
      { id: 'default', label: 'Short post', description: 'The post page with a two minute article: one block of code, one note and no contents.', kind: 'default', fullPage: true },
      {
        id: 'end',
        label: 'The way on',
        description: 'Scrolled to the end: the topic, and the longer post this one follows.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('link', { name: /Capitals are a statement or a stamp/ }).scrollIntoViewIfNeeded();
        },
      },
    ],
  },
  {
    slug: 'code',
    paths: [
      { id: 'default', label: 'Every language', description: 'Fourteen short files under one set of code colours, with the key above them.', kind: 'default', fullPage: true },
      {
        id: 'data',
        label: 'Data and settings',
        description: 'JSON, YAML, SQL and a shell script: strings and numbers with little else.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('heading', { name: 'Data and settings' }).evaluate((node) => node.scrollIntoView());
        },
      },
      {
        id: 'markup',
        label: 'Markup, style and changes',
        description: 'HTML, CSS and a diff, where green is a string and an added line.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('heading', { name: 'Markup, style and changes' }).evaluate((node) => node.scrollIntoView());
        },
      },
    ],
  },
  {
    slug: 'backgrounds',
    paths: [
      {
        id: 'default',
        label: 'Behind text',
        description: 'A background at the strength a page reads on, with its family below.',
        kind: 'default',
      },
      {
        id: 'art',
        label: 'Full strength',
        description: 'An isometric background as a picture, with its words on a panel.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('radio', { name: 'Isometric' }).click();
          await page.getByRole('button', { name: 'Iso Terrain' }).click();
          await page.getByRole('radio', { name: 'Full strength' }).click();
          await page.getByRole('heading', { name: 'Iso Terrain' }).waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'sandbox',
    paths: [
      {
        id: 'default',
        label: 'Pages',
        description: 'The first pages the sandbox draws, by the rules.',
        kind: 'default',
      },
      {
        id: 'one',
        label: 'One drawing',
        description: 'One drawing in a window of its own, with what was drawn beside it and its code below.',
        kind: 'detail',
        drive: async (page) => {
          await page.getByRole('button', { name: 'Open drawing 2', exact: true }).click();
          await page.frameLocator('iframe[title="Drawing 2"]').locator('html[data-found]').waitFor({ state: 'attached' });
        },
      },
      {
        id: 'component',
        label: 'One component',
        description: 'Every value of two of a component\'s props, against each other.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('radio', { name: 'One component' }).click();
          await page.getByRole('table').waitFor({ state: 'visible' });
        },
      },
    ],
  },
  {
    slug: 'experiments',
    paths: [
      { id: 'default', label: 'The index', description: 'A card for each experiment, with its status and how many parts it holds.', kind: 'default', fullPage: true },
      {
        id: 'last',
        label: 'The last card',
        description: 'The end of the list, at the top of the window.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('heading', { level: 3 }).last().evaluate((node) => node.scrollIntoView());
        },
      },
    ],
  },
  {
    slug: 'design-sandbox',
    paths: [
      { id: 'default', label: 'Components', description: 'Cards, callouts, a form and a table on the level chosen above them.', kind: 'default', fullPage: true },
      {
        id: 'slides',
        label: 'Presentation deck',
        description: 'A deck of slides in the same page.',
        kind: 'view',
        drive: async (page) => {
          await page.getByRole('button', { name: 'Presentation deck' }).click();
        },
      },
      {
        id: 'post',
        label: 'Editorial blog',
        description: 'A whole post, with a summary, code and a note.',
        kind: 'view',
        fullPage: true,
        drive: async (page) => {
          await page.getByRole('button', { name: 'Editorial blog' }).click();
        },
      },
    ],
  },
  {
    slug: 'atomic-ladder',
    paths: [
      {
        id: 'default',
        label: 'atomic-ladder',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
  {
    slug: 'card-palette',
    paths: [
      {
        id: 'default',
        label: 'card-palette',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
  {
    slug: 'card-type',
    paths: [
      {
        id: 'default',
        label: 'card-type',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
  {
    slug: 'card-components',
    paths: [
      {
        id: 'default',
        label: 'card-components',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
  {
    slug: 'card-levels',
    paths: [
      {
        id: 'default',
        label: 'card-levels',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
  {
    slug: 'card-status',
    paths: [
      {
        id: 'default',
        label: 'card-status',
        description: 'The whole page as it loads: a static page with no interactive states.',
        kind: 'default',
        fullPage: true,
      },
    ],
  },
];

export function pathsForSample(slug: string): readonly SamplePath[] {
  const found = SAMPLE_PATHS.find((g) => g.slug === slug);
  if (!found) throw new Error(`No compendium paths registered for sample "${slug}" in harness/compendium/paths.ts`);
  return found.paths;
}

export function totalPathCount(groups: readonly SamplePathGroup[] = SAMPLE_PATHS): number {
  return groups.reduce((sum, g) => sum + g.paths.length, 0);
}
