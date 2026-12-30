// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { componentGaps } from './component-gaps.mjs';

const REACT = `import { Component, forwardRef, memo } from 'react';`;
const gaps = (source, react = REACT) => Object.fromEntries(componentGaps(`${react}\n${source}`, 'Thing.tsx'));

const SOUND = `
import { recipe } from '../lib/recipe';
const thing = recipe({ base: 'flex' });
export const Thing = forwardRef(function Thing({ className, ...props }, ref) {
  return <div ref={ref} {...props} className={thing({ className })} />;
});
`;

describe('component gaps', () => {
  it('finds none in a component that meets every clause', () => {
    expect(gaps(SOUND)).toEqual({ Thing: [] });
  });

  it('does not let one component answer for another in the same file', () => {
    expect(gaps(`${SOUND}
export function ThingRow({ className }) { return <p className={'flex ' + className} />; }
export const ThingCell = forwardRef((props, ref) => <td ref={ref} {...props} />);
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
function ThingInner({ className, ...props }, ref) { return <div ref={ref} {...props} className={cn('flex', className)} />; }
export const Thing = forwardRef(ThingInner);
Thing.displayName = 'Thing';
`)).toEqual({ Thing: [] });
  });

  it('asks for a recipe only where a component has classes of its own', () => {
    expect(gaps(`${SOUND}
export const Bare = forwardRef(function Bare({ className, ...props }, ref) { return <Thing ref={ref} className={className} {...props} />; });
export const Glued = forwardRef(function Glued({ className, ...props }, ref) { return <Thing ref={ref} className={'p-2 ' + className} {...props} />; });
`)).toEqual({ Thing: [], Bare: [], Glued: ['recipe'] });
  });

  it('sees a class glued on one element beside a spread on another', () => {
    expect(gaps(`
export const Bad = forwardRef(function Bad({ className, ...props }, ref) { return <div className={'p-2 ' + className}><span ref={ref} {...props} /></div>; });
export const Dropped = forwardRef(function Dropped({ className, ...props }, ref) { return <div ref={ref} {...props} />; });
export const Beside = forwardRef(function Beside(props, ref) { return <div className={'p-2 ' + props.className}><span ref={ref} {...props} /></div>; });
`)).toEqual({ Bad: ['recipe'], Dropped: ['recipe'], Beside: ['recipe'] });
  });

  it("asks that the caller's class is what the recipe merges", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
export const Bad = forwardRef(function Bad({ className, ...props }, ref) { return <div ref={ref} className={'p-2 ' + className} {...props}><i className={cn('flex', 'gap-1')} /></div>; });
`)).toEqual({ Bad: ['recipe'] });
  });

  it('knows a recipe by what it is, not by its name', () => {
    expect(gaps(`
import { recipe } from '../lib/recipe';
const style = recipe({ base: 'flex' });
export const Prop = forwardRef(function Prop({ style, className, ...props }, ref) { return <div ref={ref} style={style} className={'p-2 ' + className} {...props} />; });
export const Called = forwardRef(function Called({ style, className, ...props }, ref) { return <div ref={ref} className={style({ className })} {...props} />; });
export const Named = forwardRef(function Named({ className, ...props }, ref) { return <div ref={ref} style={props.style} className={'p-2 ' + className} {...props} />; });
`)).toEqual({ Prop: ['recipe'], Called: ['recipe'], Named: ['recipe'] });
  });

  it('follows a recipe through a local, a helper and another file', () => {
    expect(gaps(`
import { recipe } from '../lib/recipe';
import { control } from './control';
const styles = recipe({ slots: { a: 'flex', b: 'grid' } });
const classes = (className) => styles().a({ class: className });
export const Local = forwardRef(function Local({ b, className, ...props }, ref) { const slots = styles(); const slot = b ? slots.b : slots.a; return <i ref={ref} className={slot({ class: className })} {...props} />; });
export const Helper = forwardRef(function Helper({ className, ...props }, ref) { return <i ref={ref} className={classes(className)} {...props} />; });
export const Imported = forwardRef(function Imported({ className, ...props }, ref) { return <i ref={ref} className={control().root({ class: className })} {...props} />; });
`)).toEqual({ Local: [], Helper: [], Imported: [] });
  });

  it('does not let a helper that is only mentioned answer for a component', () => {
    expect(gaps(`
const Inner = forwardRef(function Inner(props, ref) { return <div ref={ref} {...props} />; });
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
const Inner = forwardRef((props, ref) => <i ref={ref} {...props} />);
const Other = forwardRef((props, ref) => <i ref={ref} {...props} />);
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
export const ToastProvider = forwardRef((props, ref) => <ToastContext.Provider value={1}><ol ref={ref} {...props} /></ToastContext.Provider>);
ToastProvider.displayName = 'ToastProvider';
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
    const thing = (body, params = '{ className, ...rest }') => gaps(`
import { mergeProps } from '@base-ui/react/merge-props';
import { cn } from '../lib/recipe';
export const Spread = forwardRef(function Spread(${params}, ref) { ${body} });
`).Spread;
    const el = (spread) => `return <i ref={ref} className={cn('p-2', className)} {...${spread}} />;`;
    expect(thing(`const itemProps = { id: 'x' }; ${el('itemProps')}`)).toEqual(['spread']);
    expect(thing(el('rest.extra'))).toEqual(['spread']);
    expect(thing(`const itemProps = { props: {} }; ${el('itemProps.props')}`)).toEqual(['spread']);
    expect(thing(el('linkProps'), '{ className, linkProps }')).toEqual(['spread']);
    expect(thing(`const Inner = (props) => <b {...props} />; return <Inner ref={ref} className={cn('p-2', className)} />;`)).toEqual(['spread']);

    expect(thing(el('others'), '{ className, ...others }')).toEqual([]);
    expect(thing(`const { className, ...own } = all as Own; ${el('own')}`, 'all')).toEqual([]);
    expect(thing(el('mergeProps({ onClick }, rest)'))).toEqual([]);
    expect(thing(`const rootProps = { ...rest, id: 'x' }; ${el('rootProps')}`)).toEqual([]);
  });

  it("does not let an inner component's ref, class or missing name answer for its owner", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
export function Owner({ className, ...props }) { const Inner = forwardRef(function Inner(p, ref) { return <i ref={ref} {...p} />; }); return <Inner className={cn('p-2', className)} {...props} />; }
export const Named = forwardRef(function Named({ className, ...props }, ref) { const Inner = forwardRef((p, r) => <i ref={r} />); return <Inner ref={ref} className={cn('p-2', className)} {...props} />; });
export const Glued = forwardRef(function Glued({ className, ...props }, ref) { const Inner = ({ className }) => <b className={cn('p-1', className)} />; return <i ref={ref} className={'p-2 ' + className} {...props}><Inner /></i>; });
const make = () => forwardRef(function Made({ className, ...props }, ref) { return <i ref={ref} className={cn('p-2', className)} {...props} />; });
export const Made = make();
`)).toEqual({ Owner: ['ref'], Named: [], Glued: ['recipe'], Made: [] });
  });

  it('knows what comes from React by its import', () => {
    const body = `(function Thing(props, ref) { return <i ref={ref} {...props} />; });`;
    expect(gaps(`export const Thing = R.forwardRef${body}`, `import * as R from 'react';`)).toEqual({ Thing: [] });
    expect(gaps(`export const Thing = R.forwardRef${body}`, `import R from 'react';`)).toEqual({ Thing: [] });
    expect(gaps(`export const Thing = withRef${body}`, `import { forwardRef as withRef } from 'react';`)).toEqual({ Thing: [] });
    expect(gaps(`const forwardRef = (fn) => fn;\nexport const Thing = forwardRef${body}`, '').Thing).not.toEqual([]);
    expect(gaps(`class Base extends Part {}\nexport class Thing extends Base { render() { return <i {...this.props} />; } }`, `import { PureComponent as Part } from 'react';`)).toEqual({ Thing: ['ref'] });
  });

  it("follows the caller's class by what it is, not by its name", () => {
    expect(gaps(`
import { cn } from '../lib/recipe';
const glue = (extra) => { cn('flex', 'gap-1'); return 'p-2 ' + extra; };
export const Renamed = forwardRef(function Renamed({ className: custom, ...props }, ref) { return <i ref={ref} className={cn('p-2', custom)} {...props} />; });
export const Handed = forwardRef(function Handed({ className: custom, ...props }, ref) { return <Renamed ref={ref} className={custom} {...props} />; });
export const RenamedGlued = forwardRef(function RenamedGlued({ className: custom, ...props }, ref) { return <i ref={ref} className={'p-2 ' + custom} {...props} />; });
export const Other = forwardRef(function Other({ className, ...props }, ref) { return <i ref={ref} className={'p-2 ' + className} {...props}><b className={cn('p-1', props.id, props.labelClassName)} /></i>; });
export const Listed = forwardRef(function Listed({ className, meta }, ref) { return <Renamed ref={ref} className={className}><b className={cn('p-1', meta.className)} /></Renamed>; });
export const Unmerged = forwardRef(function Unmerged({ className, ...props }, ref) { return <i ref={ref} className={glue(className)} {...props} />; });
`)).toEqual({ Renamed: [], Handed: [], RenamedGlued: ['recipe'], Other: ['recipe'], Listed: ['spread'], Unmerged: ['recipe'] });
  });
});
