import { useEffect, useState } from 'react';

/** The part of `public/build-info.json` (see `scripts/build-info.mjs`) that is the same for everyone who opens a build. */
export interface BuildInfo {
  sha: string;
  dirty: boolean;
  designSystem: { version: string; source: string | null };
}

/** What this build was made from, once it has loaded; `null` before, and if it is not there. */
export function useBuildInfo(): BuildInfo | null {
  const [info, setInfo] = useState<BuildInfo | null>(null);
  useEffect(() => {
    const left = new AbortController();
    fetch('/build-info.json', { signal: left.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(setInfo)
      .catch(() => {});
    return () => left.abort();
  }, []);
  return info;
}
