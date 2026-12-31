import type { Meta, StoryObj } from '@storybook/react-vite';
import { A11yProvider } from '../components/A11yProvider';
import { A11ySettings } from '../components/A11ySettings';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { Inline } from '../components/Inline';
import { Input } from '../components/Input';
import { Slider } from '../components/Slider';
import { Switch } from '../components/Switch';
import type { A11yState } from '../components/a11yInitScript';

const withChoices = (chosen: Partial<A11yState>) => () => (
  <A11yProvider storage={{ read: () => chosen, write: () => {} }}>
    <div className="max-w-lg bg-surface-base p-6">
      <A11ySettings />
    </div>
  </A11yProvider>
);

const meta: Meta<typeof A11ySettings> = {
  title: 'Components/Actions & Forms/A11ySettings',
  component: A11ySettings,
  tags: ['autodocs', 'stable'],
  render: withChoices({}),
};

export default meta;
type Story = StoryObj<typeof A11ySettings>;

/** As every reader finds it: the standard design, with the system's own requests followed. */
export const Default: Story = {};

/** With something chosen, the button that goes back to standard is live. */
export const Changed: Story = { render: withChoices({ colors: 'red-green', contrast: 'high' }) };

/** What the colour setting is for. With no colour, keywords are bold and types italic; try the other sets on the same lines. */
export const OnCode: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ colors: 'none' }), write: () => {} }}>
      <div className="grid max-w-lg gap-6 bg-surface-base p-6">
        <pre className="m-0 border-2 border-edge-default bg-code-ground p-4 font-mono text-sm text-content-primary">
          <span className="text-syntax-keyword">export function</span> <span className="text-syntax-function">greet</span>
          (name: <span className="text-syntax-type">string</span>) {'{'}
          {'\n  '}
          <span className="text-syntax-keyword">return</span> <span className="text-syntax-string">{"'Hello, '"}</span> + name;
          {'\n}'}
        </pre>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
};

/** What the target setting is for. Buttons and fields are 44px high at every size. A checkbox and a switch look the same, and the 44px around them takes the press. */
export const LargeTargets: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ targets: 'large' }), write: () => {} }}>
      <div className="grid max-w-lg gap-4 bg-surface-base p-6">
        <Input label="Service" size="sm" defaultValue="checkout-api" />
        <Slider label="Sample rate" defaultValue={25} />
        <div>
          <Checkbox label="Page the owner" defaultChecked />
          <Checkbox label="Post to the channel" />
          <Switch label="Retry failed deploys" defaultChecked />
        </div>
        <Inline>
          <Button size="xs">Save</Button>
          <Button size="xs" variant="quiet">Cancel</Button>
        </Inline>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
};
