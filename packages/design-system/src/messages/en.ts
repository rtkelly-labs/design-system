/**
 * The whole English catalogue (ADR 0024): what a translation starts from. A component imports its own part from
 * `./en/*`, never this, so that drawing one component does not bring every word in the package.
 */
import * as controls from './en/controls';
import * as figures from './en/figures';
import * as observability from './en/observability';
import * as review from './en/review';
import * as shell from './en/shell';
import * as traces from './en/traces';

export const en = { ...controls, ...figures, ...observability, ...review, ...shell, ...traces };
