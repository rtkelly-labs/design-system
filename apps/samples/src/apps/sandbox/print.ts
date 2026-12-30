/** Prints a drawing as the JSX that makes it, imports and all. */

import type { Piece } from './draw.ts';
import { isHandler, isPiece } from './draw.ts';

const WIDE = 100;
/** On unless they are turned off, so a `false` is worth printing. Everywhere else it is what the component does anyway. */
const ON = new Set(['focusOnAppear', 'showArea', 'wrap']);
const quoted = (text: string) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const pad = (depth: number) => '  '.repeat(depth);

function literal(value: unknown): string {
  if (typeof value === 'string') return quoted(value);
  if (isHandler(value)) return value.handler;
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  if (typeof value === 'object' && value !== null) return `{ ${Object.entries(value).map(([key, one]) => `${key}: ${literal(one)}`).join(', ')} }`;
  return String(value);
}

function attribute(name: string, value: unknown, depth: number): string {
  if (value === true) return name;
  if (typeof value === 'string' && !/["\\{}]/.test(value)) return `${name}="${value}"`;
  if (isPiece(value)) {
    const flat = element(value, 0);
    return flat.includes('\n') ? `${name}={\n${pad(depth + 1)}${element(value, depth + 1)}\n${pad(depth)}}` : `${name}={${flat}}`;
  }
  return `${name}={${literal(value)}}`;
}

/** The element without its first line's indent, which is the caller's. */
function element({ name, props, children }: Piece, depth: number): string {
  const given = Object.entries(props).filter(([key, value]) => value !== undefined && (value !== false || ON.has(key)));
  const attributes = given.map(([key, value]) => attribute(key, value, depth + 1));
  const oneLine = `<${name}${attributes.map((one) => ` ${one}`).join('')}`;
  const fits = !oneLine.includes('\n') && oneLine.length + 2 * depth < WIDE;
  const open = fits ? oneLine : `<${name}\n${attributes.map((one) => `${pad(depth + 1)}${one}\n`).join('')}${pad(depth)}`;
  if (children.length === 0) return `${open}${fits ? ' ' : ''}/>`;
  if (children.length === 1 && typeof children[0] === 'string' && fits && oneLine.length + children[0].length + 2 * depth < WIDE) return `${open}>${children[0]}</${name}>`;
  const inside = children.map((child) => `${pad(depth + 1)}${typeof child === 'string' ? child : element(child, depth + 1)}\n`).join('');
  return `${open}>\n${inside}${pad(depth)}</${name}>`;
}

function names(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) value.forEach((one) => names(one, into));
  else if (isPiece(value)) {
    if (value.name !== 'div') into.add(value.name);
    names(Object.values(value.props), into);
    names(value.children, into);
  }
  return into;
}

export function print(root: Piece): string {
  const used = [...names(root, new Set())].sort();
  const line = `import { ${used.join(', ')} } from '@rtkelly-labs/design-system';`;
  const imports = line.length <= WIDE ? line : `import {\n${used.map((name) => `  ${name},\n`).join('')}} from '@rtkelly-labs/design-system';`;
  return `${imports}\n\n${element(root, 0)}\n`;
}
