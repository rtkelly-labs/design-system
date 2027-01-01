import type { Meta, StoryObj } from '@storybook/react-vite';
import { DeltaValue } from '../components/review/DeltaValue';
import { Sparkline } from '../components/Sparkline';
import { ThemeProvider } from '../components/ThemeProvider';

const meta: Meta<typeof Sparkline> = {
  title: 'Components/Data/Sparkline',
  component: Sparkline,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

/** A rising series with its area filled, at the size of a table cell. */
export const PrimaryTrend: Story = {
  args: {
    data: [12, 19, 14, 25, 22, 30, 28, 42],
    width: 140,
    height: 36,
    accent: 'primary',
    showArea: true,
  },
};

/** A spike that recovers. The danger accent is the caller’s: the line does not judge its data. */
export const DangerLatencySpike: Story = {
  args: {
    data: [15, 14, 16, 18, 55, 62, 20, 18],
    width: 140,
    height: 36,
    accent: 'danger',
    showArea: true,
  },
};

/** A steady climb in the success accent. */
export const SuccessRecovery: Story = {
  args: {
    data: [5, 8, 12, 18, 24, 35, 48, 60],
    width: 140,
    height: 36,
    accent: 'success',
    showArea: true,
  },
};

/** The newest value against the one it is judged against: a dashed baseline, and a mark on the last point. */
export const AgainstABaseline: Story = {
  args: {
    data: [208, 212, 209, 215, 211, 218, 224, 231],
    baseline: 210,
    marker: true,
    width: 140,
    height: 36,
    ariaLabel: 'Bundle size in kB, last 8 builds, against a baseline of 210',
  },
};

/** The chart draws no text. `DeltaValue` beside it says how far the newest value is from the baseline. */
export const BesideItsDelta: Story = {
  render: () => (
    <dl className="m-0 grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-6 gap-y-3 max-sm:grid-cols-1 type-note text-content-primary">
      {[
        { name: 'Bundle size', unit: 'kB', baseline: 210, data: [208, 212, 209, 215, 211, 218, 224, 231] },
        { name: 'Build time', unit: 's', baseline: 94, data: [95, 93, 96, 92, 90, 88, 84, 81] },
        { name: 'Test count', unit: undefined, baseline: 3405, data: [3380, 3388, 3391, 3396, 3405, 3405, 3405, 3405] },
      ].map(({ name, unit, baseline, data }) => (
        <div key={name} className="contents">
          <dt>{name}</dt>
          <dd className="m-0">
            <Sparkline data={data} baseline={baseline} marker showArea={false} ariaLabel={`${name}, last ${data.length} builds`} />
          </dd>
          <dd className="m-0">
            <DeltaValue before={baseline} after={data[data.length - 1]} unit={unit} direction={unit ? 'lower-is-better' : undefined} />
          </dd>
        </div>
      ))}
    </dl>
  ),
};

/** A baseline outside the series stretches the scale to include it. A flat series, one point and no data still draw. */
export const BaselineEdgeCases: Story = {
  render: () => (
    <dl className="m-0 grid w-fit grid-cols-[auto_auto] items-center gap-x-6 gap-y-3 type-note text-content-primary">
      {[
        { name: 'Above the series', data: [12, 14, 13, 17, 16], baseline: 40 },
        { name: 'Below the series', data: [32, 34, 33, 37, 36], baseline: 10 },
        { name: 'Flat, on the baseline', data: [20, 20, 20, 20], baseline: 20 },
        { name: 'One point', data: [24], baseline: 20 },
        { name: 'No data', data: [], baseline: 20 },
      ].map(({ name, data, baseline }) => (
        <div key={name} className="contents">
          <dt>{name}</dt>
          <dd className="m-0">
            <Sparkline data={data} baseline={baseline} marker />
          </dd>
        </div>
      ))}
    </dl>
  ),
};

/** No points. It keeps its width and height, so a row does not jump when data arrives. */
export const Empty: Story = {
  args: {
    data: [],
    width: 140,
    height: 36,
  },
};

/** The same series on the light level. */
export const SketchTheme: Story = {
  render: (args) => (
    <ThemeProvider defaultLevel="sketch" scoped persist={false} followSystem={false}>
      <Sparkline {...args} />
    </ThemeProvider>
  ),
  args: {
    data: [12, 19, 14, 25, 22, 30, 28, 42],
    width: 140,
    height: 36,
    accent: 'primary',
    showArea: true,
  },
};
