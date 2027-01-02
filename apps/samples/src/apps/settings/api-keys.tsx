'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertDialog,
  Badge,
  Button,
  ButtonGroup,
  ErrorSummary,
  Input,
  ItemList,
  ItemListItem,
  Select,
  useOptionalToast,
} from '@umbound/design-system';
import type { ErrorSummaryError } from '@umbound/design-system';
import { useWords } from '../../languages/useWords';
import { CopyButton, SettingGroup } from './parts';
import { settingsWords } from './words';

interface Key {
  id: string;
  name: string;
  /** Publishable keys are safe to show; secret keys are masked until revealed. */
  kind: 'publishable' | 'secret' | 'restricted';
  value: string;
  created: string;
  /** How long ago. A key nobody has used has none. */
  lastUsed?: [age: number, unit: 'hour' | 'day'];
}

const SEED: Key[] = [
  { id: 'k1', name: 'Web checkout', kind: 'publishable', value: 'pk_live_51Nq0aXk8Tz3Rv9Lm', created: '2026-03-12', lastUsed: [0, 'day'] },
  { id: 'k2', name: 'Billing worker', kind: 'secret', value: 'sk_live_51Nq0aVd2Wy7Hb4Qe', created: '2026-03-12', lastUsed: [2, 'hour'] },
  { id: 'k3', name: 'Reporting export', kind: 'restricted', value: 'rk_live_51Nq0aJc6Pf1Ux8Zs', created: '2026-06-02', lastUsed: [11, 'day'] },
];

const HOOKS = [
  { id: 'w1', url: 'https://api.example.test/hooks/billing', events: 'invoice.paid, invoice.failed', status: 'enabled' as const },
  { id: 'w2', url: 'https://api.example.test/hooks/disputes', events: 'charge.dispute.created', status: 'disabled' as const },
];

const mask = (v: string) => `${v.slice(0, 8)}${'•'.repeat(14)}${v.slice(-4)}`;
const NAME_ID = 'key-name';
const KIND_ID = 'key-kind';

/**
 * Stripe-shaped developer settings: keys with a masked value, reveal and copy
 * for each, roll behind a confirm, a create form with an error summary, and the
 * webhook endpoints under them. Fixture data, literal dates.
 */
export function ApiKeys() {
  const words = useWords(settingsWords);
  const kinds = [{ value: 'restricted', label: words.accessRestricted }, { value: 'secret', label: words.accessSecret }];
  const [keys, setKeys] = useState(SEED);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [rolling, setRolling] = useState<Key | null>(null);
  const [errors, setErrors] = useState<ErrorSummaryError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const toast = useOptionalToast();
  const errorFor = (id: string) => errors.find((e) => e.id === id)?.message;

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const kind = String(form.get('kind') ?? '');
    const next: ErrorSummaryError[] = [];
    if (!name) next.push({ id: NAME_ID, message: words.keyNameMissing });
    if (!kind) next.push({ id: KIND_ID, message: words.accessMissing });
    setErrors(next);
    setAttempt((n) => n + 1);
    if (next.length) return;
    setKeys((k) => [
      ...k,
      { id: `k${k.length + 1}`, name, kind: kind as Key['kind'], value: `${kind === 'secret' ? 'sk' : 'rk'}_live_51Nq0aNw${k.length}Mt5Ke2`, created: '2026-10-14' },
    ]);
    event.currentTarget.reset();
    toast?.show({ intent: 'success', title: words.created, description: name });
  }

  function roll() {
    if (!rolling) return;
    setKeys((k) => k.map((x) => (x.id === rolling.id ? { ...x, value: `${x.value.slice(0, 8)}RolledKey${x.value.slice(-4)}`, created: '2026-10-14', lastUsed: undefined } : x)));
    toast?.show({ intent: 'warning', title: words.rolled, description: words.rolledHelp });
    setRolling(null);
  }

  const toggle = (id: string) => setRevealed((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  return (
    <div>
      <SettingGroup title={words.keys} lede={words.keysLede}>
        {(titleId) => (
          <ItemList aria-labelledby={titleId} controlSize="xs">
            {keys.map((k) => {
              const shown = k.kind === 'publishable' || revealed.includes(k.id);
              return (
                <ItemListItem
                  key={k.id}
                  name={
                    <span className="flex flex-wrap items-center gap-3">
                      {k.name}
                      <Badge status accent={k.kind === 'secret' ? 'warning' : 'quiet'}>{words.kind[k.kind]}</Badge>
                    </span>
                  }
                  description={
                    <code data-private={k.kind !== 'publishable' || undefined} className="type-code break-all text-content-primary" aria-label={shown ? words.keyShown(k.name) : words.keyHidden(k.name)}>
                      <bdi dir="ltr">{shown ? k.value : mask(k.value)}</bdi>
                    </code>
                  }
                  facts={[words.keyCreated(words.date(k.created)), words.keyUsed(k.lastUsed ? words.ago(...k.lastUsed) : words.never)]}
                  actions={
                    <ButtonGroup aria-label={words.keyActions(k.name)} className="gap-2">
                      {k.kind !== 'publishable' ? (
                        <Button type="button" aria-label={words.revealKey(k.name)} aria-pressed={shown} onClick={() => toggle(k.id)}>
                          {shown ? words.hide : words.reveal}
                        </Button>
                      ) : null}
                      <CopyButton value={k.value} label={words.copyKey(k.name)} secret={k.kind !== 'publishable'} />
                      <Button type="button" onClick={() => setRolling(k)} aria-label={words.rollKey(k.name)}>
                        {words.roll}
                      </Button>
                    </ButtonGroup>
                  }
                />
              );
            })}
          </ItemList>
        )}
      </SettingGroup>
      <SettingGroup title={words.create} lede={words.createLede}>
        {(titleId) => (
          <form noValidate onSubmit={create} aria-labelledby={titleId} className="flex flex-col gap-6">
            <ErrorSummary key={attempt} errors={errors} />
            <Input id={NAME_ID} name="name" label={words.keyName} placeholder={words.keyNameExample} error={errorFor(NAME_ID)} helperText={words.keyNameHelp} />
            <Select id={KIND_ID} name="kind" label={words.access} placeholder={words.accessChoose} options={kinds} error={errorFor(KIND_ID)} />
            <div>
              <Button type="submit" variant="primary">
                {words.createButton}
              </Button>
            </div>
          </form>
        )}
      </SettingGroup>
      <SettingGroup title={words.webhooks} lede={words.webhooksLede}>
        {(titleId) => (
          <ItemList aria-labelledby={titleId}>
            {HOOKS.map((h) => (
              <ItemListItem
                key={h.id}
                name={<code className="type-code break-all"><bdi dir="ltr">{h.url}</bdi></code>}
                intent={h.status === 'enabled' ? 'success' : undefined}
                status={words.hook[h.status]}
                description={<bdi dir="ltr">{h.events}</bdi>}
              />
            ))}
          </ItemList>
        )}
      </SettingGroup>

      <AlertDialog
        open={rolling !== null}
        onOpenChange={(next) => { if (!next) setRolling(null); }}
        onConfirm={roll}
        title={rolling ? words.rollTitle(rolling.name) : ''}
        confirmLabel={words.rollConfirm}
        cancelLabel={words.rollCancel}
      >
        {words.rollBody}
      </AlertDialog>
    </div>
  );
}

export default function ApiKeysExample() {
  return (
    <div className="w-full max-w-4xl">
      <ApiKeys />
    </div>
  );
}
