import { freshnessIndicator } from '../messages/en/observability';
import type { MessagesOf } from '../messages/messages';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `12s ago`, `3m ago`, `2h ago`, `4d ago`: an age in its largest whole unit, and `just now` under a second. */
export function formatAge(ms: number, messages: Pick<MessagesOf<'freshnessIndicator'>, 'age' | 'justNow'> = freshnessIndicator): string {
  if (!Number.isFinite(ms) || ms < SECOND) return messages.justNow;
  if (ms < MINUTE) return messages.age({ count: Math.floor(ms / SECOND), unit: 'second' });
  if (ms < HOUR) return messages.age({ count: Math.floor(ms / MINUTE), unit: 'minute' });
  if (ms < DAY) return messages.age({ count: Math.floor(ms / HOUR), unit: 'hour' });
  return messages.age({ count: Math.floor(ms / DAY), unit: 'day' });
}
