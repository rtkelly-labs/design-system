import type { DependencyGraph } from '../lib/dependencyGraph';

/**
 * The files of a real C# source generator, `rtkelly-labs/Parquet.SourceGenerator` at commit 348590d:
 * 35 files in 8 namespaces, and which file names a type that another declares. The number after a
 * name is how many types, where it is more than one.
 */
const FILES: Record<string, readonly string[]> = {
  'Root': ['ParquetIncrementalGenerator'],
  'Parser': ['CompoundKinds', 'ParquetApiLevel', 'TargetParser'],
  'Diagnostics': ['DiagnosticDescriptors'],
  'Emitter': ['ArrowBridgeEmitter', 'CodeEmitter', 'ColumnHelpersComponent', 'ReadBudget', 'ReadBuilderComponent', 'RowGroupPruningComponent'],
  'Emitter.Columnar': ['BatchReadComponent', 'ColumnarBatchComponent'],
  'Emitter.Compound': ['CompoundBuffers', 'CompoundMapping', 'CompoundSchema', 'LeafColumns'],
  'Emitter.Components': ['AllocationBudgetComponent', 'ArrowMappingComponent', 'BatchValidationComponent', 'BufferPoolComponent', 'DecompressionGuardComponent', 'DictionaryPageComponent', 'EmittedText', 'IndentedWriter', 'PropertyMappingComponent', 'RowGroupLayoutComponent', 'SchemaComponent', 'StringDeduplicatorComponent'],
  'Models': ['DiagnosticInfo', 'EquatableArray', 'GeneratorConfiguration', 'PropertyModel', 'SortKeyEligibility', 'TargetClassModel'],
};

const USES: Record<string, readonly string[]> = {
  ParquetIncrementalGenerator: ['ArrowBridgeEmitter', 'CodeEmitter', 'CompoundKinds', 'DiagnosticInfo', 'GeneratorConfiguration', 'ParquetApiLevel', 'TargetClassModel', 'TargetParser 3'],
  TargetParser: ['CompoundKinds', 'DiagnosticDescriptors', 'DiagnosticInfo', 'EquatableArray', 'ParquetApiLevel', 'PropertyModel 3', 'SortKeyEligibility', 'TargetClassModel'],
  ArrowBridgeEmitter: ['ArrowMappingComponent 3', 'BufferPoolComponent', 'EmittedText', 'PropertyModel', 'TargetClassModel'],
  CodeEmitter: ['BatchReadComponent', 'BatchValidationComponent', 'BufferPoolComponent', 'ColumnHelpersComponent 2', 'ColumnarBatchComponent', 'CompoundBuffers', 'CompoundMapping', 'CompoundSchema', 'DecompressionGuardComponent', 'DictionaryPageComponent', 'EmittedText', 'GeneratorConfiguration', 'IndentedWriter', 'LeafColumns 2', 'PropertyMappingComponent', 'PropertyModel 3', 'ReadBudget', 'ReadBuilderComponent', 'RowGroupLayoutComponent', 'RowGroupPruningComponent', 'SchemaComponent', 'StringDeduplicatorComponent', 'TargetClassModel'],
  ColumnHelpersComponent: ['AllocationBudgetComponent', 'CompoundMapping', 'LeafColumns 2', 'PropertyMappingComponent', 'PropertyModel 2', 'RowGroupPruningComponent', 'TargetClassModel'],
  ReadBudget: ['AllocationBudgetComponent', 'LeafColumns 2', 'PropertyModel'],
  ReadBuilderComponent: ['ColumnarBatchComponent', 'EmittedText', 'RowGroupPruningComponent', 'TargetClassModel'],
  RowGroupPruningComponent: ['EmittedText', 'IndentedWriter', 'LeafColumns 2', 'PropertyModel 2', 'TargetClassModel'],
  BatchReadComponent: ['BufferPoolComponent', 'CodeEmitter', 'ColumnHelpersComponent', 'ColumnarBatchComponent 2', 'IndentedWriter', 'LeafColumns 2', 'PropertyModel', 'ReadBudget', 'StringDeduplicatorComponent', 'TargetClassModel'],
  ColumnarBatchComponent: ['BufferPoolComponent', 'EmittedText', 'LeafColumns', 'PropertyModel 2', 'TargetClassModel'],
  CompoundBuffers: ['BufferPoolComponent', 'IndentedWriter', 'LeafColumns 2', 'PropertyModel 2', 'TargetClassModel'],
  CompoundMapping: ['EmittedText', 'LeafColumns 3', 'PropertyMappingComponent', 'PropertyModel 2', 'TargetClassModel'],
  CompoundSchema: ['EmittedText', 'LeafColumns 2', 'PropertyModel 2', 'SchemaComponent', 'TargetClassModel'],
  LeafColumns: ['CompoundBuffers', 'EmittedText', 'PropertyModel 2', 'TargetClassModel'],
  AllocationBudgetComponent: ['EquatableArray', 'PropertyModel 2'],
  ArrowMappingComponent: ['EmittedText', 'PropertyModel 2', 'TargetClassModel'],
  BufferPoolComponent: ['IndentedWriter', 'PropertyModel 2', 'TargetClassModel'],
  PropertyMappingComponent: ['EmittedText', 'IndentedWriter', 'PropertyModel 2', 'TargetClassModel'],
  SchemaComponent: ['EmittedText', 'PropertyModel 2', 'TargetClassModel'],
  StringDeduplicatorComponent: ['PropertyModel', 'TargetClassModel'],
  DiagnosticInfo: ['EquatableArray'],
  GeneratorConfiguration: ['DiagnosticInfo'],
  PropertyModel: ['EquatableArray'],
  SortKeyEligibility: ['PropertyModel 2'],
  TargetClassModel: ['EquatableArray', 'PropertyModel'],
};

export const generatorFiles: DependencyGraph = {
  groups: Object.keys(FILES).map((id) => ({ id })),
  nodes: Object.entries(FILES).flatMap(([group, files]) => files.map((id) => ({ id, group }))),
  edges: Object.entries(USES).flatMap(([from, used]) =>
    used.map((entry) => {
      const [to, weight] = entry.split(' ');
      return { from, to: to!, weight: Number(weight ?? 1) };
    }),
  ),
};

/** How long each of those files is, and how many of the last 49 commits changed it. */
export const generatorFileSizes: readonly { id: string; lines: number; commits: number }[] = [
  { id: 'AllocationBudgetComponent', lines: 103, commits: 1 },
  { id: 'ArrowBridgeEmitter', lines: 1101, commits: 1 },
  { id: 'ArrowMappingComponent', lines: 327, commits: 0 },
  { id: 'BatchReadComponent', lines: 579, commits: 4 },
  { id: 'BatchValidationComponent', lines: 28, commits: 0 },
  { id: 'BufferPoolComponent', lines: 311, commits: 3 },
  { id: 'CodeEmitter', lines: 2397, commits: 11 },
  { id: 'ColumnHelpersComponent', lines: 503, commits: 6 },
  { id: 'ColumnarBatchComponent', lines: 1033, commits: 0 },
  { id: 'CompoundBuffers', lines: 289, commits: 2 },
  { id: 'CompoundKinds', lines: 32, commits: 0 },
  { id: 'CompoundMapping', lines: 872, commits: 1 },
  { id: 'CompoundSchema', lines: 85, commits: 2 },
  { id: 'DecompressionGuardComponent', lines: 18, commits: 1 },
  { id: 'DiagnosticDescriptors', lines: 331, commits: 2 },
  { id: 'DiagnosticInfo', lines: 81, commits: 0 },
  { id: 'DictionaryPageComponent', lines: 157, commits: 0 },
  { id: 'EmittedText', lines: 63, commits: 0 },
  { id: 'EquatableArray', lines: 106, commits: 0 },
  { id: 'GeneratorConfiguration', lines: 68, commits: 1 },
  { id: 'IndentedWriter', lines: 129, commits: 1 },
  { id: 'LeafColumns', lines: 419, commits: 1 },
  { id: 'ParquetApiLevel', lines: 24, commits: 0 },
  { id: 'ParquetIncrementalGenerator', lines: 166, commits: 1 },
  { id: 'PropertyMappingComponent', lines: 367, commits: 2 },
  { id: 'PropertyModel', lines: 146, commits: 2 },
  { id: 'ReadBudget', lines: 44, commits: 1 },
  { id: 'ReadBuilderComponent', lines: 379, commits: 2 },
  { id: 'RowGroupLayoutComponent', lines: 138, commits: 0 },
  { id: 'RowGroupPruningComponent', lines: 423, commits: 3 },
  { id: 'SchemaComponent', lines: 558, commits: 3 },
  { id: 'SortKeyEligibility', lines: 97, commits: 0 },
  { id: 'StringDeduplicatorComponent', lines: 182, commits: 1 },
  { id: 'TargetClassModel', lines: 21, commits: 0 },
  { id: 'TargetParser', lines: 2440, commits: 2 },
];
