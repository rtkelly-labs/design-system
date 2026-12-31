import { useSyncExternalStore } from 'react';
import { WEIGHT_ATTRIBUTE } from '@rtkelly-labs/design-system';
import type { AppShellSetting } from '@rtkelly-labs/design-system';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: [WEIGHT_ATTRIBUTE] });
  return () => observer.disconnect();
}

const read = () => (document.documentElement.getAttribute(WEIGHT_ATTRIBUTE) === 'strong' ? 'strong' : 'quiet');
const write = (weight: string) => document.documentElement.setAttribute(WEIGHT_ATTRIBUTE, weight);

/** The weight on `<html>`, wherever it was set: by the footer, or by `?weight=` before first paint. Unset is quiet (DESIGN.md §6). */
export function useWeight() {
  return [useSyncExternalStore(subscribe, read, () => 'quiet'), write] as const;
}

/** The weight as a setting, for a panel or a page of them. */
export function useWeightSetting(): AppShellSetting {
  const [value, onValueChange] = useWeight();
  return { label: 'Weight', value, choices: [{ value: 'strong', label: 'Strong' }, { value: 'quiet', label: 'Quiet' }], onValueChange };
}
