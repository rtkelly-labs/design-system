/**
 * The whole English catalogue (ADR 0024): what a translation starts from. A component imports its own part from
 * `./en/*`, never this, so that drawing one component does not bring every word in the package.
 */
import * as controls from './en/controls';

export const en = { ...controls };
