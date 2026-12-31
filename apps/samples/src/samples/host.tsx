'use client';

import type { ReactNode } from 'react';
import { HostedContext } from './useEmbedded';

/**
 * Goes round an app of these samples that another site shows, so an app that
 * needs a shell brings its own. An app imported this way may not use `@/…`,
 * which means the other site's folder there (`package.json` `exports`, ADR 0023).
 */
export function SampleHost({ children }: { children: ReactNode }) {
  return <HostedContext value={true}>{children}</HostedContext>;
}
