import { describe, expect, it } from 'vitest';
import { cn } from '../lib/recipe';
import { TYPE_ROLES, TYPE_SETS } from './type';

const roles = Object.entries(TYPE_ROLES);

describe('type roles', () => {
  it('sets nothing people read below 13px, in any set', () => {
    for (const [name, role] of roles) for (const set of TYPE_SETS) expect(role.size[set][0] * 16, `${name} in ${set}`).toBeGreaterThanOrEqual(13);
  });

  it('never makes a role larger in the dense set', () => {
    for (const [name, role] of roles) expect(role.size.dense[0], name).toBeLessThanOrEqual(role.size.page[0]);
  });

  it('gives capitals to the statement and the stamp only', () => {
    expect(roles.filter(([, role]) => role.capitals).map(([name]) => name)).toEqual(['title', 'stamp']);
  });
});

describe('merging a type role', () => {
  it('lets a later role replace an earlier one, and any raw type before it', () => {
    expect(cn('type-label', 'type-note')).toBe('type-note');
    expect(cn('font-mono text-xs font-bold uppercase', 'type-body')).toBe('type-body');
  });

  it('keeps the colour, and lets a part choose its strength', () => {
    expect(cn('type-note text-content-muted', 'type-strong')).toBe('type-note text-content-muted type-strong');
    expect(cn('type-strong', 'type-normal')).toBe('type-normal');
  });
});
