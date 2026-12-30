/** What a drawing is about, so that no two of them read alike. */
export interface Subject {
  title: string;
  one: string;
  many: string;
  action: string;
  second: string;
  note: string;
  toggle: string;
  progress: string;
  unit: string;
  /** Going well, needing a look, gone wrong: in that order. */
  states: readonly [string, string, string];
  tags: readonly string[];
  fields: readonly { label: string; value: string; help: string; error: string; options?: readonly string[] }[];
  facts: readonly { label: string; value: string }[];
  rows: readonly { name: string; state: 0 | 1 | 2; who: string; amount: string }[];
  stats: readonly { title: string; value: string; change: string; changeType: 'positive' | 'negative' | 'neutral'; subtitle: string; trend: readonly number[] }[];
}

const RISING = [12, 14, 13, 17, 19, 18, 22, 24, 23, 28];
const FALLING = [28, 26, 27, 22, 21, 19, 20, 15, 14, 12];
const LEVEL = [18, 20, 17, 19, 18, 21, 19, 18, 20, 19];

export const SUBJECTS = {
  deployments: {
    title: 'Deployments',
    one: 'deployment',
    many: 'deployments',
    action: 'Deploy',
    second: 'Roll back',
    note: 'A deployment goes to Ireland first, and to everywhere else once it is healthy.',
    toggle: 'Deploy each merge',
    progress: 'Rolling out',
    unit: 'Took',
    states: ['Ready', 'Building', 'Failed'],
    tags: ['web', 'canary'],
    fields: [
      { label: 'Branch', value: 'main', help: 'What is built', error: 'Choose a branch that exists' },
      { label: 'Region', value: 'Ireland', help: 'Where it goes first', error: 'Choose a region', options: ['Ireland', 'Virginia', 'Tokyo'] },
      { label: 'Command', value: 'pnpm build', help: 'Runs in the root directory', error: 'Enter a command' },
      { label: 'Memory', value: '2 GB', help: 'For each instance', error: 'Choose an amount', options: ['1 GB', '2 GB', '4 GB'] },
    ],
    facts: [{ label: 'Branch', value: 'main' }, { label: 'Commit', value: '9f31c2a' }, { label: 'Took', value: '1 min 42 s' }],
    rows: [
      { name: 'web-main-9f31c2a', state: 0, who: 'Sam', amount: '1 min 42 s' },
      { name: 'web-search-41bd07e', state: 1, who: 'Priya', amount: '38 s' },
      { name: 'api-main-c07e1d4', state: 2, who: 'Alex', amount: '4 min 05 s' },
    ],
    stats: [
      { title: 'This week', value: '48', change: '+12%', changeType: 'positive', subtitle: 'since last week', trend: RISING },
      { title: 'Failed', value: '3', change: '-2', changeType: 'positive', subtitle: 'since last week', trend: FALLING },
      { title: 'Median time', value: '1 min 51 s', change: '+9 s', changeType: 'negative', subtitle: 'from merge to live', trend: RISING },
      { title: 'Waiting', value: '0', change: 'no change', changeType: 'neutral', subtitle: 'for a reviewer', trend: LEVEL },
    ],
  },
  invoices: {
    title: 'Invoices',
    one: 'invoice',
    many: 'invoices',
    action: 'Send',
    second: 'Download',
    note: 'An invoice is sent on the first of the month, and again a week after it is due.',
    toggle: 'Remind them when it is late',
    progress: 'Paid so far',
    unit: 'Amount',
    states: ['Paid', 'Due', 'Late'],
    tags: ['2026', 'net 30'],
    fields: [
      { label: 'Customer', value: 'Northwind', help: 'Who pays it', error: 'Enter a customer' },
      { label: 'Currency', value: 'EUR', help: 'What it is paid in', error: 'Choose a currency', options: ['EUR', 'GBP', 'USD'] },
      { label: 'Reference', value: 'PO-1187', help: 'Theirs, not ours', error: 'Enter their reference' },
      { label: 'Amount', value: '1,240.00', help: 'Before tax', error: 'Enter an amount above zero' },
    ],
    facts: [{ label: 'Number', value: 'INV-0412' }, { label: 'Due', value: '14 Oct 2026' }, { label: 'Amount', value: '€1,240.00' }],
    rows: [
      { name: 'INV-0412', state: 0, who: 'Northwind', amount: '€1,240.00' },
      { name: 'INV-0413', state: 1, who: 'Fabrikam', amount: '€380.50' },
      { name: 'INV-0398', state: 2, who: 'Contoso', amount: '€12,900.00' },
    ],
    stats: [
      { title: 'Outstanding', value: '€13,280', change: '+€900', changeType: 'negative', subtitle: 'since September', trend: RISING },
      { title: 'Paid', value: '€48,102', change: '+18%', changeType: 'positive', subtitle: 'this quarter', trend: RISING },
      { title: 'Late', value: '1', change: '-3', changeType: 'positive', subtitle: 'since September', trend: FALLING },
      { title: 'Days to pay', value: '21', change: 'no change', changeType: 'neutral', subtitle: 'median', trend: LEVEL },
    ],
  },
  people: {
    title: 'People',
    one: 'person',
    many: 'people',
    action: 'Invite',
    second: 'Export',
    note: 'Somebody you invite has a week to accept, and sees nothing until they do.',
    toggle: 'Let them invite others',
    progress: 'Seats in use',
    unit: 'Last seen',
    states: ['Active', 'Invited', 'Suspended'],
    tags: ['design', 'admin'],
    fields: [
      { label: 'Name', value: 'Priya Shah', help: 'As they write it', error: 'Enter a name' },
      { label: 'Role', value: 'Member', help: 'What they can change', error: 'Choose a role', options: ['Member', 'Admin', 'Viewer'] },
      { label: 'Email', value: 'priya@example.test', help: 'Where the invitation goes', error: 'Enter an address with an @ in it' },
      { label: 'Team', value: 'Design', help: 'They can join others', error: 'Choose a team', options: ['Design', 'Platform', 'Support'] },
    ],
    facts: [{ label: 'Role', value: 'Admin' }, { label: 'Team', value: 'Design' }, { label: 'Joined', value: '3 Feb 2025' }],
    rows: [
      { name: 'priya@example.test', state: 0, who: 'Priya', amount: 'today' },
      { name: 'sam@example.test', state: 1, who: 'Sam', amount: 'never' },
      { name: 'alex@example.test', state: 2, who: 'Alex', amount: '14 Sep' },
    ],
    stats: [
      { title: 'Seats', value: '18 of 25', change: '+3', changeType: 'neutral', subtitle: 'since September', trend: RISING },
      { title: 'Active today', value: '11', change: '+2', changeType: 'positive', subtitle: 'since yesterday', trend: LEVEL },
      { title: 'Invited', value: '4', change: 'no change', changeType: 'neutral', subtitle: 'waiting to accept', trend: LEVEL },
      { title: 'Suspended', value: '1', change: '+1', changeType: 'negative', subtitle: 'since September', trend: RISING },
    ],
  },
} as const satisfies Record<string, Subject>;
