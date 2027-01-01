/**
 * A review report, the document a comparison tool emits for a pull request. Copy it, replace
 * the data with your own comparison, render it:
 *
 *   ds-report review.tsx --theme slate,sketch
 *
 * The report below is a real comparison to start from, trimmed: Parquet.SourceGenerator's derived
 * outputs against their merge base. Replace it field by field — the shape is `ReviewReportData`,
 * and `parseUnifiedDiff` turns `git diff` output into the hunks each file needs.
 *
 * Every part is static-safe: the files fold as `<details>` and the index links are anchors, so
 * the output needs no script and opens straight from a CI artifact.
 *
 * This file is shipped as a reference and is not imported by the package.
 */

import { StatusMark, parseUnifiedDiff } from '@umbound/design-system';
import { ReviewReportPage, type ReviewReportData } from '@umbound/design-system-report';

const report: ReviewReportData = {
  title: 'Parquet.SourceGenerator review',
  subtitle: 'Derived outputs for the FieldId and AdjustedToUtc change, compared with the merge base.',
  meta: [
    { label: 'Document', value: 'Delta · candidate vs merge-base' },
    { label: 'Comparator', value: 'text.normalized@1 · complexity.v1' },
    { label: 'Delta', value: 'changed' },
    { label: 'Policy', value: 'none applied' },
  ],
  outcome: 'none',
  verdict: 'Delta only. No Assessment was supplied, so nothing below is a pass or a fail.',
  verdictContext: 'Run the policy step to get an outcome. The comparison stays the same either way.',
  provenance: [
    { label: 'Subject', value: 'Parquet.SourceGenerator', note: 'candidate · pull request head' },
    { label: 'Baseline role', value: 'merge-base', note: 'what did this change?' },
    { label: 'Baseline commit', value: '216f6fc28cec75077f5b8fa90cd3d7055e81db7b' },
    { label: 'Trust', value: <StatusMark vocabulary="trust" status="candidate" />, note: 'no promotion record, so it cannot gate' },
  ],
  figures: [
    { label: 'Derived files', value: '7', note: '+77 −50 lines' },
    { label: 'Source files', value: '10', note: '+242 −7 lines' },
    { label: 'Members added', value: '30', note: '6 removed · 29 changed' },
  ],
  measurements: [
    {
      caption: 'Hand-written code · complexity.v1',
      identityLabel: 'Assembly',
      columns: [
        { label: 'Maintainability', direction: 'higher-is-better' },
        { label: 'Complexity', direction: 'lower-is-better' },
        { label: 'Executable lines' },
      ],
      rows: [
        { identity: '…Attributes', values: [{ before: 88, after: 88 }, { before: 194, after: 198 }, { before: 231, after: 233 }] },
        { identity: 'Parquet.SourceGenerator', values: [{ before: 76, after: 76 }, { before: 1328, after: 1346 }, { before: 4631, after: 4642 }] },
      ],
    },
  ],
  caveats: [
    {
      title: 'Methodology · call-graph coverage',
      body: 'Only 16% of call sites resolve in the main generator (681 of 4,147), so an edge that disappears is more likely a resolution miss than a removed call.',
    },
  ],
  files: [
    {
      title: 'Call graph',
      files: [
        {
          path: 'callgraph/Parquet.SourceGenerator.callgraph.txt',
          hunks: parseUnifiedDiff(`@@ -5,7 +5,7 @@
-# stats: nodes=311 edges=529 call-sites=4141 unresolved=3462
+# stats: nodes=313 edges=530 call-sites=4147 unresolved=3466
@@ -105,7 +105,6 @@
 E:CodeEmitter.EmitResolveSchemaField/(StringBuilder) | SchemaComponent.EmitResolveSchemaField/(StringBuilder,bool,bool)
-E:CodeEmitter.EmitSchema/(StringBuilder,TargetClassModel) | SchemaComponent.EmitSchema/(StringBuilder,TargetClassModel)
 E:CodeEmitter.EmitSchemaHelpers/(StringBuilder) | SchemaComponent.EmitStaticFields/(StringBuilder,TargetClassModel)
`),
        },
      ],
    },
  ],
};

export default function Review() {
  return <ReviewReportPage report={report} />;
}
