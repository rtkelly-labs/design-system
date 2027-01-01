import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as icons from '../icons';
import { FORM_RULES, formExceptions, scanFormRules, type FormRule } from './formRules';

const ids = (source: string) => scanFormRules(source).map((finding) => finding.ruleId);

/** For each rule, what it finds and what looks like it and is allowed. */
const CASES: Record<FormRule['id'], { finds: string[]; leaves: string[] }> = {
  radius: {
    finds: ['<i className="rounded-full" />', '<i className="rounded-[0.5rem]" />', '.a { border-radius: 0 8px; }', '<i className="sm:rounded-t-[6px]" />', '.a { border-radius: 8px; }', '.a { border-top-left-radius: 1rem }', '<i style={{ borderRadius: 8 }} />', "<i style={{ borderRadius: '50%' }} />"],
    leaves: ['<i className="rounded-lg rounded-none rounded-[0px]" />', '.a { border-radius: 0; }', '.a { border-radius: 0 !important; }', '.a { border-radius: 0px 0; }', '.a { border-radius: var(--ds-radius-none); }', '<i style={{ borderRadius: 0 }} />'],
  },
  blur: {
    finds: ['<i className="backdrop-blur-md" />', '<i className="p-2 blur" />', '<i className="backdrop-blur" />', '<i className="blur-[2px]" />', '.a { filter: blur(4px); }'],
    leaves: ['input.blur();', "target.addEventListener('blur', close);", '<i className="blur-[0px] blur-none" />', '<i onBlur={handle} />', '.a { filter: blur(0); }', '<p>a blur is wrong</p>'],
  },
  softShadow: {
    finds: ['<i className="shadow-[0_4px_12px_var(--ds-shadow-color)]" />', '<i className="drop-shadow-lg" />', '.a { box-shadow: 0 4px 12px black; }', "<i style={{ boxShadow: '0 1px 3px 0 black' }} />"],
    leaves: ['<i className="shadow-hard-md shadow-[4px_4px_0_0_var(--ds-shadow-color)]" />', '<i className="shadow-[inset_4px_0_0_0_var(--ds-accent-primary)]" />', '.a { box-shadow: 2px 2px 0 0 currentColor; }', '.a { box-shadow: var(--ds-shadow-hard-sm); }'],
  },
  gradient: {
    finds: ['<i className="bg-gradient-to-r" />', '<i className="bg-linear-to-br" />', '<i className="bg-radial" />', '<i className="hover:bg-conic" />', '<i className="bg-radial-[at_50%]" />'],
    leaves: ['.a { background: repeating-linear-gradient(45deg, var(--ds-accent-primary) 0 1px, transparent 0 6px); }'],
  },
  scrimText: {
    finds: ['<b className="bg-surface-overlay text-content-primary" />', '<b className="text-content-primary hover:bg-surface-overlay" />'],
    leaves: ['<i className="fixed inset-0 bg-surface-overlay" />', '<b className="bg-surface-raised text-content-primary" />'],
  },
  glidingLoop: {
    finds: ['<i className="animate-spin" />', '<i className="animate-pulse" />'],
    leaves: ['<i className="animate-ds-blink motion-reduce:animate-none" />', '<i className="animate-ds-spin" />'],
  },
  fontStack: {
    finds: ['.a { font-family: Inter, sans-serif; }', "<i style={{ fontFamily: 'Georgia' }} />", `<i className="[font-family:'Inter']" />`],
    leaves: [
      '.a { font-family: var(--ds-font-body); }',
      '.a { font-family: inherit; }',
      "<i style={{ fontFamily: 'var(--ds-font-mono)' }} />",
      '<i style={{ fontFamily: semanticTokens.font.mono }} />',
      `<i className="[font-family:'Big_Shoulders_Display',var(--font-display)]" />`,
      '@font-face { font-family: "DS Symbols"; }',
    ],
  },
  typedIcon: {
    finds: ['<span aria-hidden="true">✕</span>', '<button onClick={() => close()}>×</button>', `<i className="after:content-['✓']" />`, '.a::before { content: "✓"; }'],
    leaves: ['<span>3 × 4</span>', '<pre><code><span>✓</span></code></pre>', '<kbd>×</kbd>', '<span>▲ 4%</span>'],
  },
  foreignIcon: {
    finds: ["import { X } from 'lucide-react';", 'import { XMarkIcon } from "@heroicons/react/24/outline";'],
    leaves: ["import { CloseIcon } from '@umbound/design-system';"],
  },
  emojiHeading: {
    finds: ['<h2 id="a">🚀 Getting started</h2>', '## 🚀 Getting started'],
    leaves: ['<h2>Getting started</h2>', '<p>They sent 🚀</p>'],
  },
  typedCapitals: {
    finds: ['<Badge>FAILED</Badge>', '<Badge accent="danger">NEEDS YOU</Badge>', '<h2>\n  RELEASE NOTES\n</h2>', '<Tag>LIVE</Tag>'],
    leaves: ['<Badge>failed</Badge>', '<pre><span>FAILED</span></pre>', '<Tag>API</Tag>', '<Tag>HTTPS</Tag>', '<Tab>README</Tab>', '<code>SELECT</code>', '<td>INV-0412</td>'],
  },
  terminalMarks: {
    finds: ['<span>[ Save ]</span>', '<h3>// Overview</h3>', '<a href="/">> Home</a>'],
    leaves: ['<span>Save</span>', '<code>[0]</code>', '<span>[{count}]</span>'],
  },
  exclamation: {
    finds: ['<p>Your account is ready!</p>', '<Toast title="Saved!" />', "toast({ message: 'All done!' })"],
    leaves: ['<p>Your account is ready.</p>', '<i className="outline-none!" />', '{!ready && <p>Not yet</p>}'],
  },
  marketing: {
    finds: ['<p>Integrates seamlessly with your stack</p>', 'A next-generation platform'],
    leaves: ['<p>Reads the file once</p>', '<p>The next set of tokens</p>'],
  },
};

describe('scanFormRules', () => {
  it.each(FORM_RULES.map((rule) => rule.id))('%s finds what breaks it, and nothing like it', (id) => {
    for (const source of CASES[id].finds) expect(ids(source), source).toEqual([id]);
    for (const source of CASES[id].leaves) expect(ids(source), source).toEqual([]);
  });

  it('suggests only names that exist', () => {
    const theme = readFileSync(path.resolve(import.meta.dirname, '../theme.css'), 'utf8');
    const said = FORM_RULES.map((rule) => rule.fix).join(' ');
    for (const icon of said.match(/\b[A-Z]\w+Icon\b/g) ?? []) expect(Object.keys(icons)).toContain(icon);
    for (const token of said.match(/shadow-hard-\w+|animate-ds-\w+/g) ?? []) expect(theme).toContain(`--${token}:`);
  });

  it('skips a line that claims an exception, and lists it with its reason', () => {
    const source = '<i className="blur-lg" />{/* ds-allow-form: the one light */}\n<i className="blur-lg" />';
    expect(scanFormRules(source).map((finding) => finding.line)).toEqual([2]);
    expect(formExceptions(source)).toEqual([{ line: 1, reason: 'the one light' }]);
  });

  it('reads a very long line in good time', () => {
    expect(ids('x: 1, '.repeat(20_000))).toEqual([]);
  }, 1000);

  it('still finds a class on an element that shows code', () => {
    expect(ids('<pre><code className="rounded-full">SELECT</code></pre>')).toEqual(['radius']);
    expect(ids('<pre><code onClick={() => copy()} className="rounded-full">SELECT</code></pre>')).toEqual(['radius']);
  });

  it('reads an exception that is written inside code', () => {
    expect(ids('<code className="rounded-full">SELECT{/* ds-allow-form: a sample */}</code>')).toEqual([]);
  });

  it('reads a long run of spaces once', () => {
    const pattern = FORM_RULES.find((rule) => rule.id === 'exclamation')!.pattern;
    const time = (spaces: number) => {
      const source = `<p>${' '.repeat(spaces)}word</p>`;
      const from = performance.now();
      for (let turn = 0; turn < 5; turn++) expect([...source.matchAll(pattern)]).toEqual([]);
      return performance.now() - from;
    };
    time(1_000);
    expect(time(32_000)).toBeLessThan(200);
  });

  it('reads the line a finding is on', () => {
    expect(scanFormRules('const a = 1;\n\n<Badge>FAILED</Badge>')).toMatchObject([{ line: 3 }]);
  });
});
