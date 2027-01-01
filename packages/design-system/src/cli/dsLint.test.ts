import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FORM_RULES } from '../lib/formRules';
import { citeIntent } from '../lib/intents';
import { OVERRIDE_RULES } from '../lib/overrideRules';
import { TOKEN_RULES } from '../lib/tokenRules';
import { ROLE_ONLY_RULES, TYPE_RULES } from '../lib/typeRules';
import { lintSource, main } from './dsLint';

describe('lintSource', () => {
  it('runs every kind by default, and one when asked', () => {
    const source = '.a { font-size: 10px; } <p className="text-sm bg-red-500 rounded-full" style={{ "--ds-space-1": 0 }} />';
    const all = lintSource('a.tsx', source).findings.map((f) => f.family);
    expect(new Set(all)).toEqual(new Set(['type', 'tokens', 'form', 'overrides']));
    expect(lintSource('a.tsx', source, ['type']).findings.every((f) => f.family === 'type')).toBe(true);
  });

  it('carries the fix with each finding', () => {
    const [finding] = lintSource('a.css', '.a { font-weight: 650; }', ['type']).findings;
    expect(finding).toMatchObject({ file: 'a.css', line: 1, ruleId: 'cssWeight' });
    expect(finding.fix).toContain('--ds-weight-');
    expect(finding.intent).toBe('type');
  });
});

describe('colours', () => {
  const colours = (file: string, source: string) => lintSource(file, source, ['tokens']).findings.map((f) => f.match);

  it('finds a hex colour in a style, a class or a string', () => {
    expect(colours('a.css', '.a { color: #fff; border: 1px solid #333; background: linear-gradient(#000, #abc123) }')).toEqual(['#fff', '#333', '#000', '#abc123']);
    expect(colours('a.tsx', `<p className="bg-[#fff]" style={{ color: '#525' }} />`)).toEqual(['#fff', '#525']);
    expect(colours('a.mdx', `<p style={{ color: '#525' }} />`)).toEqual(['#525']);
    expect(colours('a.ts', "a = '1px solid #333'; b = `0 0 ${blur}px #444`; c = 'none #555'; d = 'fixed #666'")).toEqual(['#333', '#444', '#555', '#666']);
  });

  it('leaves alone a # that is not a colour', () => {
    expect(colours('a.tsx', '<p>It&#8217;s &#169; &#x2019;</p>')).toEqual([]);
    expect(colours('a.tsx', '<a href="#add" /><a href={"/docs#fade"} /><rect fill="url(#fade)" />')).toEqual([]);
    expect(colours('a.ts', 'const x = 1; // see #525\nconst y = 2; /* #526 */')).toEqual([]);
    expect(colours('a.css', '#add { margin: 0 }\n#add-item, .b { margin: 0 }')).toEqual([]);
    expect(colours('a.mdx', 'Fixed in #525 (and #526).')).toEqual([]);
    expect(colours('a.tsx', `<a aria-label="See issue #525" />; toast('Fixed in #526')`)).toEqual([]);
  });

  it('still reads the code before a comment, and a link in a string', () => {
    expect(colours('a.ts', "const ink = '#fff'; // see #525")).toEqual(['#fff']);
    expect(colours('a.ts', "const a = 'https://x.dev'; const ink = '#fff';")).toEqual(['#fff']);
  });
});

/** The repository's gitignored `temp/`, where scratch files go (AGENTS.md rule 11). */
const TEMP = path.resolve(import.meta.dirname, '../../../../temp');

describe('main', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });
  const tree = (files: Record<string, string>) => {
    mkdirSync(TEMP, { recursive: true });
    dir = mkdtempSync(path.join(TEMP, 'ds-lint-'));
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      writeFileSync(path.join(dir, name), text);
    }
    return dir;
  };
  const run = (...argv: string[]) => {
    const out: string[] = [];
    const code = main(argv, (line) => out.push(line), (line) => out.push(line));
    return { code, out: out.join('\n') };
  };

  it('exits 0 on a clean tree', () => {
    const root = tree({ 'app.css': '.a { font-size: var(--ds-type-body); }' });
    expect(run(root).code).toBe(0);
  });

  it('exits 1 on any finding, because a consumer’s budget is zero', () => {
    const root = tree({ 'app.css': '.a { font: 10px var(--ds-font-mono); }' });
    const { code, out } = run('--only', 'type', root);
    expect(code).toBe(1);
    expect(out).toContain('[type/cssShorthand]');
  });

  it('skips node_modules and build output', () => {
    const root = tree({ 'node_modules/x/a.css': '.a { font-size: 9px; }', 'dist/a.css': '.a { font-size: 9px; }' });
    expect(run(root).code).toBe(0);
  });

  it('leaves plain Markdown alone, where a number after # is an issue', () => {
    const { code, out } = run(tree({ 'NOTES.md': 'Fixed in #525.', 'page.mdx': '<p className="text-sm" />' }));
    expect(code).toBe(1);
    expect(out).toContain('page.mdx:1');
    expect(out).not.toContain('NOTES.md');
  });

  it('fails an exception with no reason, and lists one with a reason', () => {
    const ok = tree({ 'a.css': '.a { font-size: 11px; } /* ds-allow-type: GitHub chip parity */' });
    const listed = run('--exceptions', ok);
    expect(listed.code).toBe(0);
    expect(listed.out).toContain('GitHub chip parity');
    rmSync(ok, { recursive: true, force: true });
    const bare = tree({ 'a.css': '.a { font-size: 11px; } /* ds-allow-type: */' });
    expect(run(bare).code).toBe(1);
  });

  it('refuses every inline exception when they are turned off, reason or not', () => {
    const root = tree({ 'a.css': '.a { font-size: 11px; } /* ds-allow-type: GitHub chip parity */' });
    const { code, out } = run('--no-inline-exceptions', root);
    expect(code).toBe(1);
    expect(out).toContain('ds-allow-type: is not accepted here');
  });

  it('takes a form exception with a reason, and not one without', () => {
    expect(run('--only', 'form', tree({ 'a.tsx': '<i className="blur-lg" />{/* ds-allow-form: the one light */}' })).code).toBe(0);
    rmSync(dir, { recursive: true, force: true });
    const { code, out } = run('--only', 'form', tree({ 'a.tsx': '<i className="blur-lg" />{/* ds-allow-form: */}' }));
    expect(code).toBe(1);
    expect(out).toContain('ds-allow-form: needs a reason');
  });

  it('excuses a finding recorded in the exceptions file, and nothing else', () => {
    const root = tree({ 'web/a.css': '.a { font-size: 11px; }\n.b { font-weight: 650; }' });
    const file = path.join(root, 'exceptions.json');
    const rel = path.relative(process.cwd(), path.join(root, 'web/a.css')).split(path.sep).join('/');
    writeFileSync(file, JSON.stringify([{ file: rel, match: 'font-size: 11px', reason: 'GitHub chip parity' }]));
    const { code, out } = run('--only', 'type', '--exceptions-file', file, root);
    expect(code).toBe(1);
    expect(out).toContain('font-weight: 650');
    expect(out).not.toContain('font-size: 11px  [');
  });

  it('fails an exceptions-file entry with no reason, or one that excuses nothing', () => {
    const root = tree({ 'a.css': '.a { font-size: var(--ds-type-body); }' });
    const file = path.join(root, 'exceptions.json');
    writeFileSync(
      file,
      JSON.stringify([
        { file: 'gone.css', match: 'font-size: 9px', reason: 'old' },
        { file: 'a.css', match: 'x', reason: '' },
      ]),
    );
    const { code, out } = run('--exceptions-file', file, path.join(root, 'a.css'));
    expect(code).toBe(1);
    expect(out).toContain('excuses nothing any more');
    expect(out).toContain('needs a reason');
  });

  it('excuses exactly as many findings as an entry counts', () => {
    const root = tree({ 'a.css': '.a { font-size: 11px; }\n.b { font-size: 11px; }' });
    const file = path.join(root, 'exceptions.json');
    const rel = path.relative(process.cwd(), path.join(root, 'a.css')).split(path.sep).join('/');
    const counted = (count: number) => {
      writeFileSync(file, JSON.stringify([{ file: rel, match: 'font-size: 11px', count, reason: 'GitHub chip parity' }]));
      return run('--exceptions-file', file, root);
    };
    expect(counted(2).code).toBe(0);
    expect(counted(1)).toMatchObject({ code: 1, out: expect.stringContaining('says "count": 1, and there are 2') });
    expect(counted(3).code).toBe(1);
  });

  it('lists the findings of a rule once, and then only shrinks the list', () => {
    const root = tree({ 'a.css': '.a { font-size: 11px }\n.b { font-size: 11px }\n[data-slot=button] { color: red }' });
    const file = path.join(root, 'exceptions.json');
    const entries = () => JSON.parse(readFileSync(file, 'utf8')) as { match: string; count: number; reason: string }[];
    const adopt = (...only: string[]) => run('--exceptions-file', file, '--adopt', 'here before the check', ...only, root);

    expect(adopt('--only', 'type').code).toBe(0);
    expect(entries()).toHaveLength(1);
    expect(adopt('--only', 'overrides').code).toBe(0);
    expect(entries()).toMatchObject([
      { match: 'font-size: 11px', count: 2, reason: 'here before the check' },
      { match: '[data-slot=button] { color }', count: 1 },
    ]);
    expect(adopt().code).toBe(0);
    expect(entries()).toHaveLength(2);

    // One fixed and one new: the count comes down, the entry with nothing left goes, and the new one still fails.
    writeFileSync(path.join(root, 'a.css'), '.a { font-size: 11px; font-weight: 650 }');
    expect(run('--exceptions-file', file, root).code).toBe(1);
    const before = entries();
    expect(adopt().code).toBe(1);
    expect(entries().slice(0, 2)).toEqual(before);
    expect(entries()[2]).toMatchObject({ match: 'font-weight: 650', rule: 'cssWeight' });
    writeFileSync(path.join(root, 'b.css'), '.b { font-size: 12px }');
    expect(adopt()).toMatchObject({ code: 2, out: expect.stringContaining('lists cssSize already') });
    rmSync(path.join(root, 'b.css'));
    const pruned = run('--exceptions-file', file, '--prune', root);
    expect(pruned.code).toBe(0);
    const entry = { file: expect.any(String), reason: 'here before the check', count: 1 };
    expect(entries()).toEqual([{ ...entry, match: 'font-size: 11px', rule: 'cssSize' }, { ...entry, match: 'font-weight: 650', rule: 'cssWeight' }]);
  });

  it('says nothing of an entry for a file it was not asked to read', () => {
    const root = tree({ 'a.css': '.a { font-size: 11px }', 'b.css': '.b { font-size: 12px }' });
    const file = path.join(root, 'exceptions.json');
    run('--exceptions-file', file, '--adopt', 'here before the check', root);
    const before = readFileSync(file, 'utf8');
    expect(run('--exceptions-file', file, '--prune', path.join(root, 'a.css')).code).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(before);
    writeFileSync(path.join(root, 'c.css'), '.c { font-size: 13px }');
    expect(run('--exceptions-file', file, '--adopt', 'again', path.join(root, 'c.css')).code).toBe(2);
    rmSync(path.join(root, 'c.css'));
    rmSync(path.join(root, 'b.css'));
    expect(run('--exceptions-file', file, root)).toMatchObject({ code: 1, out: expect.stringContaining('excuses nothing any more') });
  });

  it('keeps an entry for a rule that only --roles-only runs', () => {
    const root = tree({ 'a.tsx': '<b className="font-mono" />' });
    const file = path.join(root, 'exceptions.json');
    run('--roles-only', '--exceptions-file', file, '--adopt', 'here before the check', root);
    const before = readFileSync(file, 'utf8');
    expect(run('--exceptions-file', file, root).code).toBe(0);
    expect(run('--exceptions-file', file, '--prune', root).code).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(before);
    expect(run('--roles-only', '--exceptions-file', file, root).code).toBe(0);
  });

  it('finds a part that is drawn in a portal', () => {
    const { out } = run(tree({ 'a.css': '[data-slot=modal] { padding: 0 } [data-slot=menu-item] { padding: 0 } [data-slot=toast] { padding: 0 }' }));
    expect(out).toContain('3 finding(s)');
  });

  it('prints every rule it can report', () => {
    const { code, out } = run('--rules');
    expect(code).toBe(0);
    for (const rule of [...TYPE_RULES, ...ROLE_ONLY_RULES, ...TOKEN_RULES, ...FORM_RULES, ...OVERRIDE_RULES]) {
      expect(out).toContain(`${rule.id}: ${rule.label}\n    ${rule.fix}\n    Why: ${citeIntent(rule.intent)}`);
    }
  });

  it('refuses the scale without a role only when asked', () => {
    const root = tree({ 'a.tsx': '<b className="font-mono font-bold text-body" />' });
    expect(run(root).code).toBe(0);
    const { code, out } = run('--only', 'type', '--roles-only', root);
    expect(code).toBe(1);
    expect(out).toContain('3 finding(s)');
  });

  it('exits 2, with a sentence, when it was asked for something it cannot do', () => {
    const root = tree({ 'a.css': '.a { margin: 0 }', 'bad.json': '{' });
    const says = (text: RegExp, ...argv: string[]) => {
      const { code, out } = run(...argv);
      expect([code, out]).toEqual([2, expect.stringMatching(text)]);
    };
    says(/name at least one/);
    says(/--only takes/, '--only', 'colour', root);
    says(/--exceptions-file needs a path/, root, '--exceptions-file');
    says(/--exceptions-file needs a path/, '--exceptions-file', '--exceptions', root);
    says(/--exceptions-file needs a path/, '--exceptions-file=', root);
    says(/--bogus/, '--bogus', root);
    says(/nope does not exist/, path.join(root, 'nope'));
    says(/gone\.json does not exist/, '--exceptions-file', path.join(root, 'gone.json'), root);
    says(/bad\.json/, '--exceptions-file', path.join(root, 'bad.json'), root);
  });

  it('says what the broken rule enforces, and where the reasons are', () => {
    const { code, out } = run(tree({ 'why.tsx': '<div className="rounded-full" />' }));
    expect(code).toBe(1);
    expect(out).toContain('Why: Edges are drawn (DESIGN.md §1)');
    expect(out).toContain('/DESIGN.md');
  });

  it('skips a link that leads nowhere', () => {
    const root = tree({ 'a.css': '.a { margin: 0 }' });
    symlinkSync(path.join(root, 'gone.css'), path.join(root, 'link.css'));
    expect(run(root).code).toBe(0);
  });

  it('reads the same files whether one is named or its directory is', () => {
    const root = tree({ 'NOTES.md': 'Fixed in #525, text-sm' });
    expect(run(path.join(root, 'NOTES.md')).code).toBe(0);
  });

  it('keeps an exception for the kind it was not asked about', () => {
    const root = tree({ 'a.css': '.a { font-size: 11px; }' });
    const file = path.join(root, 'exceptions.json');
    const rel = path.relative(process.cwd(), path.join(root, 'a.css')).split(path.sep).join('/');
    writeFileSync(file, JSON.stringify([{ file: rel, match: 'font-size: 11px', reason: 'GitHub chip parity' }]));
    expect(run('--exceptions-file', file, root).code).toBe(0);
    expect(run('--only', 'tokens', '--exceptions-file', file, root).code).toBe(0);
  });
});
