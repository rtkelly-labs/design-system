# @umbound/design-system-report

Render a `.tsx` file to **one self-contained `.html` file**, styled by
[`@umbound/design-system`](https://github.com/umbound/design-system). There is nothing to build and nothing to
serve.

```bash
pnpm add -D @umbound/design-system @umbound/design-system-report esbuild tailwindcss
npx ds-report audit.tsx                          # audit.html
npx ds-report audit.tsx --theme slate,sketch     # one file for each theme
npx ds-report audit.tsx --pdf                    # and on paper
npx ds-report --help
```

```tsx
// audit.tsx: all it needs is a default export
import { NoteBlock, ReportDocument, ReportSection, StatCard } from '@umbound/design-system';

export default function Report() {
  return (
    <ReportDocument title="Dependency audit" subtitle="Three packages are held back.">
      <ReportSection title="Summary">
        <StatCard title="Outdated" value={3} accent="warning" />
        <NoteBlock>Update `tsup` first.</NoteBlock>
      </ReportSection>
    </ReportDocument>
  );
}
```

Before it renders, a report is **typechecked** with your own TypeScript and **linted** against the design system's rules. A
colour written by hand is an error. A value that changes between runs, or a handler that can never run, is a warning. Use
`--strict` in CI to make warnings fail.

The same input gives the same HTML, so you can compare two reports. There is no client script, so only `ReportDetails`
opens and closes. Do your fetching first and pass the data in.

`typescript`, `@tailwindcss/typography` and `playwright` are optional: without them there is no typecheck, no prose styling
and no `--pdf`, and the command says so.

Start from `dist/templates/template.tsx`. `dist/templates/sample.tsx` is a full example. `renderReport()` and
`renderReports()` do the same from code. The package is ES modules only, and has the same version as
`@umbound/design-system`: install the two at one version.

## The review report page

`ReviewReportPage` is the document a comparison tool emits for a pull request: the verdict, its provenance, the figures,
measured drift with its direction, records by identity, then every changed file as a line diff. It takes one object,
`ReviewReportData`, and is drawn from the design system's review parts. `dist/templates/review.tsx` is one to copy:

```tsx
import { ReviewReportPage, type ReviewReportData } from '@umbound/design-system-report';

const report: ReviewReportData = {
  title: 'Parquet.SourceGenerator review',
  outcome: 'none',
  verdict: 'Delta only.',
  provenance: [{ label: 'Baseline role', value: 'merge-base' }],
  files: [],
};

export default function Review() {
  return <ReviewReportPage report={report} />;
}
```

It has no client script, so `ds-report` renders it as it is. An app can draw the same page from the same data. There, add
one line to the stylesheet that imports the design system, so that Tailwind reads this package's classes too:

```css
@import "@umbound/design-system/styles.css";
@import "@umbound/design-system-report/styles.css";
```

A report rendered by `ds-report` does not need the line: its CSS is compiled from its own markup.

In a browser bundle the package is `ReviewReportPage` and nothing else. The generator needs Node.

MIT © Ryan Kelly
