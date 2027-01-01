import type { Metadata } from 'next';
import { DisplaySettings } from '@rtkelly-labs/design-system';
import { SiteChrome } from '@/components/chrome/SiteChrome';
import { PageIntro } from '@/components/docs/PageIntro';

export const metadata: Metadata = {
  title: 'Display',
  description: 'The theme, the size of text, the density and the accessibility settings of this site.',
};

/** Every setting a reader has. The panel in the header has the quick ones, and links here. */
export default function Display() {
  return (
    <SiteChrome>
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-6">
        <PageIntro title="Display" lede="How this site looks to you. Each choice takes effect at once and is kept on this device." />
        <DisplaySettings />
      </div>
    </SiteChrome>
  );
}
