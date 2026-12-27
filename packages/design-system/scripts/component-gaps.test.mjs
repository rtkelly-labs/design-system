// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { componentGaps } from './component-gaps.mjs';

const gaps = (source) => Object.fromEntries(componentGaps(source, 'Thing.tsx'));

const SOUND = `
import { forwardRef } from 'react';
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
import { forwardRef } from 'react';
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
});
