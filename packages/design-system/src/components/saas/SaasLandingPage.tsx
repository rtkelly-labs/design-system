import type React from 'react';
import { ArrowRightIcon, BoltIcon, CpuIcon, ShieldIcon } from '../../icons';
import { Button } from '../Button';
import { Badge } from '../Badge';
import { Divider } from '../Divider';
import { Hero } from '../marketing/Hero';
import { FeatureGrid, Feature } from '../marketing/FeatureGrid';
import { PricingGrid, PricingTier } from '../marketing/PricingGrid';
import type { PricingTier as PricingTierData } from '../marketing/PricingGrid';

/**
 * Placeholder pricing, deliberately generic.
 *
 * This is a layout in a shared package, so the sample copy has to demonstrate
 * the *shape* — three tiers, one highlighted, escalating feature lists — without
 * describing a particular product. The previous defaults were lifted from a
 * personal-finance app (bank reconciliation, sync engines) and read as that
 * product's marketing site rather than as a design-system example.
 */
export const DEFAULT_PRICING_TIERS: PricingTierData[] = [
  {
    name: 'Starter',
    price: '$0',
    period: '/month',
    description: 'Local-first storage and the core workflow, for a single user',
    features: ['Single Workspace', 'Local-First Storage', 'Core Workflow', 'Community Support'],
    accent: 'primary',
    ctaText: 'Start free'
  },
  {
    name: 'Pro engine',
    price: '$29',
    period: '/month',
    description: 'Automation, scheduled jobs, and versioned backups',
    features: ['Everything in Starter', 'Automation Rules', 'Scheduled Jobs', 'Versioned Backups', 'Usage Analytics'],
    accent: 'tertiary',
    highlighted: true,
    ctaText: 'Deploy Pro engine'
  },
  {
    name: 'Enterprise deck',
    price: '$99',
    period: '/month',
    description: 'Multi-workspace deployment, SSO, and a custom SLA',
    features: ['Unlimited Workspaces', 'SSO & Audit Log', 'Custom Design System Themes', 'Dedicated Support & SLAs', 'Self-Hosted Options'],
    accent: 'secondary',
    ctaText: 'Contact sales'
  }
];

/**
 * Sample terminal output for the deploy section. A prop rather than inline JSX
 * so a consumer can show their own build, and generic for the same reason as the
 * pricing above.
 */
export const DEFAULT_DEPLOY_LOG = `$ platform deploy --environment production
[✓] Connecting to local datastore... OK
[✓] Verifying 1,420 records against checksum... OK
[✓] Running automation rules... APPLIED
[✓] Versioned backup written to ./backups/2026-01-01/
[*] Surface ready! Server active on http://localhost:8000`;

export interface SaasLandingPageProps {
  /** The hero's headline. */
  title?: string;
  /** The line under the headline. */
  subtitle?: string;
  /** The plans, as data — one `PricingTier` each. `DEFAULT_PRICING_TIERS` by default. */
  pricingTiers?: PricingTierData[];
  /** Terminal output for the deploy section. Pass `''` to hide it. */
  deployLog?: string;
}

// This page's feature copy. It lives here rather than in `Feature`, which holds
// none: the landing page is one composition of the marketing sections, and its
// words are its own.
const FEATURES = [
  {
    title: 'Real-time sync',
    accent: 'primary',
    icon: <CpuIcon size="xl" />,
    desc: 'Automatic delta reconciliation between live banking APIs and local single-player SQLite databases.',
  },
  {
    title: 'Rule engine',
    accent: 'tertiary',
    icon: <BoltIcon size="xl" />,
    desc: 'Custom automated regex & payee matching rules to categorize statement imports effortlessly.',
  },
  {
    title: 'Drive backups',
    accent: 'secondary',
    icon: <ShieldIcon size="xl" />,
    desc: 'Periodic, atomic SQLite file backups synced directly to Google Drive without external vendor lock-in.',
  },
] as const;

// The hero's media: a terminal window replaying `deployLog`. Specific to this
// page, so it is passed to `Hero` as children rather than being a slot of it.
// The log scrolls at narrow widths, which is why the `<pre>` takes a tabIndex —
// see `CodeBlock`.
function DeployPreview({ log }: { log: string }) {
  return (
    <div
      // The page spends its strong drawing on the launch action and the recommended tier
      // (DESIGN.md §6), so the terminal is framed but does not lift unless a strong region holds it.
      className="mx-auto max-w-200 overflow-hidden border-3 border-edge-strong bg-code-ground strong:shadow-[8px_8px_0_0_var(--ds-accent-primary)]"
    >
      <div
        // Narrow screens: the status drops below the filename as a unit, rather than each
        // breaking mid-word into a stack of fragments.
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-2 border-edge-strong bg-content-primary px-4 py-2.5 whitespace-nowrap text-surface-base type-code type-strong"
      >
        <span>terminal_engine_demo.sh</span>
        <span className="flex items-center gap-2">
          <span className="inline-block size-2 bg-intent-success" />
          Status: active
        </span>
      </div>
      <pre
        dir="ltr"
        className="m-0 overflow-x-auto p-6 text-start text-intent-success type-code"
        tabIndex={0}
        role="region"
        aria-label="Deployment log"
      >
{log}
      </pre>
    </div>
  );
}

/**
 * A complete SaaS landing page — hero, features and pricing — composed from
 * the marketing sections: `Hero`, a `FeatureGrid` of `Feature`s and a
 * `PricingGrid` of `PricingTier`s.
 *
 * It is one composition of those parts with its copy filled in, kept for the
 * call sites that render it whole. A page that needs a different order, a
 * different set of sections or its own words should compose the sections
 * directly — the `SaaS/LandingPage` stories build two such pages from the same
 * parts.
 */
export const SaasLandingPage: React.FC<SaasLandingPageProps> = ({
  title = 'High-performance brutalist SaaS platform',
  subtitle = 'Ship faster with real-time sync, automated rules, and zero-compromise design',
  pricingTiers = DEFAULT_PRICING_TIERS,
  deployLog = DEFAULT_DEPLOY_LOG,
}) => {
  return (
    <div data-slot="saas-landing-page" data-weight="strong" className="mx-auto max-w-300 px-6 py-12 text-content-primary">
      <Hero
        eyebrow={<Badge accent="primary">SaaS infrastructure</Badge>}
        title={title}
        subtitle={subtitle}
        // A marketing page is bold by design: the root declares strong, so both actions keep the
        // press shadow and the terminal lifts.
        actions={
          <>
            <Button variant="tertiary" weight="strong" size="lg">
              Launch application <ArrowRightIcon size="md" />
            </Button>
            <Button variant="primary" size="lg">
              Explore architecture
            </Button>
          </>
        }
      >
        {deployLog ? <DeployPreview log={deployLog} /> : null}
      </Hero>

      <Divider className="my-12" />

      <FeatureGrid title="Built for extreme performance & control">
        {FEATURES.map((feature) => (
          <Feature key={feature.title} title={feature.title} accent={feature.accent} icon={feature.icon} weight="quiet">
            {feature.desc}
          </Feature>
        ))}
      </FeatureGrid>

      <Divider className="my-12" />

      <PricingGrid title="Transparent pricing">
        {pricingTiers.map((tier) => (
          <PricingTier
            key={tier.name}
            name={tier.name}
            price={tier.price}
            period={tier.period}
            description={tier.description}
            features={tier.features}
            accent={tier.accent}
            weight={tier.highlighted ? 'strong' : 'quiet'}
            badge={tier.highlighted ? 'Popular' : undefined}
            action={
              <Button
                variant={tier.accent}
                className="flex w-full justify-center"
              >
                {tier.ctaText || 'Select plan'}
              </Button>
            }
          />
        ))}
      </PricingGrid>
    </div>
  );
};
