import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { TYPE_ROLES } from '../theme/type';
import { ROLE_ONLY_RULES, TYPE_RULES, scanTypeRules, typeExceptions } from './typeRules';

const ids = (source: string) => scanTypeRules(source).map((finding) => finding.ruleId);

describe('scanTypeRules with rolesOnly', () => {
  const strict = (source: string) => scanTypeRules(source, { rolesOnly: true }).map((finding) => finding.match);

  it('finds every face, weight and size that is not asked for by role', () => {
    const raw = ['font-mono', 'font-sans', 'font-regular', 'font-medium', 'font-semibold', 'font-bold', 'font-extrabold', 'font-black',
      'font-[550]', 'font-[Georgia]', 'font-[var(--mine)]', 'font-(--mine)', 'text-sm', 'text-body', 'text-hero'];
    for (const name of raw) {
      expect(strict(`<p className="p-2 ${name} m-0" />`)).toEqual([name]);
      expect(strict(`<p className="[&_b]:${name}" />`)).toEqual([name]);
    }
  });

  it('passes the roles, a variable with a similar name, and a colour', () => {
    expect(strict('<p className="type-label strong:type-strong [&_b]:type-normal tabular-nums text-control text-content-primary" />')).toEqual([]);
    expect(strict("const face = 'var(--ds-font-mono)'; const weight = 'var(--font-weight-bold)';")).toEqual([]);
    expect(strict('<p className="font-monolith text-body-muted my-font-bold" />')).toEqual([]);
  });
});

describe('scanTypeRules', () => {
  it('passes every role, and every step and weight of the scale', () => {
    const roles = [...Object.keys(TYPE_ROLES), 'strong', 'normal'];
    const steps = ['caption', 'body', 'lead', 'title', 'display', 'hero'];
    const weights = ['regular', 'bold', 'black'];
    const classes = [...roles.map((r) => `type-${r}`), ...steps.map((s) => `text-${s}`), ...weights.map((w) => `font-${w}`)].join(' ');
    expect(ids(`<p className="${classes}" />`)).toEqual([]);
  });

  it('suggests only names the stylesheet has', () => {
    const theme = readFileSync(path.resolve(import.meta.dirname, '../theme.css'), 'utf8');
    const named = [...TYPE_RULES, ...ROLE_ONLY_RULES].flatMap(({ fix }) => fix.match(/--ds-[\w-]+|(?<![\w-])(?:type|font)-(?!size|weight)[\w-]+/g) ?? []);
    expect(named.length).toBeGreaterThan(20);
    const missing = named.filter((name) =>
      name.startsWith('--') ? !theme.includes(`${name}:`)
      : name.startsWith('type-') ? !theme.includes(`@utility ${name} `)
      : !theme.includes(`--font-weight-${name.slice('font-'.length)}:`));
    expect(missing).toEqual([]);
  });

  it("finds Tailwind's default sizes, and only as whole utilities", () => {
    expect(ids('<p className="text-sm md:text-2xl" />')).toEqual(['tailwindSize', 'tailwindSize']);
    // A colour role that happens to start with a size name is not a size.
    expect(ids('<p className="text-base-content text-sm-muted" />')).toEqual([]);
  });

  it('finds the weights the scale does not carry', () => {
    expect(ids('<b className="font-medium font-extrabold font-semibold font-bold" />')).toEqual([
      'tailwindWeight',
      'tailwindWeight',
      'tailwindWeight',
    ]);
  });

  it('finds arbitrary sizes, weights and leading, but not an arbitrary colour', () => {
    expect(ids('<p className="text-[13px] text-[0.7rem] font-[550] leading-[1.1]" />')).toEqual([
      'arbitraryType',
      'arbitraryType',
      'arbitraryType',
      'arbitraryType',
    ]);
    expect(ids('<p className="text-[var(--ds-text-primary)]" />')).toEqual([]);
  });

  it('finds a size or weight written as a CSS value, and passes the tokens', () => {
    expect(ids('.a { font-size: 13px; font-weight: 650; }')).toEqual(['cssSize', 'cssWeight']);
    expect(ids('.a { font-size: var(--ds-type-body); font-weight: var(--ds-weight-bold); }')).toEqual([]);
    expect(ids('.a { font-size: inherit; font-weight: inherit; }')).toEqual([]);
  });

  it('passes font-size: 0, the hidden-text idiom', () => {
    expect(ids('.sr { font-size: 0; }')).toEqual([]);
    expect(ids('  font-size: 0')).toEqual([]);
  });

  it('finds a declaration however it is spaced, or under a selector that starts with *', () => {
    expect(ids('.a { font-size : 13px; font-weight : 600; }')).toEqual(['cssSize', 'cssWeight']);
    expect(ids('.a { font : 13px serif; }')).toEqual(['cssShorthand']);
    expect(ids('* { font-size: 13px; }')).toEqual(['cssSize']);
    expect(ids('*, *::before { font-size: 13px; }')).toEqual(['cssSize']);
    const broken = '.a {\n  font-size:\n    13px;\n}\n.b { font-weight: 600; }';
    expect(scanTypeRules(broken).map((f) => [f.ruleId, f.line])).toEqual([['cssSize', 2], ['cssWeight', 5]]);
    expect(ids('.a { font-size:\n var(--ds-type-body); }')).toEqual([]);
  });

  it('passes a token in an arbitrary utility, and only a token', () => {
    expect(ids('<p className="text-[length:var(--ds-type-body)] leading-[var(--ds-leading-body)]" />')).toEqual([]);
    expect(ids('<p className="text-[length:var(--mine)] leading-[calc(var(--ds-leading-body)*2)]" />')).toEqual(['arbitraryType', 'arbitraryType']);
  });

  it('reads an inline style as it reads CSS: a keyword is a value, and zero hides text', () => {
    expect(ids("<p style={{ fontWeight: 'bold' }} />")).toEqual(['inlineStyle']);
    expect(ids("<p style={{ fontSize: 'small' }} />")).toEqual(['inlineStyle']);
    expect(ids("<p style={{ fontSize: 0 }} /><p style={{ fontSize: '0px' }} />")).toEqual([]);
    expect(ids("<p style={{ fontSize: 0.5 }} />")).toEqual(['inlineStyle']);
    expect(ids("const loud = fontWeight === 'bold';")).toEqual([]);
  });

  it('finds a font shorthand that writes its size or weight', () => {
    expect(ids('.a { font: 10px var(--ds-font-mono); }')).toEqual(['cssShorthand']);
    expect(ids('.a { font: 600 var(--ds-type-body) var(--ds-font-body); }')).toEqual(['cssShorthand']);
    expect(ids('.a { font: var(--ds-weight-bold) var(--ds-type-body)/var(--ds-leading-body) var(--ds-font-body); }')).toEqual(
      [],
    );
    expect(ids('.a { font: inherit; }')).toEqual([]);
  });

  it('finds inline fontSize and fontWeight, and reports the whole value', () => {
    const findings = scanTypeRules("<p style={{ fontSize: '0.7rem', fontWeight: 800 }} />");
    expect(findings.map((f) => [f.ruleId, f.match])).toEqual([
      ['inlineStyle', "fontSize: '0.7rem"],
      ['inlineStyle', 'fontWeight: 800'],
    ]);
    expect(ids("<p style={{ fontSize: 'var(--ds-type-body)' }} />")).toEqual([]);
  });

  it('ignores @font-face, and keeps line numbers pointing at the source', () => {
    const css = [
      '@font-face {',
      '  font-family: Mono;',
      '  font-weight: 600 900;',
      '}',
      '.a { font-size: 9px; }',
    ].join('\n');
    expect(scanTypeRules(css).map((f) => [f.ruleId, f.line])).toEqual([['cssSize', 5]]);
  });

  it('ignores comment lines, which name the forbidden patterns in prose', () => {
    expect(ids('// never write text-sm here\n * or font-size: 13px')).toEqual([]);
  });

  it('reads the code after a comment that ends on the same line', () => {
    expect(ids('/* reset */ .a { font-size: 13px; }')).toEqual(['cssSize']);
    expect(ids('/* text-sm\n * text-lg */ .a { font-weight: 600; }')).toEqual(['cssWeight']);
    expect(ids('/** never text-sm */')).toEqual([]);
    expect(ids('/* reset */ /* font-size: 13px; */')).toEqual([]);
    expect(ids('/* reset */ /* text-sm */ .a { font-size: 13px; }')).toEqual(['cssSize']);
    expect(ids('/* reset */ /* text-sm\n * text-lg */ // font-size: 13px')).toEqual([]);
    expect(ids('/* ds-allow-type: parity */ .a { font-size: 13px; }')).toEqual([]);
  });

  it('skips a line that claims an exception, and lists it with its reason', () => {
    const css = '.chip { font-size: 11px; } /* ds-allow-type: matches GitHub label chips */';
    expect(ids(css)).toEqual([]);
    expect(typeExceptions(css)).toEqual([{ line: 1, reason: 'matches GitHub label chips' }]);
  });

  it('lists an exception with no reason as having none, so a gate can reject it', () => {
    expect(typeExceptions('.a { font-size: 11px; } /* ds-allow-type: */')).toEqual([{ line: 1, reason: '' }]);
  });
});
