import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pipeline } from '../components/Pipeline';
import type { PipelineItem, PipelineStep } from '../lib/pipeline';

const meta: Meta<typeof Pipeline> = {
  title: 'Components/Data/Pipeline',
  component: Pipeline,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Work moving through stages, and where it has stopped. The line is worked out from the states: solid as far as the work has got, broken from a blocked stage onwards, dotted where nothing has been reached. A stage can have steps inside it, and the line can fork into branches that join again. Neither goes deeper than that; for more, put another pipeline in a stage or a step. At compact density each stage is one line, and the rest is in a preview.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof Pipeline>;

const RELEASE: PipelineItem[] = [
  { id: 'merge', title: 'Merged to main', state: 'done' },
  {
    id: 'checks',
    branches: [
      { id: 'code', title: 'Code', stages: [{ id: 'lint', title: 'Lint', state: 'done' }, { id: 'unit', title: 'Unit tests', state: 'done' }] },
      { id: 'pictures', title: 'Pictures', stages: [{ id: 'render', title: 'Render', state: 'done' }, { id: 'compare', title: 'Compare', state: 'done', content: 'Nothing looks different.' }] },
      { id: 'package', title: 'Package', stages: [{ id: 'pack', title: 'Build', state: 'done' }] },
    ],
  },
  {
    id: 'check',
    title: 'The train checks whether to leave',
    state: 'done',
    steps: [
      { id: 'idle', title: 'Nothing is deploying', state: 'done' },
      { id: 'green', title: 'Checks on main have passed', state: 'done', detail: '14 checks' },
      { id: 'behind', title: 'The site is behind main', state: 'done', detail: '27 commits' },
    ],
  },
  { id: 'move', title: 'The production branch moves up to main', state: 'done' },
  { id: 'build', title: 'The host builds production', state: 'blocked', content: 'Cancelled: the daily limit of 100 deployments is used up.' },
  { id: 'live', title: 'The live site updates', state: 'waiting' },
];

/** A release that has stopped. It forks for its checks, looks at three things before it leaves, and is blocked at the build: solid to there, broken after. */
export const Default: Story = { args: { label: 'Release train', stages: RELEASE } };

/** The line forks where work runs at the same time, and joins when every branch is done. One branch is blocked here, so nothing gets past the join. */
export const Fork: Story = {
  args: {
    label: 'Checks',
    stages: [
      { id: 'install', title: 'Install', state: 'done' },
      {
        id: 'checks',
        branches: [
          { id: 'lint', title: 'Code', stages: [{ id: 'l1', title: 'Lint', state: 'done' }, { id: 'l2', title: 'Unit tests', state: 'done' }] },
          { id: 'visual', title: 'Pictures', stages: [{ id: 'v1', title: 'Render', state: 'done' }, { id: 'v2', title: 'Compare', state: 'blocked', content: 'Two stories differ.' }] },
          { id: 'package', title: 'Package', stages: [{ id: 'p1', title: 'Build', state: 'running' }] },
        ],
      },
      { id: 'publish', title: 'Publish', state: 'waiting' },
    ],
  },
};

const step = (index: number, state: PipelineStep['state'], detail?: string): PipelineStep => ({ id: `s${index}`, title: `Shard ${index}`, state, detail });

/** Past `stepLimit`, steps fold. A running or blocked one never does, wherever it is in the list. */
export const ManySteps: Story = {
  args: {
    label: 'Test run',
    stages: [
      { id: 'build', title: 'Build', state: 'done' },
      {
        id: 'test',
        title: 'Test',
        state: 'blocked',
        steps: [...Array.from({ length: 9 }, (_, i) => step(i + 1, 'done', `${40 + i}s`)), step(10, 'blocked', '61s'), step(11, 'running'), step(12, 'waiting')],
      },
      { id: 'report', title: 'Report', state: 'waiting' },
    ],
  },
};

/** Three branches is the most that sit side by side. A fourth, or a narrow container, lists them one under another. */
export const ManyBranches: Story = {
  args: {
    label: 'Regions',
    stages: [
      { id: 'image', title: 'Build the image', state: 'done' },
      {
        id: 'regions',
        branches: ['Ireland', 'Frankfurt', 'Virginia', 'Sydney'].map((region, i) => ({
          id: region,
          title: region,
          stages: [{ id: `${region}-deploy`, title: 'Deploy', state: i < 2 ? 'done' : i === 2 ? 'running' : 'waiting' }],
        })),
      },
      { id: 'announce', title: 'Announce', state: 'waiting' },
    ],
  },
};

/** The same fork in a 320px column. */
export const Narrow: Story = {
  ...Fork,
  decorators: [(Story) => <div style={{ width: 320 }}>{Story()}</div>],
};

/** Everything finished: one solid line, with nothing else asking to be read. */
export const Finished: Story = {
  args: { label: 'Order', stages: ['Ordered', 'Packed', 'Sent', 'Delivered'].map((title) => ({ id: title, title, state: 'done' })) },
};

/** One line a stage. A title with a dotted underline has more to say: hover it, tap it, or press Enter on it. */
export const Compact: Story = {
  args: { label: 'Release train', density: 'compact', stages: RELEASE },
};

/** Left to right, where there is room. The first branch keeps the trunk's level and the others drop below it. */
export const Horizontal: Story = { args: { ...Fork.args, orientation: 'horizontal' } };

/** Seven stops is the most that lie down, and a stage drawn with its steps counts as two. At compact density each keeps to its title, and the rest is in a preview. */
export const HorizontalCompact: Story = { args: { ...Compact.args, orientation: 'horizontal' } };

/** Left out on purpose: a dash and the word, and the line runs past. A skipped branch does not hold up the join. */
export const Skipped: Story = {
  args: {
    label: 'Checks',
    stages: [
      { id: 'install', title: 'Install', state: 'done' },
      { id: 'pictures', title: 'Compare pictures', state: 'skipped', content: 'Nothing that draws has changed.' },
      {
        id: 'checks',
        branches: [
          { id: 'code', title: 'Code', stages: [{ id: 'unit', title: 'Unit tests', state: 'done', steps: [{ id: 'fast', title: 'Fast', state: 'done' }, { id: 'slow', title: 'Slow', state: 'skipped' }] }] },
          { id: 'docs', title: 'Docs', stages: [{ id: 'links', title: 'Check links', state: 'skipped' }] },
        ],
      },
      { id: 'publish', title: 'Publish', state: 'running' },
    ],
  },
};

/** The same props in a 320px column: without the room, it stands up again. */
export const HorizontalNarrow: Story = { ...Narrow, args: { ...Fork.args, orientation: 'horizontal' } };

const RUN: PipelineItem[] = [
  { id: 'install', title: 'Install', state: 'done', detail: '38s' },
  {
    id: 'jobs',
    branches: [
      {
        id: 'linux',
        title: 'Linux',
        stages: [
          {
            id: 'linux-test',
            title: 'Test',
            state: 'blocked',
            detail: '4m 12s',
            steps: [
              { id: 'unit', title: 'Unit', state: 'done', detail: '51s' },
              { id: 'browser', title: 'Browser', state: 'blocked', detail: '3m 21s', content: 'The date picker did not close on Escape.' },
              { id: 'upload', title: 'Upload', state: 'waiting' },
            ],
          },
        ],
      },
      {
        id: 'windows',
        title: 'Windows',
        stages: [
          {
            id: 'windows-test',
            title: 'Test',
            state: 'running',
            detail: '5m 02s',
            steps: [
              { id: 'unit', title: 'Unit', state: 'done', detail: '1m 40s', content: 'One test was slow and passed on its second try.' },
              { id: 'browser', title: 'Browser', state: 'running' },
              { id: 'upload', title: 'Upload', state: 'waiting' },
            ],
          },
        ],
      },
    ],
  },
  { id: 'publish', title: 'Publish', state: 'waiting' },
];

/** The most one pipeline says: a fork, steps inside its stages, a figure on each, and why a step stopped. A blocked step is open already; another with something to say opens when pressed. */
export const Detail: Story = { args: { label: 'Test run', stages: RUN } };

/** The same run from left to right. */
export const DetailHorizontal: Story = { args: { ...Detail.args, orientation: 'horizontal' } };

/** Deeper than that is another pipeline, put in a stage's content. */
export const Nested: Story = {
  args: {
    label: 'Release',
    stages: [
      { id: 'approve', title: 'Approved', state: 'done', detail: '09:14' },
      {
        id: 'regions',
        title: 'Roll out',
        state: 'running',
        detail: '1 of 3 regions',
        content: (
          <Pipeline
            label="Regions"
            density="compact"
            orientation="horizontal"
            stages={[
              { id: 'ireland', title: 'Ireland', state: 'done', content: 'No errors in ten minutes.' },
              { id: 'virginia', title: 'Virginia', state: 'running', steps: [{ id: 'shift', title: 'Move a tenth of the traffic', state: 'done' }, { id: 'watch', title: 'Watch for ten minutes', state: 'running' }] },
              { id: 'sydney', title: 'Sydney', state: 'waiting' },
            ]}
          />
        ),
      },
      { id: 'announce', title: 'Announce', state: 'waiting' },
    ],
  },
};
