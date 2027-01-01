import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LocaleProvider, useLocale, useMessages } from './LocaleProvider';
import { Modal } from './Modal';
import { modal } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

function Close({ labels }: { labels?: Labels<'modal'> }) {
  return <button type="button">{useMessages('modal', modal, labels).close}</button>;
}

function Locale() {
  return <output>{useLocale() ?? 'the reader’s'}</output>;
}

describe('LocaleProvider', () => {
  it('is English with no provider', () => {
    render(<Close />);
    expect(screen.getByRole('button').textContent).toBe('Close dialog');
  });

  it('replaces a message for everything inside it, and leaves the rest', () => {
    render(
      <LocaleProvider messages={{ modal: { close: 'Dialog schließen' } }}>
        <Modal open onOpenChange={() => {}} title="Titel">
          Inhalt
        </Modal>
      </LocaleProvider>,
    );
    expect(screen.getByRole('button', { name: 'Dialog schließen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('takes the nearest provider for each message', () => {
    render(
      <LocaleProvider messages={{ modal: { close: 'outer', dismiss: 'outer dismiss' } }}>
        <LocaleProvider messages={{ modal: { close: 'inner' } }}>
          <Modal open onOpenChange={() => {}} title="Title">
            Body
          </Modal>
        </LocaleProvider>
      </LocaleProvider>,
    );
    expect(screen.getByRole('button', { name: 'inner' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'outer dismiss' })).toBeTruthy();
  });

  it('puts a component’s own labels before the provider', () => {
    render(
      <LocaleProvider messages={{ modal: { close: 'from the provider' } }}>
        <Close labels={{ close: 'from labels' }} />
      </LocaleProvider>,
    );
    expect(screen.getByRole('button').textContent).toBe('from labels');
  });

  it('keeps a message whose replacement is undefined', () => {
    render(
      <LocaleProvider messages={{ modal: { close: undefined } }}>
        <Close labels={{ close: undefined }} />
      </LocaleProvider>,
    );
    expect(screen.getByRole('button').textContent).toBe('Close dialog');
  });

  it('gives the locale, and an inner provider without one keeps the outer', () => {
    const { unmount } = render(<Locale />);
    expect(screen.getByRole('status').textContent).toBe('the reader’s');
    unmount();
    render(
      <LocaleProvider locale="de">
        <LocaleProvider messages={{}}>
          <Locale />
        </LocaleProvider>
      </LocaleProvider>,
    );
    expect(screen.getByRole('status').textContent).toBe('de');
  });
});

describe('withLabels', () => {
  it('puts labels over the English, for a component drawn on the server', () => {
    expect(withLabels(modal, undefined)).toBe(modal);
    expect(withLabels(modal, { close: 'Fermer', dismiss: undefined })).toEqual({ close: 'Fermer', dismiss: 'Close' });
  });
});
