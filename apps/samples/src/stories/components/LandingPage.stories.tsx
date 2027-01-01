import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ProductLaunchPage, ProjectSitePage } from './fixtures/marketing';

/**
 * Two landing pages built from the marketing sections. There is no landing-page
 * component: the content lives in `stories/marketing/fixtures.tsx`.
 */
const meta: Meta = {
  title: 'Packages/Site kit/LandingPage',
  tags: ['experimental'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj;

/**
 * A product launch built from the marketing sections directly — `SiteHeader`,
 * a centred `Hero`, a `FeatureGrid`, a `PricingGrid` and a closing
 * `CTASection`, then `SiteFooter`. The page with pricing. It follows the
 * toolbar's Level rather than pinning one, so the accessibility suite axes it
 * on both.
 */
export const ProductLaunch: Story = {
  render: () => <ProductLaunchPage />,
};

/**
 * An open-source project site from the same parts in a different order and a
 * different set: a start-aligned `Hero` with an install command, four
 * principles, the `CTASection` mid-page, then a second `FeatureGrid`. No
 * pricing.
 */
export const ProjectSite: Story = {
  render: () => <ProjectSitePage />,
};
