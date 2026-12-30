/**
 * One example of each component that is drawn on its own, with what it needs to
 * show and none of what can be chosen: those come from `props.ts`.
 */

import type { ComponentName } from './drawn.ts';
import type { Piece } from './draw.ts';

type Example = Omit<Piece, 'name'>;

const button = (label: string): Piece => ({ name: 'Button', props: {}, children: [label] });
const badge = (label: string): Piece => ({ name: 'Badge', props: {}, children: [label] });
const field = (label: string): Piece => ({ name: 'Input', props: { label, defaultValue: 'main' }, children: [] });

export const EXAMPLES: Partial<Record<ComponentName, Example>> = {
  Avatar: { props: { fallback: 'P', alt: 'Priya' }, children: [] },
  Badge: { props: {}, children: ['Ready'] },
  Button: { props: {}, children: ['Deploy'] },
  Card: { props: { title: 'web-main' }, children: ['Live in three regions.'] },
  Checkbox: { props: { label: 'Deploy each merge', defaultChecked: true }, children: [] },
  DeltaValue: { props: { before: 412, after: 371, unit: 'ms' }, children: [] },
  Divider: { props: {}, children: [] },
  Fieldset: { props: { legend: 'Build' }, children: [field('Branch')] },
  Inline: { props: {}, children: [field('Branch'), button('Deploy'), badge('Ready')] },
  Input: { props: { label: 'Branch', defaultValue: 'main', helperText: 'What is built' }, children: [] },
  NoteBlock: { props: {}, children: ['A deployment goes to Ireland first.'] },
  PageHeader: { props: { title: 'Deployments', subtitle: 'Three regions, one of them first.', actions: button('Deploy') }, children: [] },
  Progress: { props: { label: 'Rolling out', value: 64 }, children: [] },
  SegmentedControl: { props: { label: 'View', value: 'list', choices: [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }], onValueChange: { handler: 'setView' } }, children: [] },
  Select: { props: { label: 'Region', defaultValue: 'ireland', options: [{ value: 'ireland', label: 'Ireland' }, { value: 'virginia', label: 'Virginia' }] }, children: [] },
  SeverityBadge: { props: { severity: 'info' }, children: [] },
  Skeleton: { props: {}, children: [] },
  Sparkline: { props: { data: [12, 14, 13, 17, 19, 18, 22, 24, 23, 28], ariaLabel: 'Deployments, last ten days' }, children: [] },
  Stack: { props: {}, children: [field('Branch'), button('Deploy')] },
  StatCard: { props: { title: 'This week', value: '48', change: '+12%', subtitle: 'since last week' }, children: [] },
  Switch: { props: { label: 'Deploy each merge', defaultChecked: true }, children: [] },
  Table: {
    props: { label: 'Deployments' },
    children: [
      { name: 'TableHeader', props: {}, children: [{ name: 'TableRow', props: {}, children: ['Build', 'Status'].map((head) => ({ name: 'TableHead', props: {}, children: [head] })) }] },
      {
        name: 'TableBody',
        props: {},
        children: ['web-main', 'api-main'].map((name) => ({ name: 'TableRow', props: {}, children: [{ name: 'TableCell', props: {}, children: [name] }, { name: 'TableCell', props: {}, children: [badge('Ready')] }] })),
      },
    ],
  },
  Tabs: {
    props: { defaultValue: 'log' },
    children: [
      { name: 'TabsList', props: { label: 'Deployment' }, children: ['Log', 'Source'].map((label) => ({ name: 'TabsTab', props: { value: label.toLowerCase() }, children: [label] })) },
      { name: 'TabsPanel', props: { value: 'log' }, children: ['Built in 1 min 42 s.'] },
      { name: 'TabsPanel', props: { value: 'source' }, children: ['main at 9f31c2a'] },
    ],
  },
  Tag: { props: { text: 'canary' }, children: [] },
  TextArea: { props: { label: 'Why', defaultValue: 'The last one failed its health check.' }, children: [] },
  Toolbar: { props: { label: 'Deployments', actions: button('Deploy') }, children: ['3 deployments'] },
};
