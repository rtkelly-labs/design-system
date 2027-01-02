import type { AlertSeverity } from '../lib/severity';

/** The worst first. */
export const SEVERITY_ORDER: readonly AlertSeverity[] = ['critical', 'warning', 'info'];
