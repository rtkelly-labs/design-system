import type { Meta, StoryObj } from '@storybook/react-vite';
import { BlueskyIcon, GitHubIcon, LinkedInIcon, MailIcon, SocialIcon, XIcon, type SocialIconName } from '../components/SocialIcon';
import { ThemeProvider } from '../components/ThemeProvider';

const meta: Meta<typeof SocialIcon> = {
  title: 'Components/Icons/SocialIcon',
  component: SocialIcon,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof SocialIcon>;

const names: SocialIconName[] = ['github', 'linkedin', 'bluesky', 'x', 'mail'];

/** Every mark by `name`, each with the `label` a screen reader announces. */
export const BrandMarks: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-5 border-2 border-edge-strong bg-surface-raised p-8">
      {names.map((name) => (
        <SocialIcon key={name} name={name} label={name === 'mail' ? 'Email' : name} accent="primary" />
      ))}
    </div>
  ),
};

/** Each mark also has a component of its own. Given an `href` it is a link, in whichever accent the page needs. */
export const ExternalLinks: Story = {
  render: () => (
    <nav aria-label="Social links" className="flex flex-wrap items-center gap-4 border-2 border-edge-strong bg-surface-raised p-8">
      <GitHubIcon href="https://github.com/rtkelly13" target="_blank" label="GitHub" />
      <LinkedInIcon href="https://www.linkedin.com/in/ryankelly13" target="_blank" label="LinkedIn" accent="secondary" />
      <BlueskyIcon href="https://bsky.app" target="_blank" label="Bluesky" accent="tertiary" />
      <XIcon href="https://x.com" target="_blank" label="X" accent="quiet" />
      <MailIcon href="mailto:hello@ryankelly.dev" label="Email" accent="info" />
    </nav>
  ),
};

/** The same marks on the light level. */
export const SketchTheme: Story = {
  render: () => (
    <ThemeProvider defaultLevel="sketch" scoped persist={false} followSystem={false}>
      <div className="flex flex-wrap items-center gap-5 border-2 border-edge-strong bg-surface-raised p-8">
        {names.map((name) => (
          <SocialIcon key={name} name={name} label={name === 'mail' ? 'Email' : name} accent="primary" />
        ))}
      </div>
    </ThemeProvider>
  ),
};
