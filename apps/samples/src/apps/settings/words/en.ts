import { counted } from '../../../languages/counting';

const count = counted('en');

/** A date as the keys show it. The locale and the zone are given, so it is the same on every machine. */
export const dateIn = (locale: string) => {
  const dates = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return (date: string) => dates.format(new Date(date));
};
/** How long ago: `today`, `11 days ago`. */
export const agoIn = (locale: string) => {
  const ages = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return (age: number, unit: 'hour' | 'day') => ages.format(-age, unit);
};

const en = {
  /** The name of the page, which only a screen reader meets. */
  page: 'Repository settings',
  sections: 'Settings sections',
  tab: { general: 'General', features: 'Features & merging', keys: 'Keys & webhooks', danger: 'Danger zone' },
  save: 'Save changes',
  saving: 'Saving',
  discard: 'Discard',
  unsaved: (changes: number) => count(changes, { one: 'unsaved change', other: 'unsaved changes' }),
  allSaved: 'All changes saved',
  saved: 'Settings saved',
  /** The button to the errors in the other section, and the words beside it. */
  reviewErrors: (errors: number) => `Review ${count(errors, { one: 'error', other: 'errors' })}`,
  errorsIn: (section: string) => `In ${section}`,

  repository: 'Repository',
  repositoryLede: 'What it is called, and where work on it starts.',
  name: 'Repository name',
  nameHelp: 'Renaming redirects old links, but not clones',
  nameMissing: 'Enter a repository name',
  nameWrong: 'Use letters, numbers, dots, dashes and underscores only',
  description: 'Description (optional)',
  descriptionHelp: (used: number, most: number) => `${used} of ${most} characters`,
  descriptionLong: (most: number) => `Keep the description to ${most} characters or fewer`,
  website: 'Website (optional)',
  websiteWrong: 'Enter a full address starting with https://',
  branch: 'Default branch',
  branchHelp: 'Pull requests and clones start here',

  visibility: 'Visibility',
  visibilityLede: 'Who can see it. A change is audited, and collaborators are told.',
  visibilityNote: 'Over 5 GB, support has to make the change. Archive the history first.',
  /** `state` is on the badge beside the repository's name. */
  public: { label: 'Public', help: 'Anyone can read it. Only collaborators can push.', state: 'public' },
  internal: { label: 'Internal', help: 'Everyone in the organisation can read it.', state: 'internal' },
  private: { label: 'Private', help: 'Only people you invite can see it.', state: 'private' },

  features: 'Features',
  featuresLede: 'Switch off what the team does not use.',
  issues: { label: 'Issues', help: 'Track bugs and tasks. Closed issues stay searchable.' },
  wiki: { label: 'Wiki', help: 'Long-form docs kept beside the code. Anyone with write access can edit.' },
  discussions: { label: 'Discussions', help: 'A forum for questions that are not bugs.' },
  projects: { label: 'Projects', help: 'Boards that read from issues and pull requests.' },
  merging: 'Pull request merging',
  mergingLede: 'The ways a pull request may land. At least one stays on.',
  mergingNone: 'Allow at least one way to merge a pull request',
  squash: 'Allow squash merging',
  squashHelp: 'Combine all commits into one',
  rebase: 'Allow rebase merging',
  rebaseHelp: 'Replay commits onto the base branch',
  mergeCommit: 'Allow merge commits',
  mergeCommitHelp: 'Keep every commit and add a merge',
  autoDelete: 'Delete head branches after merge',

  keys: 'API keys',
  keysLede: 'They authenticate your server. A secret one is shown only when you ask.',
  /** On a key's badge: what it may do. */
  kind: { publishable: 'publishable', secret: 'secret', restricted: 'restricted' },
  keyShown: (name: string) => `${name} key value`,
  keyHidden: (name: string) => `${name} key, hidden`,
  keyCreated: (date: string) => `Created ${date}`,
  keyUsed: (when: string) => `Last used ${when}`,
  date: dateIn('en-GB'),
  ago: agoIn('en'),
  never: 'never',
  keyActions: (name: string) => `${name} key actions`,
  reveal: 'Reveal',
  hide: 'Hide',
  revealKey: (name: string) => `Reveal ${name} key`,
  copy: 'Copy',
  copied: 'Copied',
  copyKey: (name: string) => `Copy ${name} key`,
  copiedToast: 'Copied to clipboard',
  copyBlocked: 'Copy blocked',
  copyBlockedHelp: 'Select the value and copy it by hand.',
  roll: 'Roll',
  rollKey: (name: string) => `Roll ${name}`,
  rollTitle: (name: string) => `Roll ${name}?`,
  rollConfirm: 'Roll key',
  rollCancel: 'Keep key',
  rollBody: 'A new value is issued now. The old one keeps working for 24 hours, then every request using it fails.',
  rolled: 'Key rolled',
  rolledHelp: 'The old value works for 24 hours.',
  create: 'Create a key',
  createLede: 'One for each thing that calls the API, so it can be rolled alone.',
  keyName: 'Name',
  keyNameExample: 'Nightly export',
  keyNameHelp: 'Shown in the key list and in audit logs',
  keyNameMissing: 'Enter a name so you can tell this key apart later',
  access: 'Access',
  accessChoose: 'Choose access',
  accessMissing: 'Choose what the key can do',
  accessRestricted: 'Restricted: only the permissions you pick',
  accessSecret: 'Secret: full access to the account',
  createButton: 'Create key',
  created: 'Key created',
  webhooks: 'Webhooks',
  webhooksLede: 'They tell your server what happened.',
  hook: { enabled: 'Enabled', disabled: 'Disabled' },

  archive: { title: 'Archive this repository', ask: 'Archive this repository?', body: 'Mark it read-only. Issues, pull requests and pushes are refused until it is unarchived.', label: 'Archive', confirm: (name: string) => `Archive ${name}`, done: 'Repository archived' },
  transfer: { title: 'Transfer ownership', ask: 'Transfer ownership?', body: 'Move it to another account or organisation. Webhooks and deploy keys come with it.', label: 'Transfer', confirm: (name: string) => `Transfer ${name}`, done: 'Transfer started' },
  delete: { title: 'Delete this repository', ask: 'Delete this repository?', body: 'Removes 214 deployments, 3 domains and every environment variable. It cannot be undone.', label: 'Delete', confirm: (name: string) => `Delete ${name}`, done: 'Repository scheduled for deletion' },
  dangerDone: 'Done',
  keep: 'Keep it',
  typeToConfirm: (name: string) => `Type ${name} to confirm`,
  caseSensitive: 'Case sensitive',
};

export type SettingsWords = typeof en;
export default en;
