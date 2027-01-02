import { readdirSync, readFileSync } from 'node:fs';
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
      'heading-1': ['page', 'dense'],
      status: ['page', 'dense'],
      group: ['dense'],
    });
  });
});

describe('heading levels', () => {
  const levels = (['heading-1', 'heading-2', 'heading-3', 'heading-4'] as const).map((name) => TYPE_ROLES[name]);

  it('step down in size, in every set', () => {
    for (const set of TYPE_SETS) {
      const sizes = levels.map((level) => level.size[set][0]);
      expect(sizes, set).toEqual([...new Set(sizes)].sort((a, b) => b - a));
    }
  });

  it('are never smaller than the text under them', () => {
    for (const set of TYPE_SETS) expect(levels[3]?.size[set][0], set).toBeGreaterThanOrEqual(TYPE_ROLES.body.size[set][0]);
  });

  it('replace each other when merged', () => {
    expect(cn('type-heading-3', 'type-heading-2')).toBe('type-heading-2');
  });
});

describe('a role written in the source', () => {
  it('is one that exists, because Tailwind says nothing about one that does not', () => {
    const root = path.join(process.cwd(), 'src');
    const known = new Set([...Object.keys(TYPE_ROLES), 'normal', 'strong']);
    const unknown = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => /^(components|stories)\b.*\.tsx?$/.test(file) && !/\.(test|preview)\./.test(file))
      .flatMap((file) => [...readFileSync(path.join(root, file), 'utf8').matchAll(/(?<=['"`\s:])(?<!data-slot=")type-([a-z]+(?:-\d)?)(?=['"`\s])/g)].filter(([, name]) => !known.has(name ?? '')).map(([utility]) => `${file}: ${utility}`));
    expect(unknown).toEqual([]);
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

  it('is whether a heading is hyphenated, which no heading is until it is asked for', () => {
    for (const [name] of roles) {
      if (name.startsWith('heading-')) expect(utility(name), name).toContain('hyphens: var(--ds-heading-hyphens, inherit);');
      else if (name === 'code') expect(utility(name), name).toContain('hyphens: manual;');
      else expect(utility(name), name).not.toContain('hyphen');
    }
    // The strict setup loads its own theme and not `styles.css`, and a name in code is never hyphenated there either.
    for (const file of ['theme.css', 'theme.strict.css']) expect(readFileSync(path.join(process.cwd(), 'src', file), 'utf8'), file).toContain('code, kbd, samp, pre { hyphens: manual; }');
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
