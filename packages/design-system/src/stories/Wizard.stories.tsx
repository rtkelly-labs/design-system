import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Radio, RadioGroup } from '../components/RadioGroup';
import { Wizard, type WizardProps } from '../components/Wizard';

const meta: Meta<typeof Wizard> = {
  title: 'Components/Actions & Forms/Wizard',
  component: Wizard,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Report a problem',
    steps: [{ id: 'what', label: 'Problem', answer: 'Street light' }, { id: 'where', label: 'Place' }, { id: 'who', label: 'Contact' }],
    current: 'where',
    onStepChange: fn(),
    title: 'Where is the street light?',
    lead: 'The number is on a plate at about head height.',
    next: <Button variant="primary">Continue</Button>,
    children: <div className="max-w-xs"><Input label="Number on the post" /></div>,
  },
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Wizard>;

/** Part of the way through. The answer so far is beside the question, and is the way back to it. */
export const PartOfTheWay: Story = {};

/** The first step, which has nothing to go back to. */
export const FirstStep: Story = {
  args: {
    steps: [{ id: 'what', label: 'Problem' }, { id: 'where', label: 'Place' }, { id: 'who', label: 'Contact' }],
    current: 'what',
    title: 'What is wrong?',
    lead: undefined,
    children: <div className="max-w-xs"><Input label="The problem, in a few words" /></div>,
  },
};

/** With little room the names of the steps give way to a bar for each, and one line says where you are. */
export const WithLittleRoom: Story = {
  render: (args) => <div className="max-w-80"><Wizard {...args} /></div>,
  play: async ({ canvas }) => { await expect(canvas.getByText('Step 2 of 3: Place')).toBeVisible(); },
};

const PROBLEMS = { light: 'Street light', road: 'Hole in the road', bin: 'Missed bin' };

function Report(args: WizardProps) {
  const [current, setCurrent] = useState('what');
  const [what, setWhat] = useState<keyof typeof PROBLEMS>();
  const [where, setWhere] = useState('');
  const [email, setEmail] = useState('');
  const first = current === 'what';
  return (
    <Wizard
      {...args}
      steps={[{ id: 'what', label: 'Problem', answer: what && PROBLEMS[what] }, { id: 'where', label: 'Place', answer: where || undefined }, { id: 'who', label: 'Contact' }]}
      current={current}
      onStepChange={setCurrent}
      title={first ? 'What is wrong?' : current === 'where' ? `Where is the ${what ? PROBLEMS[what].toLowerCase() : 'problem'}?` : 'How can we reach you?'}
      lead={undefined}
      next={current === 'who' ? <Button variant="primary">Send</Button> : <Button variant="primary" disabled={first ? !what : !where} onClick={() => setCurrent(first ? 'where' : 'who')}>Continue</Button>}
    >
      {first ? (
        <RadioGroup aria-label="What is wrong?" value={what ?? ''} onValueChange={(value) => setWhat(value as keyof typeof PROBLEMS)}>
          {Object.entries(PROBLEMS).map(([value, label]) => <Radio key={value} value={value} label={label} />)}
        </RadioGroup>
      ) : (
        <div className="max-w-xs">
          {current === 'where' ? <Input key="where" label="Street and number" value={where} onChange={(event) => setWhere(event.target.value)} /> : <Input key="who" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />}
        </div>
      )}
    </Wizard>
  );
}

/** Each question follows from the last answer. Focus goes to the new question, so it is read out. */
export const Working: Story = {
  render: (args) => <Report {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Hole in the road' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await expect(canvas.getByRole('heading', { name: 'Where is the hole in the road?' })).toHaveFocus();
  },
};
