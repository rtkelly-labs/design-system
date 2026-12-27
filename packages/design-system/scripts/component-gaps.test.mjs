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
