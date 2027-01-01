import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColorField } from '../components/ColorField';
import { Stack } from '../components/Stack';
import { Swatch } from '../components/Swatch';
import { LEVELS } from '../theme/levels';
import { nearestColors, toHex } from '../theme/contrast';

const meta: Meta<typeof ColorField> = {
  title: 'Components/Actions & Forms/ColorField',
  component: ColorField,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof ColorField>;

/** Type it, press the well for the browser's picker, or pick it off the screen where the browser can. */
export const Default: Story = {
  args: { label: 'Label colour', helperText: 'Hex or rgb()' },
  render: function Held(args) {
    const [value, setValue] = useState<string>(LEVELS.sketch.accent.primary);
    return <ColorField {...args} value={value} onValueChange={setValue} error={toHex(value) ? undefined : 'Enter hex or rgb()'} />;
  },
};

/** What is typed is kept as it is, so the message is yours to give. `toHex` says whether it is a colour yet. */
export const WithAnError: Story = {
  args: { label: 'Label colour', value: '#1f', error: 'Enter hex or rgb()', onValueChange: () => {} },
};

/** Every part of it is. */
export const Disabled: Story = {
  args: { label: 'Label colour', value: LEVELS.sketch.accent.primary, disabled: true, onValueChange: () => {} },
};

/** `nearestColors` answers "which token is this?" about a colour from somewhere else. */
export const NearestRole: Story = {
  render: function Nearest() {
    // eslint-disable-next-line design-system/no-colour-literals -- a colour from outside the system is the example
    const [value, setValue] = useState('rgb(53 184 214)');
    return (
      <Stack>
        <ColorField label="A colour from a screenshot" value={value} onValueChange={setValue} />
        {nearestColors(value, LEVELS.slate.accent).map((one) => (
          <Swatch key={one.name} value={one.value} name={`accent.${one.name}`} detail={`${one.distance.toFixed(2)} away`} />
        ))}
      </Stack>
    );
  },
};
