import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nameBreaks } from './nameBreaks';

const parts = (name: string) => render(<p>{nameBreaks(name)}</p>).container.firstElementChild!.innerHTML.split('<wbr>');

describe('nameBreaks', () => {
  it.each([
    ['a name in code', 'HighErrorRate', ['High', 'Error', 'Rate']],
    ['capitals in a name', 'HTTPServerDown', ['HTTP', 'Server', 'Down']],
    ['letters outside English', 'ÜbersichtÄndern', ['Übersicht', 'Ändern']],
    ['separators', 'disk_almost_full', ['disk_', 'almost_', 'full']],
    ['a path', 'acme/Billing.Invoices', ['acme/', 'Billing.', 'Invoices']],
    ['two separators together', 'job::run', ['job::', 'run']],
    ['a version', 'release/1.25.0', ['release/', '1.25.0']],
    ['one word', 'Orders', ['Orders']],
    ['no text', '', ['']],
  ])('breaks %s where a word starts', (_, name, expected) => {
    expect(parts(name)).toEqual(expected);
  });

  it('keeps a short word whole in text with spaces, and breaks only after a separator', () => {
    expect(parts('GitHub checks for acme.billing at 12:30')).toEqual(['GitHub checks for acme.', 'billing at 12:30']);
  });

  it('breaks a long joined word in text with spaces', () => {
    expect(parts('GitHub HighErrorRateOnPayments')).toEqual(['GitHub High', 'Error', 'Rate', 'On', 'Payments']);
  });

  it('leaves the text as it was', () => {
    const name = 'acme/Billing.InvoiceService_v2';
    expect(render(<p>{nameBreaks(name)}</p>).container.textContent).toBe(name);
  });
});
