import { isSpec, isWritten, madeFrom, type Spec } from './spec.ts';

const PACKAGE = '@umbound/design-system';
/** The most items of a list that are printed. */
export const MOST = 200;
const KEY = /^[A-Za-z_$][\w$]*$/;
const text = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/[\u2028\u2029]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16)}`)}'`;

/** A value as code on one line, or on several where it would be long. */
function literal(value: unknown, indent: string): string {
  if (isWritten(value)) return value.code;
  if (typeof value === 'string') return text(value);
  if (typeof value !== 'object' || value === null) return String(value);
  const deeper = `${indent}  `;
  const list = Array.isArray(value);
  /** Code is for reading and changing. The rest of a long list is somebody's own file. */
  const kept = list ? value.slice(0, MOST) : [];
  const more = list && value.length > MOST ? `\n${deeper}// and ${new Intl.NumberFormat('en').format(value.length - MOST)} more` : '';
  const parts = (inner: string) => (list ? kept.map((item) => literal(item, inner)) : Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => `${key === '__proto__' ? "['__proto__']" : KEY.test(key) ? key : text(key)}: ${literal(item, inner)}`));
  const [open, close] = list ? ['[', ']'] : ['{ ', ' }'];
  const short = `${open}${parts(indent).join(', ')}${close}`;
  if (!more && short.length + indent.length <= 110 && !short.includes('\n')) return short;
  if (list && value.every((item) => typeof item !== 'object' || (Array.isArray(item) && item.every((one) => typeof one !== 'object')))) {
    const lines = [''];
    for (const part of parts(deeper)) { if (lines.at(-1)!.length + part.length > 100) lines.push(''); lines[lines.length - 1] += `${lines.at(-1) ? ' ' : ''}${part},`; }
    return `[\n${lines.map((line) => deeper + line).join('\n')}${more}\n${indent}]`;
  }
  return `${open.trim()}\n${parts(deeper).map((part) => `${deeper}${part},`).join('\n')}${more}\n${indent}${close.trim()}`;
}
/** The functions in a value, as they are written. */
const written = (value: unknown): string[] => (isWritten(value) ? [value.code] : typeof value === 'object' && value !== null ? Object.values(value).flatMap(written) : []);
const hasFunction = (value: unknown): boolean => isWritten(value) ? value.code.includes('=>') : typeof value === 'object' && value !== null && Object.values(value).some(hasFunction);
const words = (value: string) => (/[{}<>&]|^\s|\s$/.test(value) ? `{${text(value)}}` : value);

/** A component to paste into a project: the chart, its title and its data. */
export function codeOf(spec: Spec, title: string): string {
  const used = new Set<string>();
  const types = new Set<string>();
  const data: string[] = [];
  const names = new Map<string, number>();
  let client = false;

  const print = ({ el, props, children = [] }: Spec, indent: string): string => {
    if (/^[A-Z]/.test(el)) used.add(el);
    const attributes = Object.entries(props).map(([name, value]) => {
      if (hasFunction(value)) client = true;
      for (const [, tag] of written(value).join(' ').matchAll(/<([A-Z]\w+) /g)) used.add(tag!);
      if (typeof value === 'string' && !/["{}&\\\n]/.test(value)) return `${name}="${value}"`;
      if (value === true) return name;
      const made = madeFrom(value);
      if (made) used.add(made.uses);
      const inline = literal(value, `${indent}  `);
      if (!made && (typeof value !== 'object' || hasFunction(value) || inline.length <= 90)) return `${name}={${inline}}`;
      const again = names.get(name) ?? 0;
      names.set(name, again + 1);
      const constant = again ? `${name}${again + 1}` : name;
      const typed = made?.type ? `: ${made.type}` : el === 'DataTable' || el === 'Sparkline' ? '' : `: ${el}Props['${name}']`;
      if (typed) types.add(made?.type ? made.type.replace('[]', '') : `${el}Props`);
      data.push(`const ${constant}${typed} = ${literal(made ? made.from : value, '')};`);
      return `${name}={${made ? made.code(constant) : constant}}`;
    });
    const line = `<${[el, ...attributes].join(' ')}`;
    const open = line.length + indent.length <= 110 && !line.includes('\n') ? line : `<${el}\n${attributes.map((attribute) => `${indent}  ${attribute}`).join('\n')}\n${indent}`;
    if (children.length === 0) return `${open}${open.endsWith(indent) && open !== line ? '' : ' '}/>`;
    return `${open}>\n${children.map((child) => `${indent}  ${isSpec(child) ? print(child, `${indent}  `) : words(child)}`).join('\n')}\n${indent}</${el}>`;
  };

  const chart = title ? print({ el: 'section', props: {}, children: [{ el: 'h3', props: { className: 'm-0 mb-4 type-heading-3' }, children: [title] }, spec] }, '    ') : print(spec, '    ');
  const imports = `import { ${[...[...used].sort(), ...[...types].sort().map((type) => `type ${type}`)].join(', ')} } from '${PACKAGE}';`;
  return `${client ? "'use client';\n\n" : ''}${imports}\n\n${data.length > 0 ? `${data.join('\n\n')}\n\n` : ''}export function Chart() {\n  return (\n    ${chart}\n  );\n}\n`;
}
