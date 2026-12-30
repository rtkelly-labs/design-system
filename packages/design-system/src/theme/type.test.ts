import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cn } from '../lib/recipe';
import { TYPE_ROLES, TYPE_ROLE_FIELDS, TYPE_SETS } from './type';

const roles = Object.entries(TYPE_ROLES);

describe('type roles', () => {
  it('sets nothing people read below 13px, in any set', () => {
    for (const [name, role] of roles) for (const set of TYPE_SETS) expect(role.size[set][0] * 16, `${name} in ${set}`).toBeGreaterThanOrEqual(13);
  });

  it('never makes a role larger in the dense set', () => {
    for (const [name, role] of roles) expect(role.size.dense[0], name).toBeLessThanOrEqual(role.size.page[0]);
  });

  it('leaves every line room for a taller font to be swapped in', () => {
    for (const [name, role] of roles) for (const set of TYPE_SETS) expect(role.size[set][1], `${name} in ${set}`).toBeGreaterThanOrEqual(1.15);
  });

  it('gives capitals to a title, a status, and a group label on a page you work in', () => {
    expect(Object.fromEntries(roles.filter(([, role]) => role.capitals).map(([name, role]) => [name, role.capitals]))).toEqual({
      title: ['page', 'dense'],
      status: ['page', 'dense'],
      group: ['dense'],
    });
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

describe('what a consumer can change', () => {
  const css = readFileSync(path.join(process.cwd(), 'src/theme.css'), 'utf8');
  const utility = (name: string) => css.match(new RegExp(`@utility type-${name} \\{([^}]*)\\}`))?.[1] ?? '';

  it('is every field of every role, each through a variable of its own', () => {
    const fixed = roles.flatMap(([name]) => TYPE_ROLE_FIELDS.filter((field) => !utility(name).includes(`var(--ds-role-${name}-${field}, `)).map((field) => `${name} ${field}`));
    expect(fixed).toEqual([]);
  });

  it('is never pinned on :root, where a container could not swap it', () => {
    const root = [...css.matchAll(/:root[^{]*\{([^}]*)\}/g)].map((m) => m[1]).join('');
    expect(root).not.toContain('--ds-role-');
  });

  it('reaches a heading or code tag, whose font styles.css forces', () => {
    for (const [name] of roles) for (const property of ['font-family', 'word-spacing']) expect(utility(name), `${name} ${property}`).toMatch(new RegExp(`${property}: [^;]* !important;`));
    expect(utility('strong')).not.toContain('font-family');
  });
});
