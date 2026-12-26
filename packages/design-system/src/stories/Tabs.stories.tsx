import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../components/Tabs';

/**
 * Nothing on this page is about code, a language or a package manager, and
 * that is deliberate: the tablist was extracted from `CodeTabs`, and the only
 * way to show it is general is to document it somewhere else entirely.
 */
const meta: Meta<typeof Tabs> = {
  title: 'Components/Navigation/Tabs',
  component: Tabs,
  tags: ['autodocs', 'stable', 'tier:molecule'],
  argTypes: {
    variant: { control: 'select', options: ['merged', 'underline', 'segmented', 'editor'] },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    font: { control: 'inline-radio', options: ['sans', 'mono'] },
    accent: {
      control: 'select',
      options: ['primary', 'secondary', 'tertiary', 'quiet', 'info', 'success', 'warning', 'danger'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Tabs>;

const panel = 'border-2 border-t-0 border-edge-strong bg-surface-base p-5 font-sans text-sm text-content-secondary';

const settings = (
  <>
    <TabsList label="Account settings">
      <TabsTab value="profile">Profile</TabsTab>
      <TabsTab value="notifications">Notifications</TabsTab>
      <TabsTab value="billing">Billing</TabsTab>
    </TabsList>
    <TabsPanel value="profile" className={panel}>
      Display name, pronouns and the avatar everyone else sees.
    </TabsPanel>
    <TabsPanel value="notifications" className={panel}>
      Which events send an email, and how often the digest goes out.
    </TabsPanel>
    <TabsPanel value="billing" className={panel}>
      Plan, payment method and the invoices already issued.
    </TabsPanel>
  </>
);

/**
 * The default shape: a settings dialog's three sections, selected by clicking
 * or by arrowing along the strip. Reach for tabs when the panels are
 * alternative views of one thing — if selecting one should change the URL, it
 * is navigation and wants links.
 */
export const Default: Story = {
  args: { defaultValue: 'profile', children: settings },
};

/**
 * The quietest treatment, and the one to use when the tabs sit inside
 * something already bordered: a 4px accent rule on the seam instead of a tab
 * shape. `segmented` is the third, and it adds a caption slot for a title.
 */
export const Underline: Story = {
  args: {
    defaultValue: 'notifications',
    variant: 'underline',
    accent: 'secondary',
    children: settings,
  },
};

/**
 * A tool's tab bar: an editor's open files. The selected tab takes the ground of
 * the content it labels, with a 1px accent line on top, and every tab is
 * closable. The close shows on the selected tab and on hover or focus, and
 * `Delete` closes the focused tab. `notes.md` has unsaved changes, so a square
 * mark holds its close slot until it is hovered.
 */
export const Editor: Story = {
  render: function EditorTabs() {
    const [open, setOpen] = useState(['index.ts', 'notes.md', 'README.md']);
    const [value, setValue] = useState('index.ts');
    const close = (file: string) => {
      const index = open.indexOf(file);
      const neighbour = open[index + 1] ?? open[index - 1];
      setOpen(open.filter((f) => f !== file));
      if (value === file && neighbour) setValue(neighbour);
    };
    return (
      <Tabs value={value} onValueChange={setValue} variant="editor" className="font-sans">
        <TabsList label="Open editors">
          {open.map((file) => (
            <TabsTab key={file} value={file} onClose={() => close(file)} closeLabel={`Close ${file}`} dirty={file === 'notes.md'}>
              {file}
            </TabsTab>
          ))}
        </TabsList>
        {open.map((file) => (
          <TabsPanel key={file} value={file} className="bg-surface-base p-5 font-mono text-sm text-content-secondary">
            {file}
          </TabsPanel>
        ))}
      </Tabs>
    );
  },
};

/**
 * A vertical strip, for a settings surface with more sections than fit across
 * the top. The orientation decides the keys as well as the layout: `ArrowUp`
 * and `ArrowDown` traverse this one, and the horizontal arrows are inert.
 */
export const Vertical: Story = {
  args: {
    defaultValue: 'members',
    orientation: 'vertical',
    variant: 'underline',
    accent: 'tertiary',
    children: (
      <>
        <TabsList label="Workspace">
          <TabsTab value="members">Members</TabsTab>
          <TabsTab value="roles">Roles</TabsTab>
          <TabsTab value="audit">Audit log</TabsTab>
          <TabsTab value="retention">Retention</TabsTab>
        </TabsList>
        <TabsPanel value="members" className="border-2 border-l-0 border-edge-strong bg-surface-base p-5 font-sans text-sm text-content-secondary">
          Twelve people, two of them pending an invitation.
        </TabsPanel>
        <TabsPanel value="roles" className="border-2 border-l-0 border-edge-strong bg-surface-base p-5 font-sans text-sm text-content-secondary">
          Owner, maintainer and reader, and what each one may delete.
        </TabsPanel>
        <TabsPanel value="audit" className="border-2 border-l-0 border-edge-strong bg-surface-base p-5 font-sans text-sm text-content-secondary">
          Every privileged action, with the actor and the hour it happened.
        </TabsPanel>
        <TabsPanel value="retention" className="border-2 border-l-0 border-edge-strong bg-surface-base p-5 font-sans text-sm text-content-secondary">
          How long a deleted record stays recoverable before it is gone.
        </TabsPanel>
      </>
    ),
  },
};

/**
 * Controlled selection, for when something outside the strip has to know or
 * decide: a wizard that refuses to move on until a step is valid, a set shared
 * between two places on a page. Pass `value` and `onValueChange` together —
 * `value` alone renders a strip that never moves.
 */
export const Controlled: Story = {
  render: function ControlledTabs() {
    const [value, setValue] = useState('week');
    return (
      <div className="flex flex-col gap-3">
        <p className="font-mono text-xs uppercase tracking-widest text-content-muted">
          Range: {value}
        </p>
        <Tabs value={value} onValueChange={setValue} variant="segmented" accent="info">
          <TabsList label="Reporting range" caption="Deployments">
            <TabsTab value="day">Day</TabsTab>
            <TabsTab value="week">Week</TabsTab>
            <TabsTab value="quarter">Quarter</TabsTab>
          </TabsList>
          <TabsPanel value="day" className={panel}>
            Four deployments, one rolled back within the hour.
          </TabsPanel>
          <TabsPanel value="week" className={panel}>
            Twenty-six deployments across nine services.
          </TabsPanel>
          <TabsPanel value="quarter" className={panel}>
            Three hundred and eleven deployments, and two incidents.
          </TabsPanel>
        </Tabs>
      </div>
    );
  },
};

/**
 * Technical / code-oriented tab styling with `font="mono"`, retaining monospace
 * and uppercase tracking for package managers or developer toolbars.
 */
export const Monospace: Story = {
  args: {
    defaultValue: 'profile',
    font: 'mono',
    children: settings,
  },
};
