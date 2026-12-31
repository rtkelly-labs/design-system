'use client';

import { useMemo, useState } from 'react';
import { OBSERVABILITY_VIEWS, ObservabilityConsole } from '@rtkelly-labs/design-system';
import type { ObservabilityView } from '@rtkelly-labs/design-system';
import { BARRED, useBar } from '../../samples/useDesktop';

/** The package's console, with its pages in the desktop's menu where the desktop draws its bar. */
export default function Console() {
  const [view, setView] = useState<ObservabilityView>();
  const at = view ?? 'overview';
  const pages = useMemo(() => OBSERVABILITY_VIEWS.map(({ id, label }) => ({ id, label, current: id === at })), [at]);
  useBar(OBSERVABILITY_VIEWS.find(({ id }) => id === at)!.label, pages, (id) => setView(id as ObservabilityView));
  return <ObservabilityConsole view={view} onViewChange={setView} className={BARRED} />;
}
