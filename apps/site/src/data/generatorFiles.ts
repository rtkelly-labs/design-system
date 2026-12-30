import type { DependencyGraph } from '@rtkelly-labs/design-system';

/**
 * The files of a real C# source generator, `rtkelly-labs/Parquet.SourceGenerator` at commit 348590d:
 * 35 files in 8 namespaces, and which file names a type that another declares. The number after a
 * name is how many types, where it is more than one. The same data as the package's story, which the
 * site cannot import (AGENTS.md rule 1).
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
