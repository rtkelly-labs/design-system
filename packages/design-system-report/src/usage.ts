/**
 * What `ds-report --help` prints. In a file of its own because `cli.ts` runs when it is imported, and
 * the compendium prints this text on its own sheet (reports/compendium.printing.tsx).
 */

import { THEME_LEVELS } from '@umbound/design-system';

export const USAGE = `ds-report — render a TSX report to one self-contained HTML file

  ds-report <report.tsx> [more.tsx ...] [options]

Options
  -o, --output <file>   Where to write. Single input and single level only.
                        Default: the input with an .html extension, suffixed
                        with the level when more than one is asked for.
  -t, --theme <levels>  Comma-separated rungs: ${THEME_LEVELS.join(' | ')}.
                        Default: sketch. Several levels cost one render, not two.
      --title <text>    Document <title>. Default: the input's filename.
      --pdf             Also emit <name>[.level].pdf beside each HTML, printing
                        the finished document through headless Chromium under
                        print media. Needs playwright as a devDependency and a
                        downloaded Chromium — it is an optional peer.
      --paper <size>    A4 (default) or Letter. Read with --pdf: the page's own
                        @page rule wins over the format when it declares one.
      --strict          Treat lint warnings and --pdf page overflow as errors.
                        Use this in CI.
      --no-lint         Skip the design system lint. For files you did not write.
      --no-typecheck    Skip the type check. It is on by default.
  -h, --help            This text.

The report is linted against this system's own rules and then typechecked with
your own TypeScript before it renders. See AGENTS.md.

The report must default-export a React component. Compose it from
@umbound/design-system — ReportDocument and ReportSection are the frame.
`;
