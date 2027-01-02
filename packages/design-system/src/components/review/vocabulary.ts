/**
 * The status words a review reports, as closed vocabularies.
 *
 * Four documents, four sets of words, taken from the Diffra protocol (ADR 0004
 * and its trust reference) rather than invented here: an Assessment has an
 * outcome, a Delta and an Evidence document each have a status, and a Baseline
 * reference has a trust state. Several words share a colour, so each also has a
 * fixed glyph — a report is printed, read in greyscale and read by people who
 * cannot tell two shades apart, so the word and the glyph carry the meaning and
 * the colour only repeats it.
 *
 * Of the comparison words only `invalid` takes an intent colour. A comparison
 * describes change; whether that change is acceptable is a policy's call, so
 * `changed` is never painted as a warning and `unchanged` never as a success.
 */

import { createElement, type ReactElement } from 'react';
import { CheckIcon, FailedIcon, type Icon, WarningIcon } from '../../icons';
import { vocabulary as vocabularyMessages } from '../../messages/en/review';
import type { MessagesOf } from '../../messages/messages';

/** A policy's verdict on a Delta. `none` is the report that carries no Assessment at all. */
export type AssessmentOutcome = 'pass' | 'warn' | 'fail' | 'needs-review' | 'inconclusive' | 'none';

/** What a comparison found. Every word but `changed` and `unchanged` means it could not compare. */
export type DeltaStatus =
  | 'unchanged'
  | 'changed'
  | 'unavailable'
  | 'invalid'
  | 'incompatible'
  | 'inconclusive'
  | 'unsupported';

/** Whether a producer's evidence exists and is usable. */
export type EvidenceStatus = 'produced' | 'unavailable' | 'invalid' | 'inconclusive';

/** Whether a baseline may be compared against. Only `trusted` can satisfy a gate. */
export type TrustStatus = 'trusted' | 'candidate' | 'untrusted' | 'missing' | 'corrupt' | 'incompatible';

/** The four vocabularies, by the document that reports them. */
export interface StatusVocabularies {
  outcome: AssessmentOutcome;
  delta: DeltaStatus;
  evidence: EvidenceStatus;
  trust: TrustStatus;
}

export type StatusVocabulary = keyof StatusVocabularies;

/**
 * How a status is drawn. `hollow` is a dashed, muted mark for "could not tell":
 * not an alarm, and visibly not a result either.
 */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'hollow';

export interface StatusAppearance {
  /** An icon, or a sign where the sign is the meaning: `=`, `Δ`, `?`. */
  glyph: Icon | string;
  tone: StatusTone;
  /** The word printed, which is the status itself unless it reads badly in caps. */
  word: string;
}

/** How each status is drawn. Its word is a message. */
const LOOK: { readonly [V in StatusVocabulary]: Readonly<Record<StatusVocabularies[V], Omit<StatusAppearance, 'word'>>> } = {
  outcome: {
    pass: { glyph: CheckIcon, tone: 'success' },
    warn: { glyph: WarningIcon, tone: 'warning' },
    fail: { glyph: FailedIcon, tone: 'danger' },
    'needs-review': { glyph: '?', tone: 'info' },
    inconclusive: { glyph: '~', tone: 'hollow' },
    none: { glyph: '○', tone: 'hollow' },
  },
  delta: {
    unchanged: { glyph: '=', tone: 'neutral' },
    changed: { glyph: 'Δ', tone: 'neutral' },
    unavailable: { glyph: '○', tone: 'hollow' },
    invalid: { glyph: FailedIcon, tone: 'danger' },
    incompatible: { glyph: '!=', tone: 'hollow' },
    inconclusive: { glyph: '~', tone: 'hollow' },
    unsupported: { glyph: '?', tone: 'hollow' },
  },
  evidence: {
    produced: { glyph: '●', tone: 'neutral' },
    unavailable: { glyph: '○', tone: 'hollow' },
    invalid: { glyph: FailedIcon, tone: 'danger' },
    inconclusive: { glyph: '~', tone: 'hollow' },
  },
  trust: {
    trusted: { glyph: '◆', tone: 'success' },
    candidate: { glyph: '◇', tone: 'info' },
    untrusted: { glyph: WarningIcon, tone: 'warning' },
    missing: { glyph: '○', tone: 'hollow' },
    corrupt: { glyph: FailedIcon, tone: 'danger' },
    incompatible: { glyph: '!=', tone: 'hollow' },
  },
};

/** Each status's glyph and tone, with its word as the given messages write it. */
function appearances(messages: MessagesOf<'vocabulary'>) {
  const word = messages as Record<StatusVocabulary, (values: { status: string }) => string>;
  return Object.fromEntries(
    (Object.keys(LOOK) as StatusVocabulary[]).map((name) => [
      name,
      Object.fromEntries(Object.entries(LOOK[name]).map(([status, look]) => [status, { ...look, word: word[name]({ status }) }])),
    ]),
  ) as { readonly [V in StatusVocabulary]: Readonly<Record<StatusVocabularies[V], StatusAppearance>> };
}

/** Every status with its English word. `statusAppearance` takes other words. */
export const STATUS_APPEARANCE = appearances(vocabularyMessages);

/** Text colour per tone. A status is meaning, so it uses intent roles and never accents. */
export const STATUS_TONE_TEXT: Readonly<Record<StatusTone, string>> = {
  success: 'text-intent-success',
  warning: 'text-intent-warning',
  danger: 'text-intent-danger',
  info: 'text-intent-info',
  neutral: 'text-content-secondary',
  hollow: 'text-content-muted',
};

/**
 * Looks a status up in its vocabulary.
 *
 * @param messages the words to print, for a caller that has its own (ADR 0024). English when left out.
 */
export function statusAppearance<V extends StatusVocabulary>(vocabulary: V, status: StatusVocabularies[V], messages: MessagesOf<'vocabulary'> = vocabularyMessages): StatusAppearance {
  const look = (LOOK[vocabulary] as Readonly<Record<string, Omit<StatusAppearance, 'word'>>>)[status]!;
  return { ...look, word: (messages[vocabulary] as (values: { status: string }) => string)({ status }) };
}

/**
 * Draws a status's glyph, hidden from assistive technology because the word beside it says the same.
 * An icon is larger than its text and takes no more height, so chips with and without one match.
 */
export function drawGlyph(glyph: StatusAppearance['glyph']): ReactElement {
  if (typeof glyph === 'string') return createElement('span', { 'aria-hidden': true }, glyph);
  return createElement('span', { 'aria-hidden': true, className: '-my-1 inline-flex self-center' }, createElement(glyph));
}
