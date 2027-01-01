import { useState } from 'react';
import { DependencyCircle } from '../components/DependencyCircle';
import { Breadcrumbs } from '../components/docs/Breadcrumbs';
import { DependencyLayers } from '../components/code/DependencyLayers';
import { DependencyLink } from '../components/code/DependencyLink';
import { DependencyNeighbours } from '../components/code/DependencyNeighbours';
import { EmptyState } from '../components/EmptyState';
import { InlineAction } from '../components/InlineAction';
import { MetadataGrid } from '../components/MetadataGrid';
import { ScatterChart } from '../components/ScatterChart';
import { SegmentedControl } from '../components/SegmentedControl';
import { SplitPane } from '../components/SplitPane';
import { TreeView } from '../components/TreeView';
import { dependencyNeighbours } from '../lib/dependencyGraph';
import { generatorFiles, generatorFileSizes } from './dependencyFixtures';
import { linkLines } from './linkFixtures';

const DRAWINGS = [
  { value: 'neighbours', label: 'Neighbours' },
  { value: 'circle', label: 'Circle' },
  { value: 'layers', label: 'Layers' },
  { value: 'hotspots', label: 'Hotspots' },
] as const;
export type InspectorDrawing = (typeof DRAWINGS)[number]['value'];

interface Link {
  from: string;
  to: string;
}

const groupOf = (id: string) => generatorFiles.nodes.find((node) => node.id === id)?.group ?? '';
const files = (count: number) => `${count} ${count === 1 ? 'file' : 'files'}`;

const tree = (generatorFiles.groups ?? []).map((group) => ({
  id: `group:${group.id}`,
  label: group.label ?? group.id,
  children: generatorFiles.nodes.filter((node) => node.group === group.id).map((node) => ({ id: node.id, label: node.label ?? node.id })),
}));

/**
 * The parts for inspecting code on one screen, sharing one selected file and one selected link.
 * Each of them is controlled, so this holds the selection and nothing else has to be kept in step.
 */
export function CodeInspector({ defaultDrawing = 'neighbours', defaultFile = 'LeafColumns', defaultLink = null }: { defaultDrawing?: InspectorDrawing; defaultFile?: string; defaultLink?: Link | null }) {
  const [drawing, setDrawing] = useState<string>(defaultDrawing);
  const [file, setFile] = useState(defaultFile);
  const [link, setLink] = useState<Link | null>(defaultLink);
  const [open, setOpen] = useState<readonly string[]>([`group:${groupOf(defaultFile)}`]);

  const show = (id: string) => {
    setFile(id);
    setOpen((ids) => [...new Set([...ids, `group:${groupOf(id)}`])]);
    // A link stays while the file is at one end of it.
    setLink((current) => (current && (current.from === id || current.to === id) ? current : null));
  };
  const follow = (next: Link) => {
    if (next.from !== file && next.to !== file) show(next.from);
    setLink(next);
  };
  const choose = (id: string | null) => {
    if (id && generatorFiles.nodes.some((node) => node.id === id)) show(id);
  };

  const around = dependencyNeighbours(generatorFiles, file);
  const size = generatorFileSizes.find((entry) => entry.id === file);
  const circular = around?.uses.filter((neighbour) => neighbour.mutual) ?? [];
  const lines = link ? linkLines(link.from, link.to) : undefined;

  const drawn = {
    neighbours: <DependencyNeighbours graph={generatorFiles} centreId={file} onCentreChange={show} onLinkSelect={follow} />,
    circle: <DependencyCircle graph={generatorFiles} title="Files" selectedId={file} onSelectedChange={choose} onLinkSelect={follow} />,
    layers: <DependencyLayers graph={generatorFiles} noun={['file', 'files']} onLinkSelect={follow} />,
    hotspots: (
      <ScatterChart
        points={generatorFileSizes.map(({ id, lines: x, commits: y }) => ({ id, x, y }))}
        xLabel="Lines"
        yLabel="Commits"
        noun={['file', 'files']}
        named={['CodeEmitter', 'TargetParser']}
        selectedId={file}
        onSelectedChange={choose}
      />
    ),
  }[drawing];

  const evidence = !link ? (
    <EmptyState title="No link selected" headingLevel={2} description="Select a link in the drawing to read the lines that make it." />
  ) : lines ? (
    <DependencyLink from={link.from} to={link.to} references={lines} back={linkLines(link.to, link.from)} />
  ) : (
    <EmptyState title={`${link.from} uses ${link.to}`} headingLevel={2} description="This sample has the lines only for the links of LeafColumns." />
  );

  return (
    <main className="flex flex-col bg-surface-base text-content-primary lg:h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-edge-default p-4">
        <h1 className="sr-only">Code inspector</h1>
        <Breadcrumbs items={[{ label: 'Parquet.SourceGenerator' }, { label: groupOf(file) }, { label: file }]} />
        <SegmentedControl className="[&>*]:flex-wrap" label="Drawing" hideLabel choices={DRAWINGS} value={drawing} onValueChange={setDrawing} />
      </header>
      <SplitPane
        label="Files"
        className="min-h-0 flex-1"
        defaultSize={20}
        start={
          <div className="p-4">
            <TreeView label="Files" items={tree} selectedId={file} onSelectedChange={choose} expandedIds={open} onExpandedChange={setOpen} />
          </div>
        }
        end={
          <SplitPane
            label="Drawing and code"
            className="h-full"
            defaultSize={74}
            start={
              <SplitPane
                label="Drawing"
                orientation="vertical"
                className="h-160 lg:h-full"
                defaultSize={defaultDrawing === 'circle' ? 78 : 58}
                start={<div className="p-4">{drawn}</div>}
                end={<div className="p-4">{evidence}</div>}
              />
            }
            end={
              <section aria-label="Selected file" className="flex flex-col gap-4 p-4">
                <h2 className="m-0 type-data type-strong break-words">{file}</h2>
                <MetadataGrid
                  items={[
                    { label: 'Lines', value: size?.lines.toLocaleString('en') ?? 'Not known' },
                    { label: 'Commits, of the last 49', value: String(size?.commits ?? 'Not known') },
                    { label: 'Used by', value: files(around?.usedBy.length ?? 0) },
                    { label: 'Uses', value: files(around?.uses.length ?? 0) },
                  ]}
                />
                {circular.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <h3 className="m-0 type-label text-intent-danger">Circular use</h3>
                    <ul className="m-0 flex list-none flex-col gap-1 p-0 type-data">
                      {circular.map((neighbour) => (
                        <li key={neighbour.id}>
                          <InlineAction onClick={() => follow({ from: file, to: neighbour.id })}>{`With ${neighbour.label}`}</InlineAction>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            }
          />
        }
      />
    </main>
  );
}
