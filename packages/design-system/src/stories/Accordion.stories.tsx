import type { Meta, StoryObj } from '@storybook/react-vite';
import { Accordion, AccordionItem } from '../components/Accordion';
import type { AccordionProps } from '../components/Accordion';

const meta: Meta<typeof Accordion> = {
  title: 'Components/Content/Accordion',
  component: Accordion,
  tags: ['autodocs', 'preview'],
  args: {
    children: [
      <AccordionItem key="refunds" value="refunds" title="Can I get a refund?">
        Yes, within 30 days of paying, for any reason. The money goes back to the card it came from.
      </AccordionItem>,
      <AccordionItem key="seats" value="seats" title="How are seats counted?">
        A seat is a person who signed in during the month. Someone who only reads a shared report is not one.
      </AccordionItem>,
      <AccordionItem key="data" value="data" title="Where is my data kept?">
        In the region you chose when you made the project. It does not leave it.
      </AccordionItem>,
    ],
  },
  render: (args: AccordionProps) => (
    <div className="max-w-2xl">
      <Accordion {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof Accordion>;

/** One section open. Opening another closes it. */
export const Default: Story = {
  args: { defaultValue: ['refunds'] },
};

/** `multiple` leaves each section as the reader set it, for sections that are read side by side. */
export const Multiple: Story = {
  args: { multiple: true, defaultValue: ['refunds', 'data'] },
};

/** A `disabled` item is shown and cannot be opened. */
export const DisabledItem: Story = {
  args: {
    defaultValue: ['build'],
    children: [
      <AccordionItem key="build" value="build" title="Build">
        Node 22, with the lockfile frozen.
      </AccordionItem>,
      <AccordionItem key="deploy" value="deploy" title="Deploy" disabled>
        Needs a build first.
      </AccordionItem>,
    ],
  },
};
