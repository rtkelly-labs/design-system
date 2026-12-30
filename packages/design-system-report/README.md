# @rtkelly-labs/design-system-report

Render a `.tsx` file to **one self-contained `.html` file**, styled by
[`@rtkelly-labs/design-system`](https://github.com/rtkelly-labs/design-system). There is nothing to build and nothing to
serve.

```bash
pnpm add -D @rtkelly-labs/design-system @rtkelly-labs/design-system-report esbuild tailwindcss
npx ds-report audit.tsx                          # audit.html
npx ds-report audit.tsx --theme slate,sketch     # one file for each theme
npx ds-report audit.tsx --pdf                    # and on paper
npx ds-report --help
```

```tsx
// audit.tsx: all it needs is a default export
import { NoteBlock, ReportDocument, ReportSection, StatCard } from '@rtkelly-labs/design-system';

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
`renderReports()` do the same from code.

MIT © Ryan Kelly
