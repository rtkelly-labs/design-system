import type { CodeExcerpt, CodeReference, CodeSymbol } from '../lib/code';

/**
 * Lines of `rtkelly-labs/Parquet.SourceGenerator` (MIT) at commit 348590d, the C# source generator
 * whose files `dependencyFixtures.ts` draws. `tokens` is what a highlighter would give.
 */
export const LEAF_COLUMNS_PATH = 'Emitter/Compound/LeafColumns.cs';
export const COMPOUND_BUFFERS_PATH = 'Emitter/Compound/CompoundBuffers.cs';

export const sourceUrl = (path: string) => `https://github.com/rtkelly-labs/Parquet.SourceGenerator/blob/348590d/src/Parquet.SourceGenerator/${path}`;

/** The one line that makes `LeafColumns` use `CompoundBuffers`, and what is above it. */
export const packedTypeLines: CodeExcerpt = {
  from: 80,
  text: [
    '    public string ListMemberName { get; set; } = "";',
    '',
    '    /// <summary>List members: whether the C# member is an array (lanes materialize via ToArray).</summary>',
    '    public bool ListMemberIsArray { get; set; }',
    '',
    '    /// <summary>Packed buffer / WriteAllPartsAsync generic argument for this leaf.</summary>',
    '    public string PackedType => CompoundBuffers.GetPackedType(Leaf);',
  ].join('\n'),
  tokens: [
    [{ text: '    ' }, { text: 'public string ', role: 'keyword' }, { text: 'ListMemberName ' }, { text: '{ ', role: 'punctuation' }, { text: 'get', role: 'keyword' }, { text: '; ', role: 'punctuation' }, { text: 'set', role: 'keyword' }, { text: '; } = ', role: 'punctuation' }, { text: '""', role: 'string' }, { text: ';', role: 'punctuation' }],
    [],
    [{ text: '    ' }, { text: '/// <summary>List members: whether the C# member is an array (lanes materialize via ToArray).</summary>', role: 'comment' }],
    [{ text: '    ' }, { text: 'public bool ', role: 'keyword' }, { text: 'ListMemberIsArray ' }, { text: '{ ', role: 'punctuation' }, { text: 'get', role: 'keyword' }, { text: '; ', role: 'punctuation' }, { text: 'set', role: 'keyword' }, { text: '; }', role: 'punctuation' }],
    [],
    [{ text: '    ' }, { text: '/// <summary>Packed buffer / WriteAllPartsAsync generic argument for this leaf.</summary>', role: 'comment' }],
    [{ text: '    ' }, { text: 'public string ', role: 'keyword' }, { text: 'PackedType ' }, { text: '=> ', role: 'punctuation' }, { text: 'CompoundBuffers', role: 'type' }, { text: '.', role: 'punctuation' }, { text: 'GetPackedType', role: 'function' }, { text: '(', role: 'punctuation' }, { text: 'Leaf' }, { text: ');', role: 'punctuation' }],
  ],
};

/** `CompoundBuffers` walking the leaf columns. */
export const rentalLines: CodeExcerpt = {
  from: 31,
  text: [
    '    public static void EmitWriteRentals(',
    '        IndentedWriter writer,',
    '        TargetClassModel model,',
    '        string sizeExpr,',
    '        string varPrefix = "buffer_"',
    '    )',
    '    {',
    '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)',
    '        {',
    '            int i = col.Slot;',
  ].join('\n'),
  tokens: [
    [{ text: '    ' }, { text: 'public static void ', role: 'keyword' }, { text: 'EmitWriteRentals', role: 'function' }, { text: '(', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'IndentedWriter ', role: 'type' }, { text: 'writer' }, { text: ',', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'TargetClassModel ', role: 'type' }, { text: 'model' }, { text: ',', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'string ', role: 'keyword' }, { text: 'sizeExpr' }, { text: ',', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'string ', role: 'keyword' }, { text: 'varPrefix ' }, { text: '= ', role: 'punctuation' }, { text: '"buffer_"', role: 'string' }],
    [{ text: '    ' }, { text: ')', role: 'punctuation' }],
    [{ text: '    ' }, { text: '{', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'foreach ', role: 'keyword' }, { text: '(', role: 'punctuation' }, { text: 'LeafColumn ', role: 'type' }, { text: 'col ' }, { text: 'in ', role: 'keyword' }, { text: 'EmissionPlan', role: 'type' }, { text: '.', role: 'punctuation' }, { text: 'For', role: 'function' }, { text: '(', role: 'punctuation' }, { text: 'model' }, { text: ').', role: 'punctuation' }, { text: 'Columns' }, { text: ')', role: 'punctuation' }],
    [{ text: '        ' }, { text: '{', role: 'punctuation' }],
    [{ text: '            ' }, { text: 'int ', role: 'keyword' }, { text: 'i ' }, { text: '= ', role: 'punctuation' }, { text: 'col' }, { text: '.', role: 'punctuation' }, { text: 'Slot' }, { text: ';', role: 'punctuation' }],
  ],
};

/** A second method of the same file, further down. */
export const returnLines: CodeExcerpt = {
  from: 98,
  text: [
    '        );',
    '',
    '    public static void EmitSingleWriteReturn(',
    '        IndentedWriter writer,',
    '        LeafColumn col,',
    '        string varPrefix = "buffer_"',
    '    )',
  ].join('\n'),
  tokens: [
    [{ text: '        ' }, { text: ');', role: 'punctuation' }],
    [],
    [{ text: '    ' }, { text: 'public static void ', role: 'keyword' }, { text: 'EmitSingleWriteReturn', role: 'function' }, { text: '(', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'IndentedWriter ', role: 'type' }, { text: 'writer' }, { text: ',', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'LeafColumn ', role: 'type' }, { text: 'col' }, { text: ',', role: 'punctuation' }],
    [{ text: '        ' }, { text: 'string ', role: 'keyword' }, { text: 'varPrefix ' }, { text: '= ', role: 'punctuation' }, { text: '"buffer_"', role: 'string' }],
    [{ text: '    ' }, { text: ')', role: 'punctuation' }],
  ],
};

/** Every use of `LeafColumn` in four of the eight files that use it. */
export const leafColumnUses: CodeReference[] = [
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 38, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 102, text: '        LeafColumn col,', columns: [8, 18] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 134, text: '        LeafColumn col,', columns: [8, 18] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 155, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 199, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 248, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/ColumnHelpersComponent.cs', line: 55, text: '    private static bool IsPackedString(LeafColumn col) =>', columns: [39, 49] },
  { path: 'Emitter/ColumnHelpersComponent.cs', line: 59, text: '    private static bool IsFlatNullable(LeafColumn col) =>', columns: [39, 49] },
  { path: 'Emitter/ColumnHelpersComponent.cs', line: 62, text: '    private static bool AnyNullable(LeafColumn[] columns, NullableReadShape shape) =>', columns: [36, 46] },
  { path: 'Emitter/ColumnHelpersComponent.cs', line: 82, text: '        LeafColumn[] columns = EmissionPlan.For(model).Columns;', columns: [8, 18] },
  { path: 'Emitter/ReadBudget.cs', line: 23, text: '        foreach (LeafColumn col in plan.Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundSchema.cs', line: 78, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
];

/** Every place `LeafColumns` uses `CompoundBuffers`. There is one. */
export const leafColumnsUseBuffers: CodeReference[] = [
  { path: 'Emitter/Compound/LeafColumns.cs', line: 86, text: '    public string PackedType => CompoundBuffers.GetPackedType(Leaf);', columns: [32, 47] },
];

/** Every place `CompoundBuffers` uses a type that `LeafColumns` declares. */
export const buffersUseLeafColumns: CodeReference[] = [
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 38, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 38, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [35, 47] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 102, text: '        LeafColumn col,', columns: [8, 18] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 134, text: '        LeafColumn col,', columns: [8, 18] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 155, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 155, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [35, 47] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 199, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 199, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [35, 47] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 248, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [17, 27] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', line: 248, text: '        foreach (LeafColumn col in EmissionPlan.For(model).Columns)', columns: [35, 47] },
];

/** The class that every use in this file is of. */
export const leafColumn: CodeSymbol = {
  name: 'LeafColumn',
  kind: 'class',
  container: 'Emitter.Compound',
  signature: 'internal sealed class LeafColumn',
  summary: 'One leaf column of the flattened emission plan.',
  path: LEAF_COLUMNS_PATH,
  line: 24,
  href: `${sourceUrl(LEAF_COLUMNS_PATH)}#L24`,
  uses: { count: 98, files: 8 },
};

/** Every line that uses `LeafColumn`, and how long each file is. A line that uses it twice is there twice. */
export const leafColumnPlaces: { path: string; lines: number; at: number[] }[] = [
  { path: 'Emitter/Compound/CompoundMapping.cs', lines: 872, at: [63, 76, 103, 141, 207, 260, 285, 359, 359, 364, 385, 385, 385, 388, 388, 402, 402, 419, 420, 439, 439, 441, 463, 463, 473, 526, 527, 541, 547, 576, 584, 690, 700, 720, 727, 742, 754, 794, 815] },
  { path: 'Emitter/CodeEmitter.cs', lines: 2397, at: [406, 446, 555, 562, 584, 689, 720, 953, 954, 1206, 1246, 1351, 1384, 1575, 1607, 1871, 1914, 1984, 2016, 2078, 2149] },
  { path: 'Emitter/Columnar/BatchReadComponent.cs', lines: 579, at: [40, 43, 46, 54, 88, 126, 127, 172, 185, 217, 399, 486, 525, 532] },
  { path: 'Emitter/RowGroupPruningComponent.cs', lines: 423, at: [48, 50, 52, 101, 257, 281, 292, 324, 349, 374, 387, 410] },
  { path: 'Emitter/Compound/CompoundBuffers.cs', lines: 289, at: [38, 102, 134, 155, 199, 248] },
  { path: 'Emitter/ColumnHelpersComponent.cs', lines: 503, at: [55, 59, 62, 82] },
  { path: 'Emitter/Compound/CompoundSchema.cs', lines: 85, at: [78] },
  { path: 'Emitter/ReadBudget.cs', lines: 44, at: [23] },
];
