/**
 * `@umbound/design-system-report` — a TSX file in, one self-contained HTML report out.
 *
 * A separate package on purpose. This needs esbuild, Tailwind's compiler and a
 * TypeScript compiler to do its job; none of that belongs in the dependency
 * graph of an app that installs the design system for its components. The two
 * are released together at one version, and the report is rendered against the
 * copy of `@umbound/design-system` the report's own project installs.
 */

// The page a review report is: what `templates/review.tsx` renders, and what an app draws from the same data.
// It is all a browser gets of this package (`exports`, the `browser` condition): the rest needs Node.
export { ReviewReportPage } from './ReviewReportPage';
export type {
  ReviewColumn,
  ReviewFileGroup,
  ReviewMeasurementTable,
  ReviewRecordTable,
  ReviewReportData,
  ReviewReportPageProps,
  ReviewValue,
} from './ReviewReportPage';

export { renderReport, renderReports } from './render';
export type {
  ReportOptions,
  RenderReportOptions,
  RenderReportsOptions,
  RenderReportResult,
} from './render';
export { extractCandidates } from './candidates';
export { lintReport, formatProblems } from './lint';
export type { ReportProblem, Severity } from './lint';
export { buildReportCss, createReportCssCompiler } from './css';
export type { ReportCssOptions, ReportCssCompiler } from './css';
export { documentShell } from './shell';
export { typecheckReports, findChecker } from './typecheck';
export type { Checker, TypecheckResult } from './typecheck';
export type { DocumentShellOptions } from './shell';
