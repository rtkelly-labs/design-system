// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { componentGaps } from './component-gaps.mjs';

const REACT = `import { Component, forwardRef, memo } from 'react';`;
const gaps = (source, react = REACT) => Object.fromEntries(componentGaps(`${react}\n${source}`, 'Thing.tsx'));

const SOUND = `
import { recipe } from '../lib/recipe';
const thing = recipe({ base: 'flex' });
export function Thing({ ref, className, ...props }) {
  return <div ref={ref} {...props} className={thing({ className })} />;
}
`;

describe('component gaps', () => {
  it('finds none in a component that meets every clause', () => {
    expect(gaps(SOUND)).toEqual({ Thing: [] });
  });

  it('does not let one component answer for another in the same file', () => {
    expect(gaps(`${SOUND}
export function ThingRow({ className }) { return <p className={'flex ' + className} />; }
export const ThingCell = memo(({ ref, ...props }) => <td ref={ref} {...props} />);
`)).toEqual({ Thing: [], ThingRow: ['ref', 'recipe', 'spread'], ThingCell: ['displayName'] });
  });

  it('does not let a component answer for the one that renders it', () => {
    expect(gaps(`${SOUND}
export function Things({ label }) { return <Thing className="flex">{label}</Thing>; }
`).Things).toEqual(['ref', 'recipe', 'spread']);
  });

  it('follows a component to the function it wraps', () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
function ThingInner({ ref, className, ...props }) { return <div ref={ref} {...props} className={cn('flex', className)} />; }
export const Thing = memo(ThingInner);
`)).toEqual({ Thing: [] });
  });

  it('takes ref as a prop, and not through forwardRef', () => {
    const body = '{ return <i ref={ref} {...props} />; }';
    expect(gaps(`export function Prop({ ref, ...props }) ${body}`)).toEqual({ Prop: [] });
    expect(gaps(`export function Renamed({ ref: root, ...props }) { return <i ref={root} {...props} />; }`)).toEqual({ Renamed: [] });
    expect(gaps(`export function Dropped({ ...props }) { return <i {...props} />; }`)).toEqual({ Dropped: ['ref'] });
    expect(gaps(`export function Other({ inputRef: ref, ...props }) ${body}`)).toEqual({ Other: ['ref'] });
    expect(gaps(`export const Old = forwardRef(function Old(props, ref) ${body});`)).toEqual({ Old: ['ref'] });
    expect(gaps(`export const Both = forwardRef(function Both({ ref, ...props }) ${body});`)).toEqual({ Both: ['ref'] });
  });

  it('asks for a recipe only where a component has classes of its own', () => {
    expect(gaps(`${SOUND}
export function Bare({ ref, className, ...props }) { return <Thing ref={ref} className={className} {...props} />; }
export function Glued({ ref, className, ...props }) { return <Thing ref={ref} className={'p-2 ' + className} {...props} />; }
`)).toEqual({ Thing: [], Bare: [], Glued: ['recipe'] });
  });

  it('sees a class glued on one element beside a spread on another', () => {
    expect(gaps(`
export function Bad({ ref, className, ...props }) { return <div className={'p-2 ' + className}><span ref={ref} {...props} /></div>; }
export function Dropped({ ref, className, ...props }) { return <div ref={ref} {...props} />; }
export function Beside({ ref, ...props }) { return <div className={'p-2 ' + props.className}><span ref={ref} {...props} /></div>; }
`)).toEqual({ Bad: ['recipe'], Dropped: ['recipe'], Beside: ['recipe'] });
  });

  it("asks that the caller's class is what the recipe merges", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
export function Bad({ ref, className, ...props }) { return <div ref={ref} className={'p-2 ' + className} {...props}><i className={cn('flex', 'gap-1')} /></div>; }
`)).toEqual({ Bad: ['recipe'] });
  });

  it('knows a recipe by what it is, not by its name', () => {
    expect(gaps(`
import { recipe } from '../lib/recipe';
const style = recipe({ base: 'flex' });
export function Prop({ ref, style, className, ...props }) { return <div ref={ref} style={style} className={'p-2 ' + className} {...props} />; }
export function Called({ ref, style, className, ...props }) { return <div ref={ref} className={style({ className })} {...props} />; }
export function Named({ ref, className, ...props }) { return <div ref={ref} style={props.style} className={'p-2 ' + className} {...props} />; }
`)).toEqual({ Prop: ['recipe'], Called: ['recipe'], Named: ['recipe'] });
  });

  it('follows a recipe through a local, a helper and another file', () => {
    expect(gaps(`
import { recipe } from '../lib/recipe';
import { control } from './control';
const styles = recipe({ slots: { a: 'flex', b: 'grid' } });
const classes = (className) => styles().a({ class: className });
export function Local({ ref, b, className, ...props }) { const slots = styles(); const slot = b ? slots.b : slots.a; return <i ref={ref} className={slot({ class: className })} {...props} />; }
export function Helper({ ref, className, ...props }) { return <i ref={ref} className={classes(className)} {...props} />; }
export function Imported({ ref, className, ...props }) { return <i ref={ref} className={control().root({ class: className })} {...props} />; }
`)).toEqual({ Local: [], Helper: [], Imported: [] });
  });

  it('does not let a helper that is only mentioned answer for a component', () => {
    expect(gaps(`
function Inner({ ref, ...props }) { return <div ref={ref} {...props} />; }
export function BadWrapper({ label }) { return <div className="p-2" data-x={Inner}>{label}</div>; }
export const Wrapped = memo(Inner);
`)).toEqual({ BadWrapper: ['ref', 'recipe', 'spread'], Wrapped: [] });
  });

  it('asks a default export, a renamed one, a class and one made in the file', () => {
    expect(gaps(`${SOUND}
const Foo = () => <span />;
export default Foo;
const impl = () => <span />;
export { impl as BadRenamed };
const make = () => () => <span />;
export const BadFactory = make();
export class BadBoundary extends Component { render() { return <span />; } }
`)).toEqual({
      Thing: [],
      ...Object.fromEntries(['Foo', 'BadRenamed', 'BadFactory', 'BadBoundary'].map((name) => [name, ['ref', 'recipe', 'spread']])),
    });
  });

  it('uses the public name of a component, and its own displayName', () => {
    expect(gaps(`
const Inner = memo(({ ref, ...props }) => <i ref={ref} {...props} />);
const Other = memo(({ ref, ...props }) => <i ref={ref} {...props} />);
Other.displayName = 'PublicOther';
export { Inner as PublicName, Other as PublicOther };
`)).toEqual({ PublicName: ['displayName'], PublicOther: [] });
    expect(gaps(`export default () => <span />;`)).toEqual({ Thing: ['ref', 'recipe', 'spread'] });
    expect(gaps(`${SOUND}export default Thing;`)).toEqual({ Thing: [] });
  });

  it('asks a component that shares its name with a type', () => {
    expect(gaps(`export interface Tier { name: string }
export const Tier = () => <span />;`)).toEqual({ Tier: ['ref', 'recipe', 'spread'] });
  });

  it('asks a provider that draws something, by its own name', () => {
    expect(gaps(`${SOUND}
export const ToastProvider = ({ ref, ...props }) => <ToastContext.Provider value={1}><ol ref={ref} {...props} /></ToastContext.Provider>;
export function QuietProvider({ children }) { return <ToastContext.Provider value={1}>{children}</ToastContext.Provider>; }
`)).toEqual({ Thing: [], ToastProvider: [] });
  });

  it('leaves out providers, constants and items a parent reads as data', () => {
    expect(gaps(`${SOUND}
export function ThingProvider({ children }) { return children; }
export const THINGS = ['a'];
export const Step = () => null;
`)).toEqual({ Thing: [] });
  });

  it('asks a file that exports no component as a whole', () => {
    expect(gaps(`export function ThingProvider({ children }) { return children; }`)).toEqual({ 'Thing.tsx': ['ref', 'recipe', 'spread'] });
  });

  it("counts a spread of the caller's props, and of nothing else that sounds like it", () => {
    const thing = (body, params = '{ ref, className, ...rest }') => gaps(`
import { mergeProps } from '@base-ui/react/merge-props';
import { cn } from '../lib/recipe';
export function Spread(${params}) { ${body} }
`).Spread;
    const el = (spread) => `return <i ref={ref} className={cn('p-2', className)} {...${spread}} />;`;
    expect(thing(`const itemProps = { id: 'x' }; ${el('itemProps')}`)).toEqual(['spread']);
    expect(thing(el('rest.extra'))).toEqual(['spread']);
    expect(thing(`const itemProps = { props: {} }; ${el('itemProps.props')}`)).toEqual(['spread']);
    expect(thing(el('linkProps'), '{ ref, className, linkProps }')).toEqual(['spread']);
    expect(thing(`const Inner = (props) => <b {...props} />; return <Inner ref={ref} className={cn('p-2', className)} />;`)).toEqual(['spread']);

    expect(thing(el('others'), '{ ref, className, ...others }')).toEqual([]);
    expect(thing(`const { className, ...own } = all as Own; ${el('own')}`, '{ ref, ...all }')).toEqual([]);
    expect(thing(el('mergeProps({ onClick }, rest)'))).toEqual([]);
    expect(thing(`const rootProps = { ...rest, id: 'x' }; ${el('rootProps')}`)).toEqual([]);
  });

  it("does not let an inner component's ref, class or missing name answer for its owner", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
export function Owner({ className, ...props }) { const Inner = ({ ref, ...p }) => <i ref={ref} {...p} />; return <Inner className={cn('p-2', className)} {...props} />; }
export function Named({ ref, className, ...props }) { const Inner = memo(({ ref }) => <i ref={ref} />); return <Inner ref={ref} className={cn('p-2', className)} {...props} />; }
export function Glued({ ref, className, ...props }) { const Inner = ({ className }) => <b className={cn('p-1', className)} />; return <i ref={ref} className={'p-2 ' + className} {...props}><Inner /></i>; }
const make = () => function Made({ ref, className, ...props }) { return <i ref={ref} className={cn('p-2', className)} {...props} />; };
export const Made = make();
`)).toEqual({ Owner: ['ref'], Named: [], Glued: ['recipe'], Made: [] });
  });

  it('knows what comes from React by its import', () => {
    const body = '(({ ref, ...props }) => <i ref={ref} {...props} />);';
    expect(gaps(`export const Thing = R.memo${body}`, `import * as R from 'react';`)).toEqual({ Thing: ['displayName'] });
    expect(gaps(`export const Thing = R.memo${body}`, `import R from 'react';`)).toEqual({ Thing: ['displayName'] });
    expect(gaps(`export const Thing = still${body}`, `import { memo as still } from 'react';`)).toEqual({ Thing: ['displayName'] });
    expect(gaps(`const memo = (fn) => fn;\nexport const Thing = memo${body}`, '')).not.toEqual({ Thing: ['displayName'] });
    expect(gaps(`class Base extends Part {}\nexport class Thing extends Base { render() { return <i {...this.props} />; } }`, `import { PureComponent as Part } from 'react';`)).toEqual({ Thing: ['ref'] });
  });

  it("follows the caller's class by what it is, not by its name", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
const glue = (extra) => { cn('flex', 'gap-1'); return 'p-2 ' + extra; };
export function Renamed({ ref, className: custom, ...props }) { return <i ref={ref} className={cn('p-2', custom)} {...props} />; }
export function Handed({ ref, className: custom, ...props }) { return <Renamed ref={ref} className={custom} {...props} />; }
export function RenamedGlued({ ref, className: custom, ...props }) { return <i ref={ref} className={'p-2 ' + custom} {...props} />; }
export function Other({ ref, className, ...props }) { return <i ref={ref} className={'p-2 ' + className} {...props}><b className={cn('p-1', props.id, props.labelClassName)} /></i>; }
export function Listed({ ref, className, meta }) { return <Renamed ref={ref} className={className}><b className={cn('p-1', meta.className)} /></Renamed>; }
export function Unmerged({ ref, className, ...props }) { return <i ref={ref} className={glue(className)} {...props} />; }
`)).toEqual({ Renamed: [], Handed: [], RenamedGlued: ['recipe'], Other: ['recipe'], Listed: ['spread'], Unmerged: ['recipe'] });
  });
});
