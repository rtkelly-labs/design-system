import type { Meta, StoryObj } from '@storybook/react-vite';
import { DependencyLayers } from '../components/code/DependencyLayers';
import { generatorFiles } from './dependencyFixtures';

const meta: Meta<typeof DependencyLayers> = {
  title: 'Components/Code/DependencyLayers',
  component: DependencyLayers,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Layers in order, and only the links that break their rule. The links that are as they should be are a number on the way down. The ones that break the rule are drawn and named, which makes a list of work to do.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof DependencyLayers>;

/** Three namespaces of a source generator. One file in the middle uses three in the layer over it. */
export const Broken: Story = {
  args: { graph: generatorFiles, layers: ['Emitter', 'Emitter.Columnar', 'Emitter.Components'], noun: ['file', 'files'] },
};

const app = {
  groups: [{ id: 'pages', label: 'Pages' }, { id: 'features', label: 'Features' }, { id: 'domain', label: 'Domain' }, { id: 'data', label: 'Data' }],
  nodes: [
    { id: 'checkout', group: 'pages' }, { id: 'account', group: 'pages' },
    { id: 'cart', group: 'features' }, { id: 'orders', group: 'features' },
    { id: 'price', group: 'domain' }, { id: 'db', group: 'data' }, { id: 'cache', group: 'data' },
  ],
  edges: [
    { from: 'checkout', to: 'cart' }, { from: 'account', to: 'orders' }, { from: 'cart', to: 'price' }, { from: 'orders', to: 'price' },
    { from: 'price', to: 'db' }, { from: 'account', to: 'db' }, { from: 'orders', to: 'cache' }, { from: 'cache', to: 'price', inferred: true },
  ],
};

/** A stricter rule, where a layer uses only the one right under it. One link that breaks it is not confirmed. */
export const NextLayerOnly: Story = { args: { graph: app, rule: 'next', onLinkSelect: () => {} }, globals: { level: 'sketch' } };

/** The rule holds. */
export const Holds: Story = { args: { graph: { ...app, edges: app.edges.slice(0, 5) }, noun: ['module', 'modules'] } };
