# AGENTS.md: the report generator

Renders a `.tsx` file to one self-contained HTML report, styled by `@umbound/design-system`, and to PDF with `--pdf`.
How to use it is in the [README](./README.md). How a page should look is in [`DESIGN.md`](../../DESIGN.md).

## Decisions

- **An agent that needs a report writes a `.tsx` file and never writes HTML.** Hand-written HTML is a new design each time.
  A report inherits the themes, the measured colours and the layout, and is less to write.
- **The dependency goes one way.** This package depends on the design system. Nothing there may import from here, stories
  and tests included.
- **It is built, packed and released as the design system is**, at the same version
  ([ADR 0022](../design-system/docs/adr/0022-what-the-package-ships.md)).
- **The design system is a peer, found from the report's own folder**, so an author renders with the version they
  installed.
- **Render first, then compile exactly the classes that are in the result.** The stylesheet is complete and minimal, with no
  scanning.
- **A report is typechecked and linted before it renders**, with the author's own TypeScript. esbuild removes types without
  reading them, so a wrong prop would otherwise print as `[object Object]`.
- **The same input gives the same bytes**, so two reports can be compared. A PDF carries a date and is not.
- **There is no client script.** `<details>`, through `ReportDetails`, is the one thing that opens. A dialog, a menu or a
  tooltip renders nothing, because its popup is mounted only in a browser.

## Working here

- Copy `src/templates/template.tsx` to start a report. `sample.tsx` is the full example and also the regression test, so a
  new report component is added to it.
- Build the packages first, with `pnpm build` at the root. Then `pnpm report <file.tsx>` renders from source.
- `ReviewReportPage` is this package's one component, and `src/templates/review.tsx` imports it by the package's name,
  as a consumer's report does. That reads `dist/`, so build again after changing it. Its test is the one `.test.tsx`,
  and runs in jsdom with the design system's set-up file.
- Give one command every file and theme you need. Compiling is the slow part, and it happens once.
- Use `--no-typecheck` while editing a report in this repository. `pnpm typecheck` covers it.
- `pnpm manifesto` prints `DESIGN.md` §1, and `pnpm compendium` prints every component. Both take `--pdf`. Set
  `DS_REPORT_CHROMIUM` where Playwright has no browser of its own.
- `pnpm verify:report-cli` installs the packed package into an empty project and runs it. It is the only check that sees
  what a consumer sees, so extend it when the published surface grows.

## The compendium

- **Plates are made from the stories.** A hand-written one exists only where no story does.
- **A new export fails the test until it is classified**, and a component needs a plate or a stated reason.
- **The print tests read which font drew each character**, through `pdfjs-dist`. A font that comes back without a name is an
  error. They skip without Chromium, so a local pass can mean they did not run.
- **Each plate declares its height**, and the print test checks it. After a change, set `height` to the measured
  millimetres, rounded up, plus one.
- **The HTML is what gets compared, not the PDF.** `pnpm compendium:diff <before> [<after>]` lists what looks different
  between two commits, releases or files. It compares pixels and not markup, because a changed token alters components
  whose markup is the same, and it has no threshold, so a small change of colour is found.
