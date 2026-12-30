// Reviewing a change: the verdict, its provenance, and what moved — measured, counted and
// drawn line by line. Every component here is static-safe, so a generated report can use any of
// them with no client script; colours are `delta` roles for change and `intent` roles only for
// a status, never the other way round.
export * from './vocabulary';
export * from './diff';
export * from './StatusMark';
export * from './VerdictBand';
export * from './ProvenanceStrip';
export * from './ComparisonPoint';
export * from './DeltaValue';
export * from './ChangeCount';
export * from './ChangeBar';
export * from './ChangeIndex';
export * from './DiffView';
export * from './KeyedDiff';
// Whole pages, with sample data to start from.
export * from './ReviewReportPage';
export * from './PullRequestPage';
export * from './samples';
