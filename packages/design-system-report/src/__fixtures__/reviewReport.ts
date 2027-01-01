/**
 * A review report for the tests of `ReviewReportPage`: one real comparison, trimmed.
 *
 * Parquet.SourceGenerator's derived outputs for one pull request, compared with its merge base
 * 216f6fc: complexity metrics, duplication clusters and the call graph. The figures are the
 * ones that comparison reported.
 */

import { createElement } from 'react';
import { StatusMark, parseUnifiedDiff, type DiffHunk } from '@umbound/design-system';
import type { ReviewReportData } from '../ReviewReportPage';

const SAMPLE_BASELINE_COMMIT = '216f6fc28cec75077f5b8fa90cd3d7055e81db7b';

const SAMPLE_DUPLICATION_HUNKS: DiffHunk[] = parseUnifiedDiff(`@@ -5,7 +5,7 @@
 # Method ids are RELATIVE-PATH:Type.Method. No line numbers: a refactor that
 # moves code without changing overlap must not change this report.
 # Emitted/generated code is out of scope by design.
-# totals: clusters=63 duplicated-tokens=8418
+# totals: clusters=63 duplicated-tokens=8398
 K | span=173 copies=2 | ParquetLegacyIncrementalGenerator.Initialize | ParquetIncrementalGenerator.Initialize
 K | span=147 copies=2 | CodeEmitter.EmitPropertyAssignments | CodeEmitter.EmitPropertyAssignmentsIndexed
@@ -28,7 +28,6 @@ K | span=70 copies=2
 K | span=69 copies=2 | CodeEmitter.EmitReadBufferSequentialArrayAsync | CodeEmitter.EmitReadStreamAsync
 K | span=67 copies=2 | VectorizedColumnTransforms.Widen | VectorizedColumnTransforms.Widen
-K | span=67 copies=2 | SchemaComponent.EmitSchema | CompoundSchema.EmitSchema
 K | span=63 copies=2 | VectorizedColumnTransforms.MultiplyScale | VectorizedColumnTransforms.MultiplyScale
@@ -39,6 +38,7 @@ K | span=60 copies=2
 K | span=58 copies=2 | VectorizedColumnTransforms.MultiplyScale | VectorizedColumnTransforms.Widen
+K | span=57 copies=2 | SchemaComponent.EmitSchema | CompoundSchema.EmitSchema
 K | span=55 copies=2 | VectorizedColumnTransforms.ConvertEpochMicrosecondsToTicks | VectorizedColumnTransforms.Narrow
`);

const SAMPLE_METRICS_HUNKS: DiffHunk[] = parseUnifiedDiff(`@@ -5,7 +5,7 @@
 # MI maintainability index 0-100 (higher is better), CC cyclomatic complexity,
 # CL class coupling, DIT depth of inheritance, SLOC source lines, ELOC executable lines.
 # Ordinal-sorted, so two reports diff cleanly.
-A:Parquet.SourceGenerator | MI=76 CC=1328 CL=155 DIT=1 SLOC=13950 ELOC=4631
+A:Parquet.SourceGenerator | MI=76 CC=1346 CL=155 DIT=1 SLOC=14021 ELOC=4642
@@ -200,11 +200,12 @@
 M:SchemaComponent.EmitResolveSchemaField(StringBuilder, bool, bool) | MI=31 CC=2 CL=1 SLOC=196 ELOC=115
-M:SchemaComponent.EmitSchema(StringBuilder, TargetClassModel) | MI=62 CC=3 CL=4 SLOC=23 ELOC=9
+M:SchemaComponent.EmitSchema(StringBuilder, TargetClassModel, bool) | MI=60 CC=3 CL=4 SLOC=27 ELOC=10
 M:SchemaComponent.EmitStaticFields(StringBuilder, TargetClassModel) | MI=81 CC=2 CL=4 SLOC=12 ELOC=2
-M:SchemaComponent.GetFieldCreationExpression(PropertyModel) | MI=73 CC=5 CL=4 SLOC=46 ELOC=2
+M:SchemaComponent.GetFieldConstructorExpression(PropertyModel) | MI=72 CC=8 CL=4 SLOC=55 ELOC=2
+M:SchemaComponent.GetFieldCreationExpression(PropertyModel, bool) | MI=78 CC=3 CL=2 SLOC=15 ELOC=2
 M:SchemaComponent.PathText(string, bool) | MI=95 CC=2 CL=0 SLOC=9 ELOC=1
@@ -427,8 +432,9 @@
-M:TargetParser.ReadColumnOptions(ISymbol) | MI=47 CC=21 CL=7 SLOC=75 ELOC=21
+M:TargetParser.ReadColumnOptions(ISymbol) | MI=45 CC=24 CL=8 SLOC=78 ELOC=23
+M:TargetParser.ReadTimestampAdjustedToUtc(ISymbol) | MI=69 CC=5 CL=5 SLOC=22 ELOC=5
 M:TargetParser.ReadTimestampUnit(ISymbol) | MI=74 CC=4 CL=4 SLOC=18 ELOC=4
`);

const SAMPLE_CALLGRAPH_HUNKS: DiffHunk[] = parseUnifiedDiff(`@@ -5,7 +5,7 @@
-# stats: nodes=311 edges=529 call-sites=4141 unresolved=3462
+# stats: nodes=313 edges=530 call-sites=4147 unresolved=3466
@@ -105,7 +105,6 @@
 E:CodeEmitter.EmitResolveSchemaField/(StringBuilder) | SchemaComponent.EmitResolveSchemaField/(StringBuilder,bool,bool)
-E:CodeEmitter.EmitSchema/(StringBuilder,TargetClassModel) | SchemaComponent.EmitSchema/(StringBuilder,TargetClassModel)
 E:CodeEmitter.EmitSchemaHelpers/(StringBuilder) | SchemaComponent.EmitStaticFields/(StringBuilder,TargetClassModel)
`);

const lower = 'lower-is-better' as const;
const higher = 'higher-is-better' as const;

export const DEFAULT_REVIEW_REPORT: ReviewReportData = {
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
    { label: 'Baseline commit', value: SAMPLE_BASELINE_COMMIT },
    { label: 'Source store', value: 'CI artifact', note: 'derived-baseline-216f6fc · run 39335334212' },
    { label: 'Trust', value: createElement(StatusMark, { vocabulary: 'trust', status: 'candidate' }), note: 'no promotion record, so it cannot gate' },
    { label: 'Manifest digest', value: createElement(StatusMark, { vocabulary: 'evidence', status: 'unavailable', label: 'not recorded' }) },
  ],
  figures: [
    { label: 'Derived files', value: '7', note: '+77 −50 lines' },
    { label: 'Source files', value: '10', note: '+242 −7 lines' },
    { label: 'Members added', value: '30', note: '6 removed · 29 changed' },
    { label: 'Test methods', value: '+4', note: 'counted by [Fact] and [Theory]' },
  ],
  measurements: [
    {
      caption: 'Hand-written code · complexity.v1',
      identityLabel: 'Assembly',
      columns: [
        { label: 'Maintainability', direction: higher },
        { label: 'Complexity', direction: lower },
        { label: 'Coupling', direction: lower },
        { label: 'Executable lines' },
      ],
      rows: [
        { identity: '…Attributes', values: [{ before: 88, after: 88 }, { before: 194, after: 198 }, { before: 33, after: 33 }, { before: 231, after: 233 }] },
        { identity: '…Legacy', values: [{ before: 79, after: 79 }, { before: 650, after: 668 }, { before: 132, after: 132 }, { before: 1936, after: 1947 }] },
        { identity: 'Parquet.SourceGenerator', values: [{ before: 76, after: 76 }, { before: 1328, after: 1346 }, { before: 155, after: 155 }, { before: 4631, after: 4642 }] },
      ],
    },
    {
      caption: 'Duplication and call graph',
      identityLabel: 'Measure',
      columns: [{ label: 'Value' }],
      rows: [
        { identity: 'Duplicated tokens', values: [{ before: 8418, after: 8398, direction: lower }] },
        { identity: 'Call-graph nodes', values: [{ before: 311, after: 313 }] },
        { identity: 'Call-graph edges', values: [{ before: 529, after: 530 }] },
      ],
    },
  ],
  records: {
    caption: 'Methods by stable id · complexity.v1',
    identityLabel: 'Member',
    columns: [
      { label: 'CC', direction: lower },
      { label: 'SLOC' },
    ],
    rows: [
      { identity: 'SchemaComponent.EmitSchema(StringBuilder, TargetClassModel, bool)', change: 'changed', values: [{ before: 3, after: 3 }, { before: 23, after: 27 }] },
      { identity: 'SchemaComponent.GetFieldCreationExpression(PropertyModel, bool)', change: 'changed', values: [{ before: 5, after: 3 }, { before: 46, after: 15 }] },
      { identity: 'SchemaComponent.GetFieldConstructorExpression(PropertyModel)', change: 'added', values: [{ after: 8 }, { after: 55 }] },
      { identity: 'TargetParser.ReadColumnOptions(ISymbol)', change: 'changed', values: [{ before: 21, after: 24 }, { before: 75, after: 78 }] },
      { identity: 'TargetParser.ReadTimestampAdjustedToUtc(ISymbol)', change: 'added', values: [{ after: 5 }, { after: 22 }] },
    ],
  },
  caveats: [
    {
      title: 'Methodology · call-graph coverage',
      body: 'Only 16% of call sites resolve in the main generator (681 of 4,147). An edge that disappears, such as CodeEmitter.EmitSchema → SchemaComponent.EmitSchema after EmitSchema gained a bool parameter, is more likely a resolution miss than a removed call.',
    },
  ],
  files: [
    { title: 'Duplication', files: [{ path: 'metrics/duplication.txt', hunks: SAMPLE_DUPLICATION_HUNKS }] },
    { title: 'Hand-written code metrics', files: [{ path: 'metrics/Parquet.SourceGenerator.metrics.txt', hunks: SAMPLE_METRICS_HUNKS }] },
    { title: 'Call graph', files: [{ path: 'callgraph/Parquet.SourceGenerator.callgraph.txt', hunks: SAMPLE_CALLGRAPH_HUNKS }] },
  ],
};
