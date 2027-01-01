import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { readProps, type ComponentDoc } from './props.mts';

const TEMP = path.resolve(import.meta.dirname, '../../../temp');
let root: string;
let docs: Map<string, ComponentDoc>;

const FILES = {
  'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx', module: 'esnext', moduleResolution: 'bundler', noLib: false }, include: ['*.tsx'] }),
  'node_modules/el/package.json': '{"name":"el","version":"1.0.0","types":"index.d.ts"}',
  'node_modules/el/index.d.ts': 'export interface Attributes { onClick?: () => void; title?: string }\nexport declare function memo<P>(draw: (props: P) => null): (props: P) => null;\nexport declare function Foreign(props: { theirs: string }): null;',
  'values.tsx': "export const DEFAULT_TONE = 'quiet' as const;",
  'Link.tsx': `import { memo, type Attributes } from 'el';
import { DEFAULT_TONE } from './values';
export { Foreign } from 'el';
type Tone = 'quiet' | 'loud';
interface ButtonForm extends Attributes {
  /** The words. */
  label: string;
  /** Under way. */
  pending?: boolean;
  tone?: Tone;
}
interface LinkForm extends Attributes {
  /** The words. */
  label: string;
  /** Where it goes. */
  href: string;
  /** Not on a link. */
  pending?: never;
  tone?: Tone;
}
/** A button, or a link. */
export function Action({ tone = DEFAULT_TONE, ...rest }: ButtonForm | LinkForm) { return null; }
/** @default 3 */
interface CountProps { count?: number; title: string; onPick?: (id: string) => void }
export const Count = memo(function Count({ title = 'None' }: CountProps) { return null; });
export function Empty() { return null; }
export const notAComponent = (props: CountProps) => null;
export type AlsoNot = CountProps;
`,
};

before(() => {
  mkdirSync(TEMP, { recursive: true });
  root = mkdtempSync(path.join(TEMP, 'props-'));
  for (const [file, text] of Object.entries(FILES)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  docs = new Map(readProps([path.join(root, 'Link.tsx')], path.join(root, 'tsconfig.json')).map((doc) => [doc.name, doc]));
});
after(() => rmSync(root, { recursive: true, force: true }));

const prop = (component: string, name: string) => docs.get(component)?.props.find((each) => each.name === name);

test('a component is a function with a capital, whatever it is wrapped in', () => {
  assert.deepEqual([...docs.keys()].sort(), ['Action', 'Count', 'Empty', 'Foreign']);
  assert.equal(docs.get('Action')?.description, 'A button, or a link.');
  assert.deepEqual(docs.get('Empty')?.props, []);
});

test('the props of every form of a union are listed, and none that an element brings', () => {
  assert.deepEqual(docs.get('Action')?.props.map((each) => each.name).sort(), ['href', 'label', 'pending', 'tone']);
  assert.deepEqual(docs.get('Foreign')?.props, []);
});

test('a prop is required only when every form asks for it', () => {
  assert.equal(prop('Action', 'label')?.required, true);
  assert.equal(prop('Action', 'href')?.required, false);
  assert.equal(prop('Action', 'pending')?.required, false);
});

test('a type is its words, without undefined', () => {
  assert.deepEqual(prop('Action', 'tone')?.type.split(' | ').sort(), ['"loud"', '"quiet"']);
  assert.equal(prop('Action', 'pending')?.type, 'boolean');
  assert.equal(prop('Count', 'onPick')?.type, '(id: string) => void');
});

test('a default is read from the code, through a name', () => {
  assert.equal(prop('Action', 'tone')?.defaultValue, 'quiet');
  assert.equal(prop('Count', 'title')?.defaultValue, 'None');
  assert.equal(prop('Count', 'title')?.required, false);
  assert.equal(prop('Count', 'count')?.defaultValue, null);
});

test('what the forms say of a prop is said once, in the order of the source', () => {
  assert.equal(prop('Action', 'label')?.description, 'The words.');
  assert.equal(prop('Action', 'pending')?.description, 'Under way.\n\nNot on a link.');
});
